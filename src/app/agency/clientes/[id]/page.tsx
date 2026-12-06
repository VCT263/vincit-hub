"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PageHead from "@/components/PageHead";
import CopyButton from "@/components/CopyButton";
import RelatorioView from "@/components/agency/RelatorioView";
import Passagens from "@/components/agency/Passagens";
import { Dinheiro, Pct, Ponto } from "@/components/agency/Num";
import { I } from "@/components/icons";
import { A } from "@/components/agency/icons";
import { useAI } from "@/lib/useAI";
import { apagarComLixeira } from "@/lib/lixeira";
import { MODELOS, PAPEIS, TIPOS_ENTREGA, modeloDe, papelDe, tipoDoItem, type EscopoItem } from "@/lib/modelos";
import { mesAnterior, mesAtual, mesDoCliente, nomeMes, promptRelatorio, type MesCliente } from "@/lib/relatorio";
import type { Contrato } from "@/lib/gestao";

/** Cliente no Gestor (28/11): o mês (entregue × combinado, resultado e margem), contrato, cadastro e acesso, relatórios e dados. */

type Aba = "mes" | "contrato" | "passagens" | "cadastro" | "relatorios" | "dados";
const ABAS: [Aba, string][] = [["mes", "Mês"], ["contrato", "Contrato"], ["passagens", "Passagens"], ["cadastro", "Cadastro e acesso"], ["relatorios", "Relatórios"], ["dados", "Dados"]];
const proximo = (m: string) => { const [y, mm] = m.split("-").map(Number); return new Date(y, mm, 15).toISOString().slice(0, 7); };

