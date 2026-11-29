/** Mês do cliente (28/11/2026): o que foi entregue, o que rendeu e quanto sobrou.
 *  Usado na ficha do cliente no Gestor, no relatório mensal (ag_reports) e no tique do dia 1º.
 *  Recebe qualquer cliente do Supabase (navegador com RLS ou serviço com owner explícito). */
import { TIPOS_ENTREGA, tipoDoFormato, tipoDoItem, type EscopoItem, type TipoEntrega } from "@/lib/modelos";

export type MesCliente = {
  mes: string;
  perfis: { id: string; username: string; name?: string | null }[];
  combinado: { tipo: TipoEntrega; item: string; qtd: number; feito: number }[];
  entregues: { id: string; titulo: string; tipo: TipoEntrega | null; formato?: string | null; quando: string; link?: string | null }[];
  emAndamento: number;
  atrasados: number;
  paginas: { id: string; titulo: string; status: string; telas: number }[];
  gravacoes: { id: string; titulo: string; data: string }[];
  instagram: { posts: number; alcance: number; salvos: number; compart: number; plays: number; taxa: number | null; top: { legenda: string; link?: string | null; alcance: number; salvos: number; compart: number }[] };
  acoes: { total: number; concluidas: number; vendas: number | null; meta: number | null };
  dinheiro: { recebido: number; aberto: number; custos: number; margem: number; margemPct: number | null; contrato: number };
  pctEntrega: number | null;
};

