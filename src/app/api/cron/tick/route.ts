import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { runFrom, log, publishStep } from "@/lib/flows";
import { gget, mediaRow, MEDIA_FIELDS } from "@/lib/meta";
import { pushPending } from "@/lib/push";
import { fotoDiaria, preencherQuadrimestre } from "@/lib/igHistorico";
import { mesAnterior, mesAtual, mesDoCliente, nomeMes } from "@/lib/relatorio";

export const maxDuration = 300;

/** Chamado a cada minuto pelo agendador do banco (pg_cron): continua fluxos em espera, publica posts agendados e, uma vez por hora, analisa posts com 7 dias */
export async function POST(req: Request) {
  const secret = process.env.WEBHOOK_DB_SECRET!;
  const h = (v: string) => createHash("sha256").update(v).digest();
  if (!secret || !timingSafeEqual(h(req.headers.get("x-cron-secret") || ""), h(secret))) return new Response("forbidden", { status: 403 });
  const db = createServiceClient();
  const { data, error } = await db.rpc("wh_due", { p_secret: secret });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const out = { contacts: 0, posts: 0, analyzed: 0, pushed: 0, historico: 0 };

  for (const c of data?.contacts || []) {
    try {
      const flow = (await db.rpc("wh_get_flow", { p_secret: secret, p_flow_id: c.flow_id })).data;
      if (!flow) { await db.rpc("wh_contact_set", { p_secret: secret, p_id: c.id, p_patch: { flow_id: "", node_id: "", waiting: "" } }); continue; }
      await db.rpc("wh_contact_set", { p_secret: secret, p_id: c.id, p_patch: { waiting: "" } });
      if (c.node_id) await runFrom({ db, secret, flow, contact: c }, c.node_id);
      out.contacts++;
    } catch (e: any) { await log({ db, secret }, c.owner_id, c.flow_id, c.username || c.igsid, "espera", "erro", e.message); }
  }

  for (const p of data?.posts || []) {
    try {
      const patch = await publishStep(p);
      await db.rpc("wh_post_set", { p_secret: secret, p_id: p.id, p_patch: patch });
      out.posts++;
    } catch (e: any) {
      await db.rpc("wh_post_set", { p_secret: secret, p_id: p.id, p_patch: { status: "erro", error: e.message } });
    }
  }
  // Publicado há 7+ dias → puxa as métricas e move o conteúdo para Analisado (uma vez por hora)
  if (new Date().getUTCMinutes() === 0) {
    const { data: due } = await db.rpc("wh_analysis_due", { p_secret: secret }); // ausente até a migração da Produção: ignora
    for (const c of due || []) {
      try {
        const m = await gget(c.ig_media_id, { access_token: c.token, fields: MEDIA_FIELDS });
        const row = await mediaRow(m, c.token, { owner_id: c.owner_id, account_id: c.account_id });
        const { error: e } = await db.rpc("wh_analysis_done", { p_secret: secret, p_idea_id: c.idea_id, p_row: row });
        if (!e) out.analyzed++;
      } catch {} // post apagado ou token expirado: tenta de novo na próxima hora
    }
  }
  // foto diária do Instagram (depois das 06h de Brasília, uma vez por dia por perfil): guarda o histórico além dos 30 dias
  if (new Date().getUTCHours() >= 9 && new Date().getUTCMinutes() % 15 === 0) {
    try {
      const ontem = new Date(Date.now() - 3 * 3600e3 - 864e5).toISOString().slice(0, 10);
      const { data: accs } = await db.from("ig_accounts").select("id, owner_id, ig_user_id, followers_count").not("ig_user_id", "is", null);
      const { data: feitos } = await db.from("ig_account_daily").select("account_id").eq("day", ontem);
      const ja = new Set((feitos || []).map((f: any) => f.account_id));
      for (const acc of (accs || []).filter((a: any) => !ja.has(a.id)).slice(0, 3)) {
        try {
          const { data: token } = await db.rpc("ig_token_for", { p_account_id: acc.id, p_owner: acc.owner_id });
          if (token) {
            out.historico += await fotoDiaria(db, acc as any, token as string);
            try { out.historico += await preencherQuadrimestre(db, acc as any, token as string, 30); } catch {}
            // posts dos últimos 30 dias: sem isso ler_desempenho, função do post e teste de gancho só viam o que alguém sincronizou à mão
            try { (out as any).sync = ((out as any).sync || 0) + await sincronizarPosts(db, acc as any, token as string); } catch {}
          }
        } catch {} // token expirado: tenta no próximo tique
      }
    } catch {}
  }
  // relatório do cliente (pedido do Vinícius, 28/11): fechamento na última sexta do mês (rascunho para revisar)
  // e conclusão no dia 1º (números do mês inteiro atualizados, pronto para mandar). 9h de Brasília.
  const agora = new Date();
  if (agora.getUTCHours() === 12 && agora.getUTCMinutes() === 0) {
    const br = new Date(agora.getTime() - 3 * 3600e3);
    const ultimaSexta = br.getUTCDay() === 5 && br.getUTCDate() + 7 > new Date(Date.UTC(br.getUTCFullYear(), br.getUTCMonth() + 1, 0)).getUTCDate();
    try {
      if (ultimaSexta) (out as any).relatorios = await fecharMesClientes(db, mesAtual(), "fechamento");
      if (br.getUTCDate() === 1) (out as any).relatorios = await fecharMesClientes(db, mesAnterior(mesAtual()), "conclusao");
    } catch {}
  }
  // avisos novos viram notificação push para quem ativou (erro aqui não trava o resto)
  try { out.pushed = await pushPending(db); } catch {}
  return NextResponse.json(out);
}

