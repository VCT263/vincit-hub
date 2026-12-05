"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PageHead from "@/components/PageHead";
import { RoutinesPanel } from "@/components/tasks/Routines";
import { syncTask } from "@/lib/gsync";
import { OriginTag, addDays, originOf, tagOf, todayBR, wd } from "@/components/dia/shared";
import { brlShort } from "@/lib/agency";
import { useAccess } from "@/lib/useAccess";
import { hubAllowed } from "@/lib/access";
import {
  BLOCOS, CICLO_PADRAO, DIAS, MODELOS, NOME_PERIODO, PERGUNTAS_PADRAO,
  deslocamento, modoDeHoje, normalizar, periodoDe, resumoCiclo, rotuloPeriodo,
  type Bloco, type Ciclo, type Modo, type Periodo,
} from "@/lib/rotinaCiclo";

const LOCAL = "hub_rotina_ciclo";
type Foco = { t: string; ok?: boolean };
type Registro = { id?: string; inicio: string; fim: string; periodo: string; foco: Foco[]; respostas: Record<string, string> };

/** Rotina: planejar e revisar no ciclo que cada pessoa escolhe (período, dias, blocos e perguntas) */
export default function Rotina() {
  const td = todayBR();
  const acc = useAccess();
  const gestor = !acc || hubAllowed(acc.tools, "agency");

  const [ciclo, setCiclo] = useState<Ciclo>(CICLO_PADRAO);
  const [pronto, setPronto] = useState(false);
  const [ajustar, setAjustar] = useState(false);
  const [mode, setMode] = useState<Modo>("planejar");
  const [n, setN] = useState(0);
  const [uid, setUid] = useState<string | null>(null);

  // carrega o ciclo da pessoa (banco; se ainda não houver, o que ficou neste aparelho; senão o padrão)
  useEffect(() => {
    (async () => {
      const s = createClient();
      const u = (await s.auth.getUser()).data.user?.id || null;
      setUid(u);
      let c: any = null;
      if (u) { const r = await s.from("rotina_ciclos").select("config").eq("owner_id", u).maybeSingle(); c = r.data?.config || null; }
      if (!c) try { c = JSON.parse(localStorage.getItem(LOCAL) || "null"); } catch {}
      const x = normalizar(c);
      const hora = new Date(Date.now() - 3 * 3600e3).getUTCHours();
      const m = modoDeHoje(x, td, hora);
      setCiclo(x); setMode(m); setN(deslocamento(x, td, m)); setPronto(true);
    })();
  }, [td]);

  async function salvarCiclo(c: Ciclo) {
    setCiclo(c);
    try { localStorage.setItem(LOCAL, JSON.stringify(c)); } catch {}
    if (uid) await createClient().from("rotina_ciclos").upsert({ owner_id: uid, config: c, updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
  }
  function trocarModo(m: Modo) { setMode(m); setN(deslocamento(ciclo, td, m)); }

  const { inicio: start, fim: end } = periodoDe(ciclo, td, n);
  const ant = periodoDe(ciclo, td, n - 1);
  const ver = (b: Bloco) => ciclo.blocos.includes(b);
  const [nomeDe] = NOME_PERIODO[ciclo.periodo];

  const [d, setD] = useState<{ tasks: any[]; spaces: any[]; statuses: any[]; content: any[]; tx: any[] }>({ tasks: [], spaces: [], statuses: [], content: [], tx: [] });
  const [pick, setPick] = useState<string | null>(null);
  const [reg, setReg] = useState<Registro | null>(null);
  const [regAnt, setRegAnt] = useState<Registro | null>(null);

  const load = useCallback(async () => {
    if (!pronto) return;
    const s = createClient();
    const [tk, sp, st, ct, tx, rg] = await Promise.all([
      s.from("ag_tasks").select("*"),
      s.from("ag_spaces").select("*").order("position"),
      s.from("ag_space_statuses").select("*").order("position"),
      s.from("content_ideas").select("*").gte("planned_for", start).lte("planned_for", end),
      s.from("ag_transactions").select("id,description,amount,due_date,paid,kind").eq("kind", "entrada").eq("paid", false).is("transfer_id", null).gte("due_date", start).lte("due_date", end),
      s.from("rotina_registros").select("*").eq("periodo", ciclo.periodo).in("inicio", [start, ant.inicio]),
    ]);
    setD({ tasks: tk.data || [], spaces: sp.data || [], statuses: st.data || [], content: ct.data || [], tx: tx.data || [] });
    const rows = rg.data || [];
    const vazio = (i: string, f: string): Registro => ({ inicio: i, fim: f, periodo: ciclo.periodo, foco: [], respostas: {} });
    setReg(rows.find((r: any) => r.inicio === start) || vazio(start, end));
    setRegAnt(rows.find((r: any) => r.inicio === ant.inicio) || null);
  }, [pronto, start, end, ant.inicio, ciclo.periodo]);
  useEffect(() => { load(); }, [load]);

  // prioridades e respostas do período: salva ao sair do campo
  const regRef = useRef(reg); regRef.current = reg;
  async function salvarReg(p: Partial<Registro>) {
    const atual = { ...(regRef.current as Registro), ...p };
    setReg(atual);
    if (!uid) return;
    const { data } = await createClient().from("rotina_registros")
      .upsert({ owner_id: uid, periodo: atual.periodo, inicio: atual.inicio, fim: atual.fim, foco: atual.foco, respostas: atual.respostas, updated_at: new Date().toISOString() }, { onConflict: "owner_id,inicio,periodo" })
      .select("id").maybeSingle();
    if (data?.id) setReg((r) => (r ? { ...r, id: data.id } : r));
  }

  const spaceOf = (t: any) => d.spaces.find((s) => s.id === t.space_id);
  const isRotina = (t: any) => { const sp = spaceOf(t); return !!t.routine_key || sp?.kind === "rotina" || sp?.name === "Rotina"; };
  const top = d.tasks.filter((t) => !t.parent_id && !t.inbox);
  const leftover = top.filter((t) => !t.done && t.due_date && t.due_date < start && !isRotina(t));
  const thisWeek = top.filter((t) => t.due_date && t.due_date >= start && t.due_date <= end);
  const published = d.content.filter((c) => ["publicado", "analisado"].includes(c.status || "") || c.published_at);
  const due = [
    ...thisWeek.filter((t) => !t.done && !isRotina(t)).map((t) => ({ d: t.due_date, title: t.title, tag: originOf(t, spaceOf(t)), href: `/tarefas?${t.project_id ? `projeto=${t.project_id}` : `space=${t.space_id}`}` })),
    ...d.content.filter((c) => !published.includes(c)).map((c) => ({ d: c.planned_for, title: "Publicar: " + c.title, tag: tagOf("conteudo"), href: "/creator/pauta" })),
    ...(gestor ? d.tx.map((x) => ({ d: x.due_date, title: `Vence cobrança · ${x.description || brlShort(x.amount)}`, tag: tagOf("gestor"), href: "/agency/financeiro" })) : []),
  ].sort((a, b) => a.d.localeCompare(b.d));

  async function setDue(ids: string[], date: string | null) {
    if (!ids.length) return;
    setD((p) => ({ ...p, tasks: p.tasks.map((t) => (ids.includes(t.id) ? { ...t, due_date: date } : t)) }));
    await createClient().from("ag_tasks").update({ due_date: date }).in("id", ids);
    ids.forEach((id) => syncTask(id)); setPick(null); load();
  }
  async function toggle(t: any) {
    setD((p) => ({ ...p, tasks: p.tasks.map((x) => (x.id === t.id ? { ...x, done: !t.done } : x)) }));
    await createClient().from("ag_tasks").update({ done: !t.done }).eq("id", t.id); syncTask(t.id); load();
  }

  const doneWeek = top.filter((t) => t.done && t.done_at && t.done_at.slice(0, 10) >= start && t.done_at.slice(0, 10) <= end && !isRotina(t));
  const openWeek = thisWeek.filter((t) => !t.done && !isRotina(t));
  // constância: ocorrências de rotina com data no período, feitas ou não (só até hoje)
  const constancia = useMemo(() => {
    const m = new Map<string, { titulo: string; feitas: number; total: number }>();
    for (const t of top) {
      if (!isRotina(t) || !t.due_date || t.due_date < start || t.due_date > end || t.due_date > td) continue;
      const k = t.routine_key || t.title;
      const x = m.get(k) || { titulo: t.title, feitas: 0, total: 0 };
      x.total++; if (t.done) x.feitas++; m.set(k, x);
    }
    return [...m.values()].sort((a, b) => a.feitas / a.total - b.feitas / b.total);
  }, [top, start, end, td]); // eslint-disable-line react-hooks/exhaustive-deps

  const Check = ({ t }: { t: any }) => <input type="checkbox" checked={!!t.done} onChange={() => toggle(t)} className="accent-[var(--color-mint)] w-4 h-4 shrink-0" />;
  const Pill = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => <button onClick={onClick} className="text-xs border border-line rounded-full px-2.5 py-1 hover:border-slate hover:text-paper whitespace-nowrap">{children}</button>;
  const Kicker = ({ children, tone = "text-fog" }: { children: React.ReactNode; tone?: string }) => <p className={`font-mono text-[0.6875rem] tracking-widest uppercase ${tone} mb-3`}>{children}</p>;

  const focoLista: Foco[] = reg ? [...reg.foco, ...Array(Math.max(0, ciclo.foco - reg.foco.length)).fill(null).map(() => ({ t: "" }))].slice(0, Math.max(ciclo.foco, reg.foco.length)) : [];
  const ajusteAnt = regAnt ? Object.entries(regAnt.respostas || {}).filter(([, v]) => v && v.trim()) : [];
  const periodoTxt = rotuloPeriodo(ciclo, start, end);
  const blocosModo = (Object.keys(BLOCOS) as Bloco[]).filter((b) => ver(b) && (BLOCOS[b][1] === mode || BLOCOS[b][1] === "ambos"));
  const nada = pronto && !blocosModo.length;

  return (
    <>
      <PageHead kicker="SEU DIA · ROTINA" title={mode === "planejar" ? `Planejamento ${nomeDe}` : `Revisão ${nomeDe}`} desc={resumoCiclo(ciclo)}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-panel2 border border-line rounded-xl p-1">
            {(["planejar", "revisar"] as const).map((m) => <button key={m} onClick={() => trocarModo(m)} className={`px-3 py-1.5 text-sm rounded-lg ${mode === m ? "bg-ink text-paper font-semibold" : "text-fog"}`}>{m === "planejar" ? "Planejar" : "Revisar"}</button>)}
          </div>
          <button onClick={() => setAjustar((v) => !v)} className={`text-sm border rounded-xl px-3 py-2 ${ajustar ? "border-mint text-mint" : "border-line text-fog hover:text-paper"}`}>Ajustar meu ciclo</button>
        </div>
      </PageHead>

      {ajustar && <Ajustes ciclo={ciclo} onSave={(c) => { salvarCiclo(c); setN(deslocamento(c, td, mode)); }} onClose={() => setAjustar(false)} />}

      <div className="flex items-center gap-3 mb-4 text-sm">
        <button onClick={() => setN(n - 1)} className="border border-line rounded-lg px-2.5 py-1 text-fog hover:text-paper" aria-label="Período anterior">←</button>
        <span className="font-medium">{periodoTxt}</span>
        <button onClick={() => setN(n + 1)} className="border border-line rounded-lg px-2.5 py-1 text-fog hover:text-paper" aria-label="Próximo período">→</button>
        {n !== deslocamento(ciclo, td, mode) && <button onClick={() => setN(deslocamento(ciclo, td, mode))} className="text-xs text-mint hover:underline">Voltar ao período de hoje</button>}
      </div>

      {nada && <section className="card p-5 mb-4 text-sm text-fog">Nenhum bloco ligado para esta tela. Escolha o que aparece em <button onClick={() => setAjustar(true)} className="text-mint hover:underline">Ajustar meu ciclo</button>.</section>}

      {mode === "planejar" ? (
        <div className="grid lg:grid-cols-2 gap-4 mb-4">
          {ver("foco") && ciclo.foco > 0 && reg && (
            <section className="card p-5">
              <Kicker tone="text-mint">Prioridades {nomeDe} · até {ciclo.foco}</Kicker>
              <p className="text-sm text-fog mb-3">Se só isso sair, o período valeu.</p>
              <ol className="space-y-2">{focoLista.map((f, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="font-mono text-xs text-fog w-4">{i + 1}</span>
                  <input className="input flex-1" defaultValue={f.t} key={`${reg.inicio}-${i}-${f.t}`} placeholder={i === 0 ? "A mais importante" : ""}
                    onBlur={(e) => { const v = e.target.value.trim(); if (v === f.t) return; const nf = [...focoLista]; nf[i] = { ...nf[i], t: v }; salvarReg({ foco: nf.filter((x) => x.t) }); }} />
                </li>
              ))}</ol>
            </section>
          )}
          {ver("ultima") && ajusteAnt.length > 0 && (
            <section className="card p-5">
              <Kicker>Da última revisão</Kicker>
              <dl className="space-y-3 text-sm">{ajusteAnt.map(([q, a]) => <div key={q}><dt className="text-fog text-xs">{q}</dt><dd className="mt-0.5 whitespace-pre-wrap">{a}</dd></div>)}</dl>
            </section>
          )}
          {ver("pendentes") && (
            <section className="card p-5">
              <Kicker tone="text-danger">Ficou de antes · {leftover.length}</Kicker>
              {!leftover.length ? <p className="text-sm text-fog py-4">Nada pendente de períodos anteriores.</p> : (
                <ul className="divide-y divide-line/60">{leftover.map((t) => (
                  <li key={t.id} className="py-2.5 flex flex-wrap items-center gap-2">
                    <Check t={t} /><span className="text-[0.9375rem] flex-1 min-w-[8.75rem] truncate">{t.title}</span>
                    <Pill onClick={() => setDue([t.id], td)}>Para hoje</Pill>
                    {pick === t.id
                      ? <input type="date" autoFocus className="input !py-1 !w-auto text-xs" min={td} onChange={(e) => e.target.value && setDue([t.id], e.target.value)} onBlur={() => setPick(null)} />
                      : <Pill onClick={() => setPick(t.id)}>Escolher dia</Pill>}
                    <Pill onClick={() => setDue([t.id], null)}>Tirar prazo</Pill>
                  </li>
                ))}</ul>
              )}
            </section>
          )}
          {ver("vence") && (
            <section className="card p-5">
              <div className="flex items-center justify-between mb-3"><p className="font-mono text-[0.6875rem] tracking-widest uppercase text-fog">Vence {nomeDe} · {due.length}</p><Link href="/tarefas?view=semana" className="text-xs text-fog hover:text-mint">Ver na visão Semana</Link></div>
              {!due.length ? <p className="text-sm text-fog py-4">Nada com prazo neste período.</p> : (
                <ul className="divide-y divide-line/60">{due.map((x, i) => (
                  <li key={i}><Link href={x.href} className="py-2.5 flex items-center gap-4 hover:text-mint">
                    <span className={`font-mono text-[0.6875rem] w-12 ${x.d === td ? "text-mint" : "text-fog"}`}>{ciclo.periodo === "semana" || ciclo.periodo === "dia" ? wd(x.d) : `${x.d.slice(8)}/${x.d.slice(5, 7)}`}</span>
                    <span className="text-[0.9375rem] flex-1 truncate">{x.title}</span><OriginTag tag={x.tag} />
                  </Link></li>
                ))}</ul>
              )}
            </section>
          )}
        </div>
      ) : (
        <>
          <div className="grid lg:grid-cols-3 gap-4 mb-4">
            {ver("revFoco") && ciclo.foco > 0 && reg && reg.foco.length > 0 && (
              <section className="card p-5">
                <Kicker tone="text-mint">Prioridades: cumpri?</Kicker>
                <ul className="space-y-2">{reg.foco.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={!!f.ok} onChange={() => salvarReg({ foco: reg.foco.map((x, j) => (j === i ? { ...x, ok: !x.ok } : x)) })} className="accent-[var(--color-mint)] w-4 h-4 shrink-0" />
                    <span className={f.ok ? "line-through text-fog" : ""}>{f.t}</span>
                  </li>
                ))}</ul>
              </section>
            )}
            {ver("concluidas") && (
              <section className="card p-5">
                <p className="font-mono text-[0.6875rem] tracking-widest uppercase text-fog">Concluídas</p>
                <p className="font-display text-4xl font-bold mt-2 tabular-nums text-mint">{doneWeek.length}</p>
                <ul className="mt-3 space-y-1 text-sm text-fog">{doneWeek.slice(0, 6).map((t) => <li key={t.id} className="truncate line-through">{t.title}</li>)}</ul>
              </section>
            )}
            {ver("abertas") && (
              <section className="card p-5">
                <div className="flex items-center justify-between"><p className="font-mono text-[0.6875rem] tracking-widest uppercase text-fog">Ficaram abertas</p>
                  {openWeek.length > 0 && <button onClick={() => setDue(openWeek.map((t) => t.id), periodoDe(ciclo, start, 1).inicio)} className="text-xs text-mint hover:underline">Jogar para o próximo período</button>}</div>
                <p className="font-display text-4xl font-bold mt-2 tabular-nums">{openWeek.length}</p>
                <ul className="mt-3 space-y-1.5">{openWeek.slice(0, 6).map((t) => <li key={t.id} className="flex items-center gap-2 text-sm"><Check t={t} /><span className="truncate">{t.title}</span></li>)}</ul>
              </section>
            )}
            {ver("conteudos") && (
              <section className="card p-5">
                <p className="font-mono text-[0.6875rem] tracking-widest uppercase text-fog">Conteúdos {nomeDe}</p>
                <p className="font-display text-4xl font-bold mt-2 tabular-nums">{published.length}<span className="text-lg text-fog font-normal"> de {d.content.length}</span></p>
                <p className="text-sm text-fog mt-2">publicados em {periodoTxt}.</p>
              </section>
            )}
            {ver("constancia") && (
              <section className="card p-5">
                <p className="font-mono text-[0.6875rem] tracking-widest uppercase text-fog mb-3">Constância das rotinas</p>
                {!constancia.length ? <p className="text-sm text-fog">Nenhuma rotina com data neste período até hoje.</p> : (
                  <ul className="space-y-2 text-sm">{constancia.slice(0, 8).map((r) => (
                    <li key={r.titulo} className="flex items-center gap-3">
                      <span className="flex-1 truncate">{r.titulo}</span>
                      <span className={`font-mono text-xs tabular-nums ${r.feitas === r.total ? "text-mint" : r.feitas === 0 ? "text-danger" : "text-fog"}`}>{r.feitas}/{r.total}</span>
                    </li>
                  ))}</ul>
                )}
              </section>
            )}
          </div>
          {ver("perguntas") && ciclo.perguntas.length > 0 && reg && (
            <section className="card p-5 mb-4">
              <Kicker>Perguntas da revisão</Kicker>
              <div className="grid md:grid-cols-2 gap-4">{ciclo.perguntas.map((q) => (
                <label key={q} className="block">
                  <span className="text-sm">{q}</span>
                  <textarea className="input mt-1.5 min-h-[5.25rem]" key={`${reg.inicio}-${q}`} defaultValue={reg.respostas?.[q] || ""}
                    onBlur={(e) => { const v = e.target.value; if (v === (reg.respostas?.[q] || "")) return; salvarReg({ respostas: { ...reg.respostas, [q]: v } }); }} />
                </label>
              ))}</div>
              <p className="text-xs text-fog mt-3">As respostas ficam guardadas por período e aparecem no próximo planejamento.</p>
            </section>
          )}
        </>
      )}

      {ver("editor") && (
        <section className="card p-5">
          <p className="font-mono text-[0.6875rem] tracking-widest uppercase text-fog mb-4">Rotinas</p>
          <RoutinesPanel wide spaces={d.spaces} statuses={d.statuses} tasks={d.tasks} today={td} onChanged={load} />
        </section>
      )}
      {!ver("editor") && <p className="text-xs text-fog">Editor de rotinas escondido. <button onClick={() => setAjustar(true)} className="text-mint hover:underline">Mostrar</button></p>}
    </>
  );
}

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) =>
    <button type="button" onClick={onClick} className={`text-xs rounded-full px-3 py-1.5 border ${on ? "border-mint text-mint bg-mint/10" : "border-line text-fog hover:text-paper"}`}>{children}</button>;