const n = (v: any) => Number(v) || 0;
export const mesAtual = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 7);
export const mesAnterior = (m: string) => { const [y, mm] = m.split("-").map(Number); return new Date(y, mm - 2, 15).toISOString().slice(0, 7); };
export const fimDoMes = (m: string) => { const [y, mm] = m.split("-").map(Number); return new Date(y, mm, 0).getDate(); };
export const nomeMes = (m: string) => new Date(m + "-15T12:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

export async function mesDoCliente(db: any, cliente: { id: string; owner_id?: string; contract?: any; modelo?: string | null }, mes: string, owner?: string): Promise<MesCliente> {
  const de = `${mes}-01`, ate = `${mes}-${String(fimDoMes(mes)).padStart(2, "0")}`;
  const fimTs = `${ate}T23:59:59-03:00`, iniTs = `${de}T00:00:00-03:00`;
  const own = (q: any) => (owner ? q.eq("owner_id", owner) : q);
  const { data: perfis } = await db.from("ig_accounts").select("id,username,name").eq("client_id", cliente.id);
  const ids: string[] = (perfis || []).map((p: any) => p.id);
  const none = ["00000000-0000-0000-0000-000000000000"];
  const acc = ids.length ? ids : none;

  const [st, cards, pags, shoots, posts, tx, lojas] = await Promise.all([
    own(db.from("content_statuses").select("id,stage")).then((r: any) => r.data || []),
    db.from("content_ideas").select("id,title,format,status_id,status_changed_at,planned_for,post_url,final_url,archived_at,account_id,client_id")
      .or(`account_id.in.(${acc.join(",")}),client_id.eq.${cliente.id}`).is("archived_at", null).then((r: any) => r.data || []),
    db.from("web_pages").select("id,title,status,versions,updated_at,account_id").in("account_id", acc).is("archived_at", null).then((r: any) => r.data || []),
    own(db.from("av_shoots").select("id,title,date").eq("client_id", cliente.id).gte("date", de).lte("date", ate)).then((r: any) => r.data || []),
    db.from("ig_posts").select("caption,permalink,reach,saved,shares,plays,posted_at").in("account_id", acc).gte("posted_at", iniTs).lte("posted_at", fimTs).then((r: any) => r.data || []),
    own(db.from("ag_transactions").select("kind,amount,paid,due_date,transfer_id,category").eq("client_id", cliente.id).gte("due_date", de).lte("due_date", ate)).then((r: any) => r.data || []),
    db.from("ec_stores").select("id").in("account_id", acc).then((r: any) => r.data || []),
  ]);

  const stage: Record<string, string> = Object.fromEntries(st.map((s: any) => [s.id, s.stage]));
  const publicado = (c: any) => ["publicado", "analisado"].includes(stage[c.status_id]) || !!c.post_url;
  const quando = (c: any) => (c.status_changed_at || c.planned_for || "").slice(0, 10);
  const noMes = (d: string) => d >= de && d <= ate;
  const entregues = cards.filter((c: any) => publicado(c) && noMes(quando(c)))
    .map((c: any) => ({ id: c.id, titulo: c.title, tipo: tipoDoFormato(c.format), formato: c.format, quando: quando(c), link: c.post_url || c.final_url }))
    .sort((a: any, b: any) => a.quando.localeCompare(b.quando));
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const abertos = cards.filter((c: any) => !publicado(c) && c.planned_for && noMes(c.planned_for.slice(0, 10)));
  const atrasados = abertos.filter((c: any) => c.planned_for.slice(0, 10) < hoje).length;

  const paginas = pags.filter((p: any) => ["aprovado", "entregue"].includes(p.status) && noMes((p.updated_at || "").slice(0, 10)))
    .map((p: any) => ({ id: p.id, titulo: p.title, status: p.status, telas: (p.versions?.[p.versions.length - 1]?.telas || []).length }));

  const escopo: EscopoItem[] = cliente.contract?.escopo || [];
  const contar = (t: TipoEntrega) =>
    t === "gravacao" ? shoots.length : t === "pagina" ? paginas.reduce((a: number, p: any) => a + Math.max(1, p.telas), 0) : t === "outro" ? 0 : entregues.filter((e: any) => e.tipo === t).length;
  const combinado = escopo.map((e) => { const tipo = e.tipo || tipoDoItem(e.item); return { tipo, item: e.item || TIPOS_ENTREGA.find((x) => x.k === tipo)!.l, qtd: n(e.qtd), feito: contar(tipo) }; });
  const totQ = combinado.filter((c) => c.tipo !== "outro").reduce((a, c) => a + c.qtd, 0);
  const totF = combinado.filter((c) => c.tipo !== "outro").reduce((a, c) => a + Math.min(c.feito, c.qtd), 0);

  const alcance = posts.reduce((a: number, p: any) => a + n(p.reach), 0);
  const salvos = posts.reduce((a: number, p: any) => a + n(p.saved), 0);
  const compart = posts.reduce((a: number, p: any) => a + n(p.shares), 0);
  const top = [...posts].sort((a: any, b: any) => (n(b.saved) + n(b.shares)) / Math.max(1, n(b.reach)) - (n(a.saved) + n(a.shares)) / Math.max(1, n(a.reach)))
    .filter((p: any) => n(p.reach) > 0).slice(0, 3)
    .map((p: any) => ({ legenda: String(p.caption || "").split("\n")[0].slice(0, 90), link: p.permalink, alcance: n(p.reach), salvos: n(p.saved), compart: n(p.shares) }));

  let acoes = { total: 0, concluidas: 0, vendas: null as number | null, meta: null as number | null };
  if (lojas.length) {
    const lid = lojas.map((l: any) => l.id);
    const [{ data: ac }, { data: ms }] = await Promise.all([
      db.from("ec_actions").select("status,date").in("store_id", lid).gte("date", de).lte("date", ate),
      db.from("ec_months").select("result,goal").in("store_id", lid).eq("month", de),
    ]);
    acoes = { total: (ac || []).length, concluidas: (ac || []).filter((a: any) => a.status === "concluida").length,
      vendas: (ms || []).some((m: any) => m.result != null) ? (ms || []).reduce((a: number, m: any) => a + n(m.result), 0) : null,
      meta: (ms || []).some((m: any) => m.goal != null) ? (ms || []).reduce((a: number, m: any) => a + n(m.goal), 0) : null };
  }

  const real = tx.filter((t: any) => !t.transfer_id && t.category !== "Transferência");
  const recebido = real.filter((t: any) => t.kind === "entrada" && t.paid).reduce((a: number, t: any) => a + n(t.amount), 0);
  const aberto = real.filter((t: any) => t.kind === "entrada" && !t.paid).reduce((a: number, t: any) => a + n(t.amount), 0);
  const custos = real.filter((t: any) => t.kind !== "entrada").reduce((a: number, t: any) => a + n(t.amount), 0);
  const base = recebido || n(cliente.contract?.valor_mensal);
  const margem = base - custos;

  return {
    mes, perfis: perfis || [], combinado, entregues, emAndamento: abertos.length, atrasados, paginas,
    gravacoes: shoots.map((s: any) => ({ id: s.id, titulo: s.title, data: s.date })),
    instagram: { posts: posts.length, alcance, salvos, compart, plays: posts.reduce((a: number, p: any) => a + n(p.plays), 0), taxa: alcance ? ((salvos + compart) / alcance) * 100 : null, top },
    acoes,
    dinheiro: { recebido, aberto, custos, margem, margemPct: base ? (margem / base) * 100 : null, contrato: n(cliente.contract?.valor_mensal) },
    pctEntrega: totQ ? (totF / totQ) * 100 : null,
  };
}

/** pedido para o Claude escrever a leitura do mês (vai pela fila, na assinatura de quem pediu) */
export function promptRelatorio(nome: string, m: MesCliente) {
  return [
    `Escreva a leitura do mês de ${nomeMes(m.mes)} para o cliente ${nome}, em português do Brasil, para mandar ao próprio cliente.`,
    "Use só os números abaixo; não invente métrica. Comece pelo que rendeu (envios e curtidas por alcance, tempo assistido e salvamentos), depois o que foi entregue frente ao combinado, e feche com 2 ou 3 prioridades concretas para o mês seguinte.",
    "No máximo 180 palavras, frases curtas, sem clichês de IA, sem listas longas, sem emoji. Se faltar dado (ex.: Instagram sem posts no mês), diga em uma frase.",
    "",
    JSON.stringify({ combinado: m.combinado, entregues: m.entregues.map((e) => ({ titulo: e.titulo, formato: e.formato, data: e.quando })), em_andamento: m.emAndamento, atrasados: m.atrasados, paginas: m.paginas, gravacoes: m.gravacoes.length, instagram: m.instagram, acoes_loja: m.acoes }),
  ].join("\n");
}