async function fecharMesClientes(db: any, mes: string, fase: "fechamento" | "conclusao") {
  const { data: clientes } = await db.from("ag_clients").select("id,owner_id,name,company,contract,modelo").eq("status", "ativo");
  const { data: feitos } = await db.from("ag_reports").select("id,client_id,status").eq("month", mes);
  const ja = new Map((feitos || []).map((r: any) => [r.client_id, r]));
  let n = 0;
  for (const c of (clientes || []).filter((x: any) => Number(x.contract?.valor_mensal) > 0)) {
    try {
      const antigo: any = ja.get(c.id);
      if (antigo?.status === "enviado") continue; // já foi para o cliente: não mexe
      const data = await mesDoCliente(db, c, mes, c.owner_id);
      const { data: rep } = antigo
        ? await db.from("ag_reports").update({ data, updated_at: new Date().toISOString() }).eq("id", antigo.id).select("id").single()
        : await db.from("ag_reports").insert({ owner_id: c.owner_id, client_id: c.id, month: mes, data }).select("id").single();
      if (!rep) continue;
      const nome = c.company || c.name;
      const resumo = `${data.entregues.length} entregue(s)${data.pctEntrega !== null ? `, ${Math.round(data.pctEntrega)}% do combinado` : ""}`;
      await db.from("notifications").insert({ owner_id: c.owner_id, kind: "relatorio",
        title: fase === "fechamento" ? `Fechamento de ${nomeMes(mes)}: ${nome}` : `Relatório de ${nomeMes(mes)} pronto: ${nome}`,
        body: fase === "fechamento" ? `${resumo}. Confira o que falta entregar até o fim do mês; no dia 1º os números fecham.` : `${resumo}. Peça a leitura ao Claude e libere o link para o cliente.`,
        href: `/agency/clientes/${c.id}?aba=relatorios`, source_type: "ag_report", source_id: rep.id, dedup_key: `relatorio:${fase}:${c.id}:${mes}` });
      n++;
    } catch {}
  }
  return n;
}

/** Mesma sincronização do botão do Desempenho (/api/meta/sync), feita uma vez por dia por perfil pelo agendador */
async function sincronizarPosts(db: any, acc: { id: string; owner_id: string; ig_user_id: string }, token: string) {
  const media = await gget(`${acc.ig_user_id}/media`, { access_token: token, limit: "30", fields: MEDIA_FIELDS });
  const rows = await Promise.all((media.data || []).map((m: any) => mediaRow(m, token, { owner_id: acc.owner_id, account_id: acc.id })));
  if (rows.length) {
    const { error } = await db.from("ig_posts").upsert(rows, { onConflict: "account_id,ig_media_id" });
    if (error) throw new Error(error.message);
  }
  await db.from("ig_accounts").update({ last_synced_at: new Date().toISOString() }).eq("id", acc.id);
  return rows.length;
}