const DiaPick = ({ v, onPick, nulo }: { v: number | null; onPick: (d: number | null) => void; nulo?: string }) => (
    <div className="flex flex-wrap gap-1.5">
      {DIAS.map((dn, i) => <Chip key={i} on={v === i} onClick={() => onPick(i)}>{dn.slice(0, 3)}</Chip>)}
      {nulo && <Chip on={v === null} onClick={() => onPick(null)}>{nulo}</Chip>}
    </div>
  );
const Campo = ({ t, children, dica }: { t: string; children: React.ReactNode; dica?: string }) => (
    <div><p className="text-sm font-medium mb-1.5">{t}</p>{children}{dica && <p className="text-xs text-fog mt-1">{dica}</p>}</div>
  );

/** Painel de ajuste: modelo de partida, período, dias, prioridades, blocos e perguntas */
function Ajustes({ ciclo, onSave, onClose }: { ciclo: Ciclo; onSave: (c: Ciclo) => void; onClose: () => void }) {
  const [c, setC] = useState<Ciclo>(ciclo);
  const [nova, setNova] = useState("");
  const set = (p: Partial<Ciclo>) => setC((x) => ({ ...x, ...p }));
  const semDia = c.periodo === "dia" || c.periodo === "mes";
  return (
    <section className="card p-5 mb-4 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-lg font-semibold">Seu ciclo de planejar e revisar</p>
          <p className="text-sm text-fog mt-1">Escolha um modelo para começar e ajuste o resto do seu jeito. Vale só para a sua conta.</p>
        </div>
        <button onClick={onClose} className="text-fog hover:text-paper text-sm">Fechar</button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2">
        {MODELOS.map((m) => (
          <button key={m.nome} onClick={() => setC(normalizar({ ...c, ...m.ciclo }))} className="text-left border border-line rounded-xl p-3 hover:border-mint">
            <p className="text-sm font-medium">{m.nome}</p><p className="text-xs text-fog mt-1">{m.desc}</p>
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <Campo t="Tamanho do período">
          <div className="flex flex-wrap gap-1.5">{(["dia", "semana", "quinzena", "mes"] as Periodo[]).map((p) => <Chip key={p} on={c.periodo === p} onClick={() => set({ periodo: p })}>{NOME_PERIODO[p][1]}</Chip>)}</div>
        </Campo>
        {!semDia && <Campo t="O período começa"><DiaPick v={c.inicio} onPick={(d) => set({ inicio: d ?? 1 })} /></Campo>}
        {!semDia && <Campo t="Dia de planejar" dica="Neste dia a tela abre no planejamento."><DiaPick v={c.planejar} onPick={(d) => set({ planejar: d })} nulo="sem dia fixo" /></Campo>}
        {!semDia && <Campo t="Dia de revisar" dica="Pode ser o mesmo dia de planejar: revisa e já monta o próximo."><DiaPick v={c.revisar} onPick={(d) => set({ revisar: d })} nulo="sem dia fixo" /></Campo>}
        {semDia && <p className="text-sm text-fog self-end">{c.periodo === "dia" ? "No ciclo diário, a tela abre no planejamento até as 14h e na revisão depois." : "No ciclo mensal, a tela abre no planejamento na primeira metade do mês e na revisão na segunda."}</p>}
        <Campo t="Prioridades por período" dica="0 esconde o bloco. Poucas prioridades funcionam melhor que uma lista longa.">
          <div className="flex flex-wrap gap-1.5">{[0, 1, 2, 3, 4, 5].map((k) => <Chip key={k} on={c.foco === k} onClick={() => set({ foco: k })}>{k}</Chip>)}</div>
        </Campo>
      </div>

      <Campo t="O que aparece">
        <div className="grid sm:grid-cols-3 gap-4">
          {(["planejar", "revisar", "ambos"] as const).map((g) => (
            <div key={g}>
              <p className="text-xs text-fog mb-1.5">{g === "planejar" ? "No planejamento" : g === "revisar" ? "Na revisão" : "Nas duas"}</p>
              <div className="space-y-1.5">{(Object.keys(BLOCOS) as Bloco[]).filter((b) => BLOCOS[b][1] === g).map((b) => (
                <label key={b} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="accent-[var(--color-mint)]" checked={c.blocos.includes(b)} onChange={(e) => set({ blocos: e.target.checked ? [...c.blocos, b] : c.blocos.filter((x) => x !== b) })} />
                  {BLOCOS[b][0]}
                </label>
              ))}</div>
            </div>
          ))}
        </div>
      </Campo>

      <Campo t="Perguntas da revisão" dica="Escreva as suas. As respostas ficam guardadas por período.">
        <ul className="space-y-1.5">{c.perguntas.map((q, i) => (
          <li key={i} className="flex items-center gap-2">
            <input className="input flex-1" value={q} onChange={(e) => set({ perguntas: c.perguntas.map((x, j) => (j === i ? e.target.value : x)) })} />
            <button onClick={() => set({ perguntas: c.perguntas.filter((_, j) => j !== i) })} className="text-xs text-fog hover:text-danger">Tirar</button>
          </li>
        ))}</ul>
        <div className="flex gap-2 mt-2">
          <input className="input flex-1" value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Nova pergunta" onKeyDown={(e) => { if (e.key === "Enter" && nova.trim()) { set({ perguntas: [...c.perguntas, nova.trim()] }); setNova(""); } }} />
          <button onClick={() => { if (nova.trim()) { set({ perguntas: [...c.perguntas, nova.trim()] }); setNova(""); } }} className="btn btn-ghost btn-sm">Pôr</button>
          <button onClick={() => set({ perguntas: PERGUNTAS_PADRAO })} className="text-xs text-fog hover:text-paper">Voltar às sugeridas</button>
        </div>
      </Campo>

      <div className="flex items-center gap-3">
        <button onClick={() => { const x = normalizar({ ...c, perguntas: c.perguntas.map((q) => q.trim()).filter(Boolean) }); onSave(x); onClose(); }} className="btn btn-mint">Salvar meu ciclo</button>
        <button onClick={() => setC(CICLO_PADRAO)} className="text-sm text-fog hover:text-paper">Voltar ao padrão</button>
      </div>
    </section>
  );
}