export default function Cliente() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [c, setC] = useState<any>(null);
  const [aba, setAba] = useState<Aba>("mes");
  const [mes, setMes] = useState(mesAtual());
  const [d, setD] = useState<MesCliente | null>(null);
  const [setup, setSetup] = useState<any>(null);
  const [reps, setReps] = useState<any[]>([]);
  const [rep, setRep] = useState<any>(null);
  const [ct, setCt] = useState<Contrato & { escopo?: EscopoItem[] } | null>(null);
  const [form, setForm] = useState<any>(null);
  const [conv, setConv] = useState({ email: "", papel: "cliente" });
  const [msg, setMsg] = useState<string | null>(null);
  const ai = useAI();

  const loadC = useCallback(async () => {
    const { data } = await createClient().from("ag_clients").select("*").eq("id", id).maybeSingle();
    setC(data); if (data && !ct) setCt({ valor_mensal: 0, escopo: [], ...(data.contract || {}) });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const loadReps = useCallback(async () => {
    const { data } = await createClient().from("ag_reports").select("*").eq("client_id", id).is("archived_at", null).order("month", { ascending: false });
    setReps(data || []); return data || [];
  }, [id]);
  useEffect(() => { loadC(); loadReps(); const a = new URLSearchParams(location.search).get("aba") as Aba; if (a) setAba(a); }, [loadC, loadReps]);
  useEffect(() => { if (c) { setD(null); mesDoCliente(createClient(), c, mes).then(setD); } }, [c, mes]);
  const loadSetup = useCallback(() => createClient().rpc("client_setup", { p_client: id }).then(({ data, error }) => setSetup(error ? { erro: error.message } : data)), [id]);
  useEffect(() => { if (aba === "cadastro") loadSetup(); }, [aba, loadSetup]);

  if (!c) return <p className="text-fog text-sm">Carregando…</p>;
  const modelo = modeloDe(c.modelo);
  const k: Contrato | null = c.contract;
  const marca = c.company || c.name;

  async function patch(v: any) { setC({ ...c, ...v }); await createClient().from("ag_clients").update(v).eq("id", id); }
  async function saveContract() {
    if (!ct) return;
    const v = { ...ct, valor_mensal: Number(ct.valor_mensal) || 0, dia_vencimento: Number(ct.dia_vencimento) || null, escopo: (ct.escopo || []).filter((e) => e.item?.trim()).map((e) => ({ ...e, tipo: e.tipo || tipoDoItem(e.item) })) };
    await patch({ contract: v }); setMsg("Contrato salvo.");
  }

  /** fecha o mês: guarda a foto dos números no relatório (cria ou atualiza) */
  async function fecharMes(m = mes) {
    const dados = await mesDoCliente(createClient(), c, m);
    const s = createClient();
    const ja = reps.find((r) => r.month === m);
    const { data, error } = ja
      ? await s.from("ag_reports").update({ data: dados, updated_at: new Date().toISOString() }).eq("id", ja.id).select().single()
      : await s.from("ag_reports").insert({ client_id: id, month: m, data: dados }).select().single();
    if (error) return setMsg(error.message);
    await loadReps(); setRep(data); setAba("relatorios");
  }
  async function escreverLeitura() {
    if (!rep) return;
    const r = await ai.run<{ text: string }>("relatorio_mensal", { prompt: promptRelatorio(marca, rep.data) });
    if (r?.text) { const { data } = await createClient().from("ag_reports").update({ analise: r.text.trim(), updated_at: new Date().toISOString() }).eq("id", rep.id).select().single(); setRep(data); loadReps(); }
  }
  async function salvarRep(v: any) { const { data } = await createClient().from("ag_reports").update({ ...v, updated_at: new Date().toISOString() }).eq("id", rep.id).select().single(); setRep(data); loadReps(); }
  const linkRep = rep ? `${typeof location !== "undefined" ? location.origin : ""}/relatorio/${rep.share_token}` : "";

  async function convidar(e: React.FormEvent) {
    e.preventDefault();
    const perfil = setup?.perfis?.[0]?.id || null;
    const pa = papelDe(conv.papel);
    const tools = conv.papel === "cliente" && modelo ? modelo.toolsCliente : pa?.tools || null;
    const { error } = await createClient().from("invites").upsert({ email: conv.email.trim().toLowerCase(), company: marca, papel: conv.papel, account_id: perfil, client_id: id, tools, accepted_at: null }, { onConflict: "email" });
    if (error) return setMsg(error.message);
    setMsg(`Convite criado. Link para ${conv.email}: ${location.origin}/login?cadastro=1&email=${encodeURIComponent(conv.email.trim().toLowerCase())}`);
    setConv({ email: "", papel: "cliente" }); loadSetup();
  }
  async function toggleStep(i: number) { const ob = [...(c.onboarding || [])]; ob[i] = { ...ob[i], done: !ob[i].done }; await patch({ onboarding: ob }); }
  async function apagar() { if (await apagarComLixeira({ tabela: "ag_clients", filtro: { id }, oque: `o cliente ${c.name}`, rotulo: `Cliente: ${c.name}`, link: "/agency/clientes" })) router.push("/agency/clientes"); }

  const ob = c.onboarding || [];
  const diasFim = k?.fim ? Math.round((new Date(k.fim + "T12:00").getTime() - Date.now()) / 864e5) : null;

  return (
    <>
      <PageHead kicker={`GESTOR · CLIENTE${modelo ? " · " + modelo.curto.toUpperCase() : ""}`} title={marca} acento={false} desc={[c.company && c.name !== c.company ? c.name : null, c.segment, k?.valor_mensal ? `R$ ${Number(k.valor_mensal).toLocaleString("pt-BR")}/mês` : "sem contrato"].filter(Boolean).join(" · ")}>
        <Link href="/agency/clientes" className="btn btn-ghost btn-sm"><I.back className="w-3.5 h-3.5" />Clientes</Link>
      </PageHead>

      <div className="flex gap-1 border-b border-line mb-5 overflow-x-auto [scrollbar-width:none]">{ABAS.map(([a, l]) => (
        <button key={a} onClick={() => { setAba(a); setMsg(null); }} className={`px-3.5 py-2.5 text-sm border-b-2 -mb-px whitespace-nowrap ${aba === a ? "border-mint text-mint" : "border-transparent text-fog hover:text-paper"}`}>{l}{a === "relatorios" && reps.length ? ` (${reps.length})` : ""}</button>
      ))}</div>
      {msg && <p className="card p-3 mb-4 text-sm flex justify-between gap-3 break-all">{msg}<button onClick={() => setMsg(null)}>×</button></p>}

      {aba === "mes" && (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => setMes(mesAnterior(mes))}><A.chevL className="w-4 h-4" /></button>
            <p className="font-display font-bold capitalize min-w-[9.375rem] text-center">{nomeMes(mes)}</p>
            <button className="btn btn-ghost btn-sm" disabled={mes >= mesAtual()} onClick={() => setMes(proximo(mes))}><A.chevR className="w-4 h-4" /></button>
            <button className="btn btn-mint btn-sm ml-auto" onClick={() => fecharMes()}>{reps.some((r) => r.month === mes) ? "Atualizar fechamento" : "Fechar o mês"}</button>
          </div>
          {!d ? <p className="text-fog text-sm">Calculando…</p> : (
            <>
              {!k?.escopo?.length && <p className="card p-4 text-sm text-fog">Sem escopo no contrato: registre o que está incluído por mês na aba <button className="text-mint" onClick={() => setAba("contrato")}>Contrato</button> para o Gestor contar entregue × combinado.</p>}
              <RelatorioView d={d} cliente={marca} />
              <p className="text-[0.6875rem] text-fog">Conta como entregue o card do Quadro que chegou em Publicado (ou tem link do post) no mês, as gravações da Ordem do dia e as páginas aprovadas. Margem = o que entrou do cliente (ou o valor do contrato, se nada foi lançado) menos as despesas lançadas com este cliente no Financeiro.</p>
            </>
          )}
        </div>
      )}

      {aba === "contrato" && ct && (
        <div className="card p-5 max-w-2xl space-y-3">
          <div><label className="label">Serviço prestado</label>
            <div className="grid sm:grid-cols-3 gap-2">{MODELOS.map((m) => (
              <button key={m.k} onClick={() => patch({ modelo: m.k })} className={`rounded-lg border p-2.5 text-left text-sm ${c.modelo === m.k ? "border-mint bg-mint/5" : "border-line hover:border-slate"}`}>{m.curto}</button>
            ))}</div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><label className="label">Valor mensal</label><input type="number" step="0.01" className="input" value={ct.valor_mensal ?? ""} onChange={(e) => setCt({ ...ct, valor_mensal: e.target.value as any })} /></div>
            <div><label className="label">Vence dia</label><input type="number" min={1} max={28} className="input" value={ct.dia_vencimento ?? ""} onChange={(e) => setCt({ ...ct, dia_vencimento: e.target.value as any })} /></div>
            <div><label className="label">Início</label><input type="date" className="input" value={ct.inicio || ""} onChange={(e) => setCt({ ...ct, inicio: e.target.value })} /></div>
            <div><label className="label">Fim / renovação</label><input type="date" className="input" value={ct.fim || ""} onChange={(e) => setCt({ ...ct, fim: e.target.value })} /></div>
          </div>
          {diasFim !== null && diasFim <= 30 && <p className="text-sm text-danger">Renovar: faltam {Math.max(0, diasFim)} dias.</p>}
          <p className="label !mb-0">Escopo do mês</p>
          {(ct.escopo || []).map((e2, i) => (
            <div key={i} className="flex gap-2">
              <input type="number" min={0} className="input !w-16 shrink-0" value={e2.qtd} onChange={(ev) => { const es = [...(ct.escopo || [])]; es[i] = { ...es[i], qtd: Number(ev.target.value) || 0 }; setCt({ ...ct, escopo: es }); }} />
              <input className="input min-w-0" value={e2.item} onChange={(ev) => { const es = [...(ct.escopo || [])]; es[i] = { ...es[i], item: ev.target.value }; setCt({ ...ct, escopo: es }); }} />
              <select className="input !w-28 sm:!w-40 shrink-0" value={e2.tipo || tipoDoItem(e2.item)} onChange={(ev) => { const es = [...(ct.escopo || [])]; es[i] = { ...es[i], tipo: ev.target.value as any }; setCt({ ...ct, escopo: es }); }}>{TIPOS_ENTREGA.map((t) => <option key={t.k} value={t.k}>{t.l}</option>)}</select>
              <button className="text-fog hover:text-danger shrink-0" onClick={() => setCt({ ...ct, escopo: (ct.escopo || []).filter((_, j) => j !== i) })}><I.trash className="w-4 h-4" /></button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => setCt({ ...ct, escopo: [...(ct.escopo || []), { item: "", qtd: 1, tipo: "reels" }] })}><I.plus className="w-4 h-4" />Item</button>
            {modelo && !(ct.escopo || []).length && <button className="btn btn-ghost btn-sm" onClick={() => setCt({ ...ct, escopo: modelo.escopo.map((e) => ({ ...e })) })}>Usar o escopo do modelo {modelo.curto}</button>}
          </div>
          <textarea className="input" rows={2} placeholder="Observações (reajuste, multa, extras cobrados à parte)" value={ct.observacoes || ""} onChange={(e) => setCt({ ...ct, observacoes: e.target.value })} />
          <div className="flex justify-end"><button className="btn btn-mint" onClick={saveContract}>Salvar contrato</button></div>
        </div>
      )}

      {aba === "passagens" && <Passagens clientId={id} marca={marca} />}

      {aba === "cadastro" && (
        <div className="grid lg:grid-cols-2 gap-4">
          <section className="card p-5 space-y-4">
            <h3 className="font-display font-bold">Perfis e marca</h3>
            {setup?.erro && <p className="text-sm text-danger">{setup.erro}</p>}
            {!setup ? <p className="text-sm text-fog">Carregando…</p> : !setup.perfis?.length ? (
              <p className="text-sm text-fog">Nenhum perfil ligado a este cliente. Ligue em Creator › Perfis & marca ou cadastre pelo <Link href="/agency/clientes/novo" className="text-mint">Novo cliente</Link>.</p>
            ) : setup.perfis.map((p: any) => (
              <div key={p.id} className="bg-panel2 rounded-xl p-3.5 text-sm space-y-1.5">
                <Link href={`/creator/desempenho/${p.id}`} className="font-semibold hover:text-mint">@{p.username}</Link>
                {([["Instagram conectado", p.instagram, `/creator/perfis`], ["Briefing", p.briefing, `/creator/desempenho/${p.id}?aba=plano`], ["Entrevista de marca", p.entrevista === "concluida" || p.entrevista === "aprovada" ? true : p.entrevista ? null : false, `/creator/entrevista?perfil=${p.id}`], ["Ficha de marca", !!p.marca, p.marca ? `/design/marcas/${p.marca}` : "/design/marcas"]] as [string, boolean | null, string][]).map(([l, ok, href]) => (
                  <Link key={l} href={href} className="flex items-center gap-2 hover:text-mint"><Ponto ok={ok} /><span className="flex-1">{l}</span><span className="text-[0.6875rem] text-fog">{ok ? "pronto" : ok === null ? "em andamento" : "falta"}</span></Link>
                ))}
              </div>
            ))}
            <h3 className="font-display font-bold pt-2">Onboarding <span className="text-fog font-normal text-sm">{ob.filter((x: any) => x.done).length}/{ob.length}</span></h3>
            <ul className="space-y-1.5">{ob.map((s: any, i: number) => (
              <li key={i}><label className="flex items-center gap-3 bg-panel2 rounded-lg px-3 py-2 text-sm cursor-pointer"><input type="checkbox" checked={s.done} onChange={() => toggleStep(i)} className="accent-[var(--color-mint)] w-4 h-4" /><span className={s.done ? "line-through text-fog" : ""}>{s.label}</span></label></li>
            ))}</ul>
          </section>
          <section className="card p-5 space-y-4">
            <h3 className="font-display font-bold">Quem entra</h3>
            <p className="text-xs text-fog -mt-2">Cada pessoa precisa do próprio Claude (conector VINCIT HUB) e do próprio Google Drive. A IA que ela usar no HUB consome a assinatura dela.</p>
            {setup?.pessoas?.length ? setup.pessoas.map((p: any) => (
              <div key={p.id} className="bg-panel2 rounded-xl p-3 text-sm">
                <div className="flex justify-between gap-2"><span className="font-semibold truncate">{p.name || p.email}</span><span className="chip text-[0.625rem]">{p.role === "dono" ? "Dono do perfil" : papelDe(p.role === "admin" ? "agencia" : p.role)?.l || p.role}</span></div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-[0.75rem]">
                  <span className="flex items-center gap-1.5"><Ponto ok={p.status === "ativo"} />Acesso {p.status}</span>
                  <span className="flex items-center gap-1.5"><Ponto ok={p.claude} />Claude</span>
                  <span className="flex items-center gap-1.5"><Ponto ok={p.google} />Google Drive</span>
                </div>
              </div>
            )) : setup && <p className="text-sm text-fog">Ninguém do cliente entrou ainda.</p>}
            {setup?.convites?.filter((x: any) => !x.accepted_at).map((x: any) => (
              <div key={x.email} className="flex items-center gap-2 text-sm"><Ponto ok={null} /><span className="flex-1 truncate">{x.email} <span className="text-fog">· convite de {papelDe(x.papel)?.l || "acesso"}, ainda sem conta</span></span><CopyButton text={`${location.origin}/login?cadastro=1&email=${encodeURIComponent(x.email)}`} label="Link" /></div>
            ))}
            <form onSubmit={convidar} className="bg-panel2 rounded-xl p-3 space-y-2">
              <p className="text-sm font-semibold">Convidar pessoa</p>
              <div className="flex gap-2"><input type="email" required className="input min-w-0" placeholder="e-mail" value={conv.email} onChange={(e) => setConv({ ...conv, email: e.target.value })} />
                <select className="input !w-32 shrink-0" value={conv.papel} onChange={(e) => setConv({ ...conv, papel: e.target.value })}>{PAPEIS.map((p) => <option key={p.k} value={p.k}>{p.l}</option>)}</select></div>
              <p className="text-[0.6875rem] text-fog">{papelDe(conv.papel)?.d} Quem você convida entra aprovado; quem se cadastra sozinho espera a sua aprovação no Admin.</p>
              <button className="btn btn-mint btn-sm">Criar convite</button>
            </form>
          </section>
        </div>
      )}

      {aba === "relatorios" && (
        <div className="grid lg:grid-cols-[13.75rem_1fr] gap-4">
          <aside className="space-y-1.5">
            {reps.map((r) => (
              <button key={r.id} onClick={() => setRep(r)} className={`w-full text-left rounded-lg px-3 py-2 text-sm border ${rep?.id === r.id ? "border-mint" : "border-line hover:border-slate"}`}>
                <span className="capitalize">{nomeMes(r.month)}</span><span className="block text-[0.6875rem] text-fog">{r.status === "enviado" ? "Enviado ao cliente" : "Rascunho"}{r.analise ? " · com leitura" : ""}</span>
              </button>
            ))}
            <button onClick={() => fecharMes(mesAnterior(mesAtual()))} className="btn btn-ghost btn-sm w-full">Fechar {nomeMes(mesAnterior(mesAtual())).split(" ")[0]}</button>
            <p className="text-[0.6875rem] text-fog">Na última sexta do mês o HUB faz o fechamento (rascunho para você conferir) e no dia 1º conclui com os números do mês inteiro e te avisa.</p>
          </aside>
          {!rep ? <p className="text-sm text-fog">Escolha um mês ou feche o mês na aba Mês.</p> : (
            <div className="card p-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-ghost btn-sm" onClick={() => fecharMes(rep.month)}><I.refresh className="w-4 h-4" />Atualizar números</button>
                <button disabled={ai.busy} className="btn btn-ghost btn-sm" onClick={escreverLeitura}><I.spark className="w-4 h-4" />{ai.busy ? "O Claude está escrevendo…" : rep.analise ? "Reescrever leitura com o Claude" : "Escrever leitura com o Claude"}</button>
                {rep.status !== "enviado" ? <button className="btn btn-mint btn-sm" onClick={() => salvarRep({ status: "enviado", sent_at: new Date().toISOString() })}>Liberar link para o cliente</button>
                  : <button className="btn btn-ghost btn-sm" onClick={() => salvarRep({ status: "rascunho" })}>Tirar do ar</button>}
              </div>
              {ai.error && <p className="text-sm text-danger">{ai.error}</p>}
              {rep.status === "enviado" && <div className="flex items-center gap-2 bg-panel2 rounded-lg p-2.5"><code className="text-[0.6875rem] text-fog truncate flex-1">{linkRep}</code><CopyButton text={linkRep} />{c.phone && <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/55${String(c.phone).replace(/\D/g, "")}?text=${encodeURIComponent(`Relatório de ${nomeMes(rep.month)}: ${linkRep}`)}`}>WhatsApp</a>}</div>}
              <div><label className="label">Leitura do mês (vai para o cliente)</label>
                <textarea className="input" rows={5} defaultValue={rep.analise || ""} key={rep.id + (rep.updated_at || "")} onBlur={(e) => e.target.value !== (rep.analise || "") && salvarRep({ analise: e.target.value || null })} placeholder="O que rendeu, o que foi entregue e as prioridades do próximo mês. O Claude escreve com os números abaixo." /></div>
              <RelatorioView d={rep.data} cliente={marca} />
              <p className="text-[0.6875rem] text-fog">O cliente vê o mesmo relatório sem a parte de dinheiro (recebido, custos e margem).</p>
            </div>
          )}
        </div>
      )}

      {aba === "dados" && (
        <div className="card p-5 max-w-2xl space-y-3">
          {([["name", "Contato principal"], ["company", "Empresa"], ["email", "E-mail"], ["phone", "WhatsApp"], ["instagram", "Instagram"], ["segment", "Segmento"]] as const).map(([f, l]) => (
            <div key={f}><label className="label">{l}</label><input className="input" defaultValue={c[f] || ""} onBlur={(e) => e.target.value !== (c[f] || "") && patch({ [f]: e.target.value || null })} /></div>
          ))}
          <div><label className="label">Status</label><select className="input" value={c.status} onChange={(e) => patch({ status: e.target.value })}><option value="lead">Lead</option><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select></div>
          <div><label className="label">Observações</label><textarea className="input" rows={3} defaultValue={c.notes || ""} onBlur={(e) => e.target.value !== (c.notes || "") && patch({ notes: e.target.value || null })} /></div>
          <div className="flex justify-between pt-2">
            <button className="btn btn-ghost text-danger" onClick={apagar}><I.trash className="w-4 h-4" />Mandar para a lixeira</button>
            <Link href={`/agency/propostas?cliente=${id}`} className="btn btn-ghost">Nova proposta</Link>
          </div>
        </div>
      )}
    </>
  );
}
