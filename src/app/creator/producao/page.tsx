"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { funcaoLabel } from "@/lib/funcaoPost";
import { createClient } from "@/lib/supabase/client";
import { useAccounts } from "@/lib/useAccounts";
import PageHead from "@/components/PageHead";
import { I } from "@/components/icons";
import ContentDrawer from "@/components/creator/ContentDrawer";
import StatusSettings from "@/components/creator/StatusSettings";
import Link from "next/link";
import { FORMAT_LIST, MAX_REVISIONS, origin, blockers, isLate, shortDate, useContentStatuses } from "@/lib/content";

export default function Producao() {
  const { accounts } = useAccounts();
  const { statuses, reload: reloadStatuses } = useContentStatuses();
  const [items, setItems] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [f, setF] = useState({ account: "", client: "", assignee: "", pillar: "", format: "", archived: false });
  const [sel, setSel] = useState<any>(null);
  const [nw, setNw] = useState("");
  const [drag, setDrag] = useState<string | null>(null);
  const [warn, setWarn] = useState<{ title: string; list: string[] } | null>(null);
  const [cfg, setCfg] = useState(false);
  const [view, setView] = useState<"quadro" | "lista">("quadro");
  // cards de outra conta (editor ou cliente do perfil): o status dela vira o meu de mesma etapa na tela, e volta para o dela ao mover
  const [alheios, setAlheios] = useState<any[]>([]);

  const load = useCallback(async () => {
    const s = createClient();
    const { data: { user } } = await s.auth.getUser();
    const [{ data }, { data: cl }, { data: outros }] = await Promise.all([
      s.from("content_ideas").select("*").order("planned_for", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }),
      s.from("ag_clients").select("id,name,company").order("name"),
      s.from("content_statuses").select("id,owner_id,stage").neq("owner_id", user?.id || ""),
    ]);
    setItems(data || []); setClients(cl || []); setAlheios(outros || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const q = new URLSearchParams(location.search); if (q.get("perfil")) setF((x) => ({ ...x, account: q.get("perfil")! })); if (q.get("view") === "lista") setView("lista"); }, []);
  // abre um conteúdo direto pelo link (?c=id), vindo do Planejador ou de Seu dia
  useEffect(() => { const id = new URLSearchParams(location.search).get("c"); if (id && items.length && !sel) { const it = items.find((x) => x.id === id); if (it) setSel(it); } }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  const meuDaEtapa = (stage?: string) => statuses.find((x) => x.stage === stage)?.id;
  const deles = (id: string) => alheios.find((x) => x.id === id);
  const vistos = useMemo(() => items.map((i) => { const o = deles(i.status_id); return o ? { ...i, status_id: meuDaEtapa(o.stage) || i.status_id, _status_real: i.status_id } : i; }), [items, alheios, statuses]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = vistos.filter((i) => (f.archived ? !!i.archived_at : !i.archived_at) && (!f.account || i.account_id === f.account) && (!f.client || i.client_id === f.client) && (!f.assignee || i.assignee === f.assignee) && (!f.pillar || i.pillar === f.pillar) && (!f.format || i.format === f.format));
  const assignees = useMemo(() => Array.from(new Set(items.map((i) => i.assignee).filter(Boolean))).sort(), [items]);
  const pillars = useMemo(() => Array.from(new Set(items.map((i) => i.pillar).filter(Boolean))).sort(), [items]);
  const late = shown.filter((i) => isLate(i, statuses)).length;

  async function move(id: string, statusId: string) {
    const it = vistos.find((x) => x.id === id); if (!it || it.status_id === statusId) return;
    const b = blockers(it, statuses, statusId);
    if (b.length) { setWarn({ title: it.title, list: b }); return; }
    // card de outra conta: grava o status do dono com a mesma etapa
    const real = it._status_real ? alheios.find((x) => x.owner_id === deles(it._status_real)?.owner_id && x.stage === statuses.find((y) => y.id === statusId)?.stage)?.id : statusId;
    if (!real) return;
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, status_id: real } : x)));
    await createClient().from("content_ideas").update({ status_id: real }).eq("id", id);
    load();
  }
  async function add(e: React.FormEvent) {
    e.preventDefault(); if (!nw.trim()) return;
    await createClient().from("content_ideas").insert({ title: nw.trim(), kind: "ideia", account_id: f.account || accounts[0]?.id || null, client_id: f.client || null, assignee: f.assignee || null, status_id: statuses[0]?.id });
    setNw(""); load();
  }

  return (
    <>
      <PageHead kicker="Creator · 02 Criação" title="Quadro de produção" desc="Todo conteúdo da ideia ao post publicado. Arraste entre os status; o quadro avisa o que falta para avançar.">
        <button onClick={() => setCfg(true)} className="btn btn-ghost btn-sm">Editar status</button>
      </PageHead>

      {/* no celular os filtros ficam numa linha só, que rola para o lado, e o quadro sobe na tela */}
      <div className="flex flex-nowrap md:flex-wrap items-center gap-2 mb-4 overflow-x-auto md:overflow-visible pb-1 md:pb-0 [scrollbar-width:none] [&>*]:shrink-0">
        <div className="flex bg-panel2 rounded-lg p-0.5">
          {(["quadro", "lista"] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`px-3 py-1 text-sm rounded-md ${view === v ? "bg-ink text-mint" : "text-fog"}`}>{v === "quadro" ? "Quadro" : "Lista"}</button>)}
          <Link href={`/creator/pauta${f.account ? `?perfil=${f.account}` : ""}`} className="px-3 py-1 text-sm rounded-md text-fog hover:text-paper">Calendário</Link>
        </div>
        <Link href={`/creator/pauta?gerar=1${f.account ? `&perfil=${f.account}` : ""}`} className="btn btn-ghost btn-sm"><I.spark className="w-4 h-4" />Gerar plano com IA</Link>
        <select className="input !w-auto" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })}><option value="">Todos os perfis</option>{accounts.map((a) => <option key={a.id} value={a.id}>@{a.username}</option>)}</select>
        {clients.length > 0 && <select className="input !w-auto" value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })}><option value="">Todos os clientes</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.company || c.name}</option>)}</select>}
        {assignees.length > 0 && <select className="input !w-auto" value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })}><option value="">Todos os responsáveis</option>{assignees.map((a) => <option key={a}>{a}</option>)}</select>}
        {pillars.length > 0 && <select className="input !w-auto" value={f.pillar} onChange={(e) => setF({ ...f, pillar: e.target.value })}><option value="">Todos os pilares</option>{pillars.map((x) => <option key={x}>{x}</option>)}</select>}
        <select className="input !w-auto" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })}><option value="">Todos os formatos</option>{FORMAT_LIST.map((x) => <option key={x}>{x}</option>)}</select>
        <button onClick={() => setF({ ...f, archived: !f.archived })} className={`btn btn-sm ${f.archived ? "btn-mint" : "btn-ghost"}`}>Arquivados</button>
        <span className="text-sm text-fog md:ml-auto whitespace-nowrap">{shown.length} conteúdo{shown.length === 1 ? "" : "s"}{late > 0 && <span className="text-danger"> · {late} atrasado{late > 1 ? "s" : ""}</span>}</span>
      </div>

      {!f.archived && <form onSubmit={add} className="flex gap-2 mb-5"><input className="input" value={nw} onChange={(e) => setNw(e.target.value)} placeholder="Nova ideia rápida…" /><button className="btn btn-mint"><I.plus className="w-4 h-4" />Adicionar</button></form>}

      {warn && (
        <div className="mb-4 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm flex items-start justify-between gap-3 rise">
          <p><span className="font-semibold">“{warn.title}” ainda não pode avançar.</span> <span className="text-fog">Falta: {warn.list.join(", ")}.</span></p>
          <button onClick={() => setWarn(null)} className="text-fog hover:text-paper shrink-0">Fechar</button>
        </div>
      )}

      {!statuses.length ? <p className="text-fog">Carregando…</p> : view === "lista" ? (
        <div className="card overflow-x-auto scroll-thin">
          <table className="w-full text-sm min-w-[47.5rem]">
            <thead><tr className="text-left text-[0.6875rem] text-fog uppercase border-b border-line">{["Conteúdo", "Status", "Formato", "Pilar", "Publicação", "Responsável", "Rev."].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {[...shown].sort((a, b) => (statuses.find((x) => x.id === a.status_id)?.position ?? 0) - (statuses.find((x) => x.id === b.status_id)?.position ?? 0) || String(a.planned_for || "9").localeCompare(String(b.planned_for || "9"))).map((it) => {
                const st = statuses.find((x) => x.id === it.status_id); const acc = accounts.find((a) => a.id === it.account_id); const lt = isLate(it, statuses);
                return (
                  <tr key={it.id} onClick={() => setSel(it)} className="border-b border-line/60 last:border-0 hover:bg-panel2 cursor-pointer">
                    <td className="px-3 py-2"><p className="leading-snug">{it.title}</p><p className="text-[0.6875rem] text-fog">{acc ? `@${acc.username}` : "Sem perfil"}</p></td>
                    <td className="px-3 py-2 whitespace-nowrap"><span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: st?.color }} />{st?.name}</span></td>
                    <td className="px-3 py-2 text-fog">{it.format || "–"}</td>
                    <td className="px-3 py-2 text-fog">{it.pillar || "–"}</td>
                    <td className={`px-3 py-2 whitespace-nowrap ${lt ? "text-danger" : "text-fog"}`}>{it.planned_for ? `${lt ? "Atrasado · " : ""}${shortDate(it.planned_for)}` : "–"}</td>
                    <td className="px-3 py-2 text-fog">{it.assignee || "–"}</td>
                    <td className={`px-3 py-2 ${it.revisions > MAX_REVISIONS ? "text-danger" : "text-fog"}`}>{it.revisions || 0}</td>
                  </tr>
                );
              })}
              {!shown.length && <tr><td colSpan={7} className="px-3 py-6 text-center text-fog">Nenhum conteúdo com esses filtros.</td></tr>}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-flow-col auto-cols-[minmax(15rem,1fr)] gap-3 overflow-x-auto scroll-thin pb-4">
          {statuses.map((c) => {
            const col = shown.filter((i) => i.status_id === c.id);
            return (
              <div key={c.id} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag) move(drag, c.id); setDrag(null); }} className="bg-panel/60 border border-line rounded-2xl p-2.5 min-h-[22.5rem]">
                <div className="flex items-center gap-2 px-1 mb-3">
                  <span className="w-2 h-2 rounded-full" style={{ background: c.color }} />
                  <p className="font-display font-bold text-sm truncate">{c.name}</p>
                  {c.optional && <span className="text-[0.625rem] text-fog">opcional</span>}
                  <span className="font-mono text-xs text-fog ml-auto">{col.length}</span>
                </div>
                <div className="space-y-2">
                  {col.map((it) => {
                    const acc = accounts.find((a) => a.id === it.account_id);
                    const cl = clients.find((x) => x.id === it.client_id);
                    const lt = isLate(it, statuses);
                    const idx = statuses.findIndex((x) => x.id === c.id);
                    const next = statuses[idx + 1];
                    return (
                      <div key={it.id} draggable onDragStart={() => setDrag(it.id)} onDragEnd={() => setDrag(null)} onClick={() => setSel(it)}
                        className={`bg-panel2 border rounded-xl p-3 cursor-grab hover:border-mint-dim active:cursor-grabbing ${lt ? "border-danger/50" : "border-line"}`}>
                        {c.stage === "ideia" && origin(it) && <p className="text-[0.625rem] text-fog mb-1">{origin(it)}</p>}
                        <p className="text-sm leading-snug">{it.title}</p>
                        <p className="text-[0.6875rem] text-fog mt-1 truncate">{acc ? `@${acc.username}` : "Sem perfil"}{cl ? ` · ${cl.company || cl.name}` : ""}</p>
                        {/* metadados numa linha de texto, sem pílulas; a cor só onde há algo a resolver */}
                        <p className="text-xs text-fog mt-2 leading-snug">
                          {([
                            it.format && <span key="f">{it.format}</span>,
                            it.pillar && <span key="p">{it.pillar}</span>,
                            it.funcao && <span key="fn">{funcaoLabel(it.funcao)}</span>,
                            (it.ganchos_teste || []).length > 0 && <span key="g">{it.ganchos_teste.length} ganchos</span>,
                            it.planned_for && <span key="d" className={lt ? "text-danger" : ""}>{lt ? "atrasado · " : ""}{shortDate(it.planned_for)}</span>,
                            it.approval === "pendente" && <span key="a" className="text-[#e3c27a]">com o cliente</span>,
                            it.approval === "ajuste" && <span key="j" className="text-danger">ajuste</span>,
                            it.revisions > 0 && <span key="r" className={it.revisions > MAX_REVISIONS ? "text-danger" : ""}>rev. {it.revisions}/{MAX_REVISIONS}</span>,
                            it.publish_error && <span key="e" className="text-danger">falha ao publicar</span>,
                            /^https?:\/\//i.test(it.post_url || "") && <a key="u" href={it.post_url} target="_blank" onClick={(e) => e.stopPropagation()} className="text-mint hover:underline">ver post ↗</a>,
                          ].filter(Boolean) as React.ReactNode[]).map((x, k) => <span key={k}>{k > 0 && " · "}{x}</span>)}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-2">
                          {next && !f.archived ? <button onClick={(e) => { e.stopPropagation(); move(it.id, next.id); }} className="text-[0.6875rem] text-fog hover:text-mint truncate">→ {next.name}</button> : <span />}
                          {it.assignee && <span title={it.assignee} className="w-6 h-6 shrink-0 rounded-full bg-ink border border-line grid place-items-center text-[0.625rem] font-semibold text-fog">{it.assignee.split(/\s+/).map((w: string) => w[0]).slice(0, 2).join("").toUpperCase()}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {sel && <ContentDrawer item={sel} statuses={statuses} accounts={accounts} clients={clients} pillars={pillars} assignees={assignees} onClose={() => setSel(null)} onSaved={load} />}
      {cfg && <StatusSettings open={cfg} onClose={() => setCfg(false)} statuses={statuses} items={items} onChanged={() => { reloadStatuses(); load(); }} />}
    </>
  );
}
