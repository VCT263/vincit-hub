"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Modal from "@/components/agency/Modal";
import { useAccess } from "@/lib/useAccess";
import { hubAllowed } from "@/lib/access";
import { I } from "@/components/icons";
import { PRIORITIES, TEMPLATES } from "./shared";
import { syncTask, unsyncTask } from "@/lib/gsync";
import { apagarComLixeira } from "@/lib/lixeira";

export const ROUTINE_SPACE = "Rotina";
const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WD_ORDER = [1, 2, 3, 4, 5, 6, 0];
/** acima disso o dia fica lotado: planner cheio vira lista de culpa, não de execução */
const DIA_CHEIO = 4;

type Freq = "daily" | "weekdays" | "days" | "monthly" | "yearly";
export type RoutineForm = {
  title: string; description: string; gatilho: string; minimo: string; porque: string;
  freq: Freq; days: number[]; every: 1 | 2; monthDay: number;
  start: string; until: string; time: string; remind: string; checklist: string[]; priority: string; assignee: string; space_id: string;
};

/**
 * Base dos campos novos (notas da Atena 34c0e669 e 02c9069c, estudos de Eslen Delanogare, Luana Carolina e Ana Jords):
 * - gatilho: hábito pega quando tem contexto fixo ("depois de X, no lugar Y"); mudar o ambiente vale mais que esforço;
 * - versão de 2 minutos: no dia ruim, faz o mínimo e não quebra a sequência (regra 2-2-2);
 * - para quê: disciplina vem de clareza do porquê, ligado à meta única;
 * - nunca falhar 2 vezes seguidas: o painel avisa quando uma ocorrência atrasou;
 * - não lotar o planner: o editor avisa quando o dia passa de 4 rotinas.
 * Os 3 campos ficam no começo da descrição (o banco já copia a descrição para a próxima ocorrência).
 */
const MARCAS = [["gatilho", "Depois de"], ["minimo", "Versão de 2 min"], ["porque", "Para quê"]] as const;
function lerDescricao(d: string | null | undefined) {
  const out = { gatilho: "", minimo: "", porque: "", description: "" };
  const resto: string[] = [];
  for (const linha of (d || "").split("\n")) {
    const m = MARCAS.find(([, rot]) => linha.startsWith(rot + ": "));
    if (m) out[m[0]] = linha.slice(m[1].length + 2).trim(); else resto.push(linha);
  }
  out.description = resto.join("\n").trim();
  return out;
}
function montarDescricao(f: Pick<RoutineForm, "gatilho" | "minimo" | "porque" | "description">) {
  const linhas = MARCAS.filter(([k]) => f[k].trim()).map(([k, rot]) => `${rot}: ${f[k].trim().replace(/\n/g, " ")}`);
  const txt = [...linhas, ...(f.description.trim() ? (linhas.length ? ["", f.description.trim()] : [f.description.trim()]) : [])].join("\n");
  return txt || null;
}

/** modelos para começar: abrem o editor já preenchido, com gatilho e versão mínima sugeridos */
const PRESETS: { k: string; title: string; desc: string; f: Partial<RoutineForm>; gestor?: boolean }[] = [
  { k: "planejar", title: "Planejar a semana", desc: "Revisar atrasadas e distribuir as tarefas pelos dias.",
    f: { freq: "days", days: [1], time: "08:00", gatilho: "abrir o bloco de CEO de segunda", minimo: "escolher as 3 tarefas que mais importam na semana", checklist: ["Revisar atrasadas", "Escolher a meta da semana", "Distribuir tarefas pelos dias", "Conferir agenda"] } },
  { k: "prospectar", title: "Prospecção do dia", desc: "Contatos novos todo dia útil, mesmo que poucos.",
    f: { freq: "weekdays", time: "10:00", gatilho: "o primeiro café, com o celular longe", minimo: "mandar 1 mensagem para alguém da rede quente", porque: "meta de R$ 25 mil por mês até 31/01/2027", checklist: ["Pesquisar 5 contatos", "Mandar as mensagens", "Fazer os follow-ups do dia"] } },
  { k: "pauta", title: "Montar a pauta da semana", desc: "Definir os conteúdos e datas de publicação.", f: { freq: "days", days: [1], minimo: "escolher 1 conteúdo e a data dele" } },
  { k: "gravar", title: "Gravar conteúdos da semana", desc: "Bloco de gravação dos conteúdos em produção.",
    f: { freq: "days", days: [3], minimo: "gravar 1 vídeo curto", checklist: ["Separar roteiros", "Preparar cenário e luz", "Gravar", "Subir arquivos"] } },
  { k: "relatorio", title: "Relatório de desempenho", desc: "Olhar alcance, envios e o que funcionou.", f: { freq: "days", days: [5], minimo: "anotar o melhor e o pior post da semana" } },
  { k: "revisar", title: "Revisar a semana", desc: "O que foi feito, o que ficou e o que ajustar (um ajuste por vez).",
    f: { freq: "days", days: [5], time: "17:00", minimo: "escrever 1 coisa para ajustar na semana que vem", checklist: ["Ver o que foi concluído", "Jogar o que ficou para a próxima semana", "Escolher 1 ajuste"] } },
  { k: "financeiro", title: "Revisão financeira", desc: "Conferir recebimentos, contas a pagar e cobranças.", f: { freq: "days", days: [5], minimo: "conferir o saldo e as cobranças vencidas" }, gestor: true },
  { k: "diagnostico", title: "Diagnóstico do perfil", desc: "Refazer o raio-X do perfil e comparar com o mês anterior.", f: { freq: "monthly", monthDay: 1 } },
];

const REMIND = [
  { k: "", l: "Sem lembrete" }, { k: "0", l: "Na hora" }, { k: "15", l: "15 min antes" },
  { k: "60", l: "1 hora antes" }, { k: "1440", l: "1 dia antes" },
];

const addDays = (d: string, n: number) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dow = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
/** primeira data a partir de d (inclusive) que cai no dia da semana w */
const nextWd = (d: string, w: number) => addDays(d, (w - dow(d) + 7) % 7);
function nextMonthDay(d: string, day: number) {
  const [y, m] = d.split("-").map(Number);
  const at = (yy: number, mm: number) => { const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`; };
  const here = at(y, m);
  return here >= d ? here : m === 12 ? at(y + 1, 1) : at(y, m + 1);
}
const hhmm = (t?: string | null) => (t ? String(t).slice(0, 5) : "");
const fmtTime = (t: string) => (t.endsWith(":00") ? `${Number(t.slice(0, 2))}h` : t.replace(":", "h"));
const ddmm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
/** horário de Brasília → instante ISO, menos o aviso em minutos */
const remindAt = (date: string, time: string, min: string) => (min === "" ? null : new Date(new Date(`${date}T${time || "09:00"}:00-03:00`).getTime() - Number(min) * 60000).toISOString());

/** dias da semana em que a rotina cai (para medir a carga de cada dia) */
function diasDa(f: Pick<RoutineForm, "freq" | "days">) {
  return f.freq === "daily" ? [0, 1, 2, 3, 4, 5, 6] : f.freq === "weekdays" ? [1, 2, 3, 4, 5] : f.freq === "days" ? f.days : [];
}

/** descrição curta da repetição, ex.: "seg, qua, sex · 9h" */
export function scheduleLabel(f: Pick<RoutineForm, "freq" | "days" | "every" | "monthDay" | "time">) {
  const base = f.freq === "daily" ? "Todo dia" : f.freq === "weekdays" ? "Dias úteis" : f.freq === "monthly" ? `Todo dia ${f.monthDay} do mês` : f.freq === "yearly" ? "Todo ano"
    : (f.every === 2 ? "A cada 2 semanas · " : "") + WD_ORDER.filter((w) => f.days.includes(w)).map((w) => WD[w].toLowerCase()).join(", ");
  return f.time ? `${base} · ${fmtTime(f.time)}` : base;
}

/** grupo de tarefas abertas que formam uma rotina → formulário do editor */
function formOf(g: any[], all: any[], today: string): RoutineForm {
  const t = g[0];
  const due = t.due_date || today;
  const days = [...new Set(g.map((x) => dow(x.due_date || today)))];
  const freq: Freq = t.recurrence === "daily" ? "daily" : t.recurrence === "weekdays" ? "weekdays" : t.recurrence === "monthly" ? "monthly" : t.recurrence === "yearly" ? "yearly" : "days";
  let remind = "";
  if (t.remind_at && t.due_date) {
    const diff = Math.round((new Date(`${t.due_date}T${hhmm(t.due_time) || "09:00"}:00-03:00`).getTime() - new Date(t.remind_at).getTime()) / 60000);
    remind = REMIND.find((r) => r.k === String(diff))?.k ?? "0";
  }
  return {
    title: t.title, ...lerDescricao(t.description), freq, days, every: t.recurrence === "biweekly" ? 2 : 1, monthDay: Number(due.slice(8)),
    start: today, until: t.recurrence_until || "", time: hhmm(t.due_time), remind,
    checklist: all.filter((x) => x.parent_id === t.id).sort((a, b) => (a.created_at || "").localeCompare(b.created_at || "")).map((x) => x.title),
    priority: t.priority || "", assignee: t.assignee || "", space_id: t.space_id || "",
  };
}

/** constância: feitas nos últimos 30 dias e ocorrências em atraso (regra de nunca falhar 2 seguidas) */
function constancia(key: string, title: string, abertas: any[], all: any[], today: string) {
  const desde = addDays(today, -30);
  const mesma = (t: any) => (key.startsWith("r:") ? t.routine_key === key : !t.routine_key && t.title === title);
  const feitas = all.filter((t) => t.done && !t.parent_id && t.recurrence && mesma(t) && (t.done_at || "").slice(0, 10) >= desde).length;
  const atrasadas = abertas.filter((t) => t.due_date && t.due_date < today);
  return { feitas, atrasadas };
}

type PanelProps = { spaces: any[]; statuses: any[]; tasks: any[]; today: string; onChanged: () => void; wide?: boolean };

export default function Routines({ open, onClose, ...p }: PanelProps & { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Rotinas" onClose={onClose}>
      <p className="text-sm text-fog mb-4">Tarefas que se repetem sozinhas. Ao concluir, a próxima já aparece com o novo prazo.</p>
      <RoutinesPanel {...p} />
    </Modal>
  );
}

/** Rotinas: o usuário monta as próprias (gatilho, dias, horário, versão mínima, checklist) ou parte de um modelo */
export function RoutinesPanel({ spaces, statuses, tasks, today, onChanged, wide }: PanelProps) {
  const acc = useAccess();
  const gestor = !acc || hubAllowed(acc.tools, "agency");
  const [edit, setEdit] = useState<{ key: string | null; form: RoutineForm } | null>(null);
  const [busy, setBusy] = useState(false);
  const s = () => createClient();
  const space = spaces.find((x) => x.kind === "rotina") || spaces.find((x) => !x.kind && x.name === ROUTINE_SPACE);

  // rotina = tarefas abertas com a mesma routine_key; as antigas (sem chave) no espaço Rotina agrupam pelo título
  const groups = new Map<string, any[]>();
  for (const t of tasks) {
    if (t.done || t.parent_id || !t.recurrence) continue;
    const key = t.routine_key || (space && t.space_id === space.id ? "t:" + t.title : null);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) || []), t]);
  }
  const mine = [...groups.entries()].map(([key, g]) => {
    const sorted = g.sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));
    const f = formOf(sorted, tasks, today);
    return { key, g: sorted, f, c: constancia(key, f.title, sorted, tasks, today) };
  }).sort((a, b) => b.c.atrasadas.length - a.c.atrasadas.length || a.f.title.localeCompare(b.f.title));

  // carga de cada dia da semana (sem contar a rotina que está sendo editada)
  const carga = (semKey: string | null) => {
    const n = [0, 0, 0, 0, 0, 0, 0];
    for (const r of mine) if (r.key !== semKey) for (const w of diasDa(r.f)) n[w]++;
    return n;
  };

  const blank = (p?: Partial<RoutineForm>): RoutineForm => ({
    title: "", description: "", gatilho: "", minimo: "", porque: "", freq: "days", days: [dow(today)], every: 1, monthDay: Number(today.slice(8)), start: today, until: "",
    time: "", remind: "", checklist: [], priority: "", assignee: "", space_id: space?.id || "", ...p,
  });

  async function ensureSpace() {
    if (space) return space.id as string;
    const { data, error } = await s().from("ag_spaces").insert({ name: ROUTINE_SPACE, color: "#d9a88f", position: Date.now() / 1e10, kind: "rotina" }).select().single();
    if (error || !data) { alert(error?.message || "Não foi possível criar o espaço Rotina."); return null; }
    const tpl = TEMPLATES.find((x) => x.k === "simples")!;
    await s().from("ag_space_statuses").insert(tpl.statuses.map(([n, c, ty], i) => ({ space_id: data.id, name: n, color: c, type: ty, position: i })));
    return data.id as string;
  }
  async function firstStatus(spaceId: string) {
    const local = statuses.filter((x) => x.space_id === spaceId).sort((a, b) => a.position - b.position)[0]?.id;
    if (local) return local;
    const { data } = await s().from("ag_space_statuses").select("id").eq("space_id", spaceId).order("position").limit(1);
    return data?.[0]?.id || null;
  }
  /** tira as ocorrências abertas (e o checklist delas) pela lixeira, e da agenda do Google */
  async function remove(g: any[], title: string, semSenha: boolean) {
    const ids = g.map((t) => t.id);
    if (!ids.length) return true;
    const ok = await apagarComLixeira({
      passos: [{ tabela: "ag_tasks", filtro: { parent_id: ids } }, { tabela: "ag_tasks", filtro: { id: ids } }],
      oque: `a rotina "${title}"`, rotulo: `Rotina: ${title}`, link: "/rotina", semSenha,
    });
    if (ok) ids.forEach((id) => unsyncTask(id));
    return ok;
  }

  async function save(key: string | null, f: RoutineForm) {
    const spaceId = f.space_id || (await ensureSpace()); if (!spaceId) return false;
    const status = await firstStatus(spaceId);
    // uma tarefa por dia escolhido; todos os 7 dias vira "todo dia" e seg–sex vira "dias úteis"
    let freq = f.freq;
    const days = [...f.days].sort();
    if (freq === "days" && f.every === 1 && days.length === 7) freq = "daily";
    if (freq === "days" && f.every === 1 && days.join() === "1,2,3,4,5") freq = "weekdays";
    const runs: { due: string; rule: string }[] =
      freq === "daily" ? [{ due: f.start, rule: "daily" }]
      : freq === "weekdays" ? [{ due: [0, 6].includes(dow(f.start)) ? nextWd(f.start, 1) : f.start, rule: "weekdays" }]
      : freq === "monthly" ? [{ due: nextMonthDay(f.start, f.monthDay), rule: "monthly" }]
      : freq === "yearly" ? [{ due: f.start, rule: "yearly" }]
      : days.map((w) => ({ due: nextWd(f.start, w), rule: f.every === 2 ? "biweekly" : "weekly" }));
    const newKey = key?.startsWith("r:") ? key : "r:" + crypto.randomUUID();
    const rows = runs.map((r) => ({
      title: f.title.trim(), description: montarDescricao(f), recurrence: r.rule, recurrence_until: f.until || null, due_date: r.due,
      due_time: f.time || null, remind_at: remindAt(r.due, f.time, f.remind), priority: f.priority || null, assignee: f.assignee || null,
      space_id: spaceId, status_id: status, routine_key: newKey,
    }));
    // editar = trocar as ocorrências abertas: as antigas vão para a lixeira (dá para recuperar) só depois que as novas gravarem
    const { data, error } = await s().from("ag_tasks").insert(rows).select("id");
    if (error) { alert(error.message); return false; }
    const items = f.checklist.map((x) => x.trim()).filter(Boolean);
    if (items.length && data?.length)
      await s().from("ag_tasks").insert(data.flatMap((t: any) => items.map((title) => ({ title, parent_id: t.id, space_id: spaceId, status_id: status, priority: null }))));
    if (key) await remove(groups.get(key) || [], f.title.trim(), true);
    data?.forEach((t: any) => syncTask(t.id));
    return true;
  }

  async function submit(f: RoutineForm) {
    if (!f.title.trim() || (f.freq === "days" && !f.days.length)) return;
    setBusy(true);
    const ok = await save(edit?.key || null, f);
    setBusy(false);
    if (ok) { setEdit(null); onChanged(); }
  }
  async function del(key: string, title: string) {
    setBusy(true);
    const ok = await remove(groups.get(key) || [], title, false);
    setBusy(false);
    if (ok) { setEdit(null); onChanged(); }
  }

  const nextOf = (g: any[]) => g.map((t) => t.due_date).filter(Boolean).sort()[0];
  const usados = new Set(mine.map((r) => r.f.title));

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="label !mb-0">Suas rotinas{mine.length ? ` · ${mine.length}` : ""}</p>
        <button className="btn btn-mint btn-sm" onClick={() => setEdit({ key: null, form: blank() })}><I.plus className="w-4 h-4" /> Nova rotina</button>
      </div>
      {!mine.length ? (
        <p className="text-sm text-fog border border-dashed border-line rounded-xl px-4 py-5 mb-6">Você ainda não tem rotinas. Comece por uma só: crie do zero ou use um dos modelos abaixo.</p>
      ) : (
        <ul className={`mb-6 ${wide ? "grid md:grid-cols-2 gap-2" : "space-y-2"}`}>{mine.map(({ key, g, f, c }) => {
          const nx = nextOf(g);
          const atraso = c.atrasadas.length > 0;
          return (
            <li key={key}>
              <button onClick={() => setEdit({ key, form: f })} className={`w-full text-left flex items-center gap-3 border rounded-xl px-3 py-2.5 ${atraso ? "border-danger/50 bg-danger/5 hover:border-danger" : "border-mint/40 bg-mint/5 hover:border-mint"}`}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{f.title}</p>
                  <p className="text-xs text-fog truncate">{scheduleLabel(f)}{f.gatilho ? ` · depois de ${f.gatilho}` : ""}{f.checklist.length ? ` · ${f.checklist.length} passos` : ""}</p>
                  {atraso
                    ? <p className="text-xs text-danger mt-0.5 truncate">Ficou para trás em {ddmm(c.atrasadas[0].due_date)}. Não deixe virar 2 seguidas{f.minimo ? `: hoje vale a versão de 2 min (${f.minimo})` : ": hoje vale fazer o mínimo"}.</p>
                    : c.feitas > 0 && <p className="text-xs text-mint mt-0.5">Feita {c.feitas} {c.feitas === 1 ? "vez" : "vezes"} nos últimos 30 dias</p>}
                </div>
                {nx && <span className="text-[0.6875rem] text-fog whitespace-nowrap">{atraso ? "atrasada" : `próxima ${nx === today ? "hoje" : ddmm(nx)}`}</span>}
                <I.pen className="w-3.5 h-3.5 text-fog shrink-0" />
              </button>
            </li>
          );
        })}</ul>
      )}

      <p className="label">Modelos para começar</p>
      <ul className={wide ? "grid md:grid-cols-2 gap-x-6 gap-y-2" : "space-y-2"}>
        {PRESETS.filter((p) => (!p.gestor || gestor) && !usados.has(p.title)).map((p) => (
          <li key={p.k} className="flex items-center gap-3 border border-line rounded-xl px-3 py-2.5">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{p.title}</p>
              <p className="text-xs text-fog">{p.desc}</p>
            </div>
            <button className="btn btn-ghost btn-sm shrink-0" onClick={() => setEdit({ key: null, form: blank({ title: p.title, description: p.desc, ...p.f }) })}>Usar</button>
          </li>
        ))}
      </ul>

      {edit && <RoutineEditor initial={edit.form} isNew={!edit.key} busy={busy} spaces={spaces} rotinaId={space?.id} carga={carga(edit.key)}
        onClose={() => setEdit(null)} onSave={submit} onDelete={edit.key ? () => del(edit.key!, edit.form.title) : undefined} />}
    </>
  );
}

function RoutineEditor({ initial, isNew, busy, spaces, rotinaId, carga, onClose, onSave, onDelete }: {
  initial: RoutineForm; isNew: boolean; busy: boolean; spaces: any[]; rotinaId?: string; carga: number[]; onClose: () => void; onSave: (f: RoutineForm) => void; onDelete?: () => void;
}) {
  const [f, setF] = useState(initial);
  const [item, setItem] = useState("");
  const [team, setTeam] = useState<string[]>([]);
  useEffect(() => { createClient().from("ag_team").select("name").order("name").then(({ data }) => setTeam((data || []).map((x: any) => x.name))); }, []);
  const set = (p: Partial<RoutineForm>) => setF((x) => ({ ...x, ...p }));
  const chip = (on: boolean) => `px-3 py-1.5 rounded-full text-sm border ${on ? "bg-mint text-[var(--color-on-mint,#000)] border-mint font-semibold" : "border-line text-fog hover:border-slate"}`;
  const addItem = () => { if (item.trim()) { set({ checklist: [...f.checklist, item.trim()] }); setItem(""); } };
  const otherSpaces = spaces.filter((x) => x.id !== rotinaId && x.kind !== "projetos");
  const invalid = !f.title.trim() || (f.freq === "days" && !f.days.length);
  const cheios = diasDa(f).filter((w) => carga[w] + 1 > DIA_CHEIO);

  return (
    <Modal open title={isNew ? "Nova rotina" : "Editar rotina"} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(f); }} className="space-y-4">
        <div>
          <label className="label">Nome</label>
          <input className="input" autoFocus placeholder="Ex.: Prospecção do dia, Treino, Fechar o caixa" value={f.title} onChange={(e) => set({ title: e.target.value })} />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Depois de</label>
            <input className="input" placeholder="Ex.: o primeiro café, chegar no IPM" value={f.gatilho} onChange={(e) => set({ gatilho: e.target.value })} />
            <p className="text-[0.6875rem] text-fog mt-1">Um momento fixo que já acontece. Hábito pega mais pelo ambiente que pela força de vontade.</p>
          </div>
          <div>
            <label className="label">Versão de 2 minutos</label>
            <input className="input" placeholder="Ex.: mandar 1 mensagem" value={f.minimo} onChange={(e) => set({ minimo: e.target.value })} />
            <p className="text-[0.6875rem] text-fog mt-1">O mínimo que vale no dia ruim. Fazer pouco mantém a sequência; falhar 2 vezes seguidas zera.</p>
          </div>
        </div>
        <div>
          <label className="label">Para quê</label>
          <input className="input" placeholder="Ex.: meta de R$ 25 mil por mês até 31/01/2027" value={f.porque} onChange={(e) => set({ porque: e.target.value })} />
        </div>

        <div>
          <label className="label">Repete</label>
          <div className="flex flex-wrap gap-2">
            {([["daily", "Todo dia"], ["weekdays", "Dias úteis"], ["days", "Dias da semana"], ["monthly", "Todo mês"], ["yearly", "Todo ano"]] as [Freq, string][]).map(([k, l]) => (
              <button type="button" key={k} className={chip(f.freq === k)} onClick={() => set({ freq: k })}>{l}</button>
            ))}
          </div>
          {f.freq === "days" && (
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {WD_ORDER.map((w) => (
                  <button type="button" key={w} aria-pressed={f.days.includes(w)} title={carga[w] ? `${carga[w]} ${carga[w] === 1 ? "rotina" : "rotinas"} nesse dia` : undefined}
                    className={`w-11 ${chip(f.days.includes(w))} !px-0 relative`}
                    onClick={() => set({ days: f.days.includes(w) ? f.days.filter((x) => x !== w) : [...f.days, w] })}>
                    {WD[w]}{carga[w] > 0 && <span className="absolute -top-1.5 -right-1 text-[0.625rem] leading-none bg-panel2 border border-line rounded-full px-1 py-0.5 text-fog">{carga[w]}</span>}
                  </button>
                ))}
              </div>
              <select className="input !w-auto" value={f.every} onChange={(e) => set({ every: Number(e.target.value) as 1 | 2 })}>
                <option value={1}>Toda semana</option><option value={2}>A cada 2 semanas</option>
              </select>
            </div>
          )}
          {f.freq === "monthly" && (
            <div className="mt-3 flex items-center gap-2 text-sm">No dia
              <input type="number" min={1} max={31} className="input !w-20" value={f.monthDay} onChange={(e) => set({ monthDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })} /> de cada mês
            </div>
          )}
          {cheios.length > 0 && (
            <p className="text-xs text-danger mt-2">
              {WD_ORDER.filter((w) => cheios.includes(w)).map((w) => WD[w].toLowerCase()).join(", ")} {cheios.length === 1 ? "fica" : "ficam"} com mais de {DIA_CHEIO} rotinas. Dia lotado vira lista de culpa: tire uma ou mude o dia.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Horário</label>
            <input type="time" className="input" value={f.time} onChange={(e) => set({ time: e.target.value })} />
          </div>
          <div>
            <label className="label">Lembrete</label>
            <select className="input" value={f.remind} onChange={(e) => set({ remind: e.target.value })}>{REMIND.map((r) => <option key={r.k} value={r.k}>{r.l}</option>)}</select>
          </div>
          <div>
            <label className="label">{f.freq === "yearly" ? "Data" : "Começa em"}</label>
            <input type="date" className="input" value={f.start} onChange={(e) => set({ start: e.target.value || f.start })} />
          </div>
          <div>
            <label className="label">Termina em</label>
            <input type="date" className="input" min={f.start} value={f.until} onChange={(e) => set({ until: e.target.value })} title="Deixe vazio para não terminar" />
          </div>
        </div>

        <div>
          <label className="label">Passos</label>
          {!!f.checklist.length && (
            <ul className="space-y-1.5 mb-2">{f.checklist.map((c, i) => (
              <li key={i} className="flex items-center gap-2 bg-panel2 rounded-lg px-3 py-1.5 text-sm">
                <span className="w-3.5 h-3.5 rounded border border-line shrink-0" />
                <input className="flex-1 bg-transparent outline-none" value={c} onChange={(e) => set({ checklist: f.checklist.map((x, j) => (j === i ? e.target.value : x)) })} />
                <button type="button" onClick={() => set({ checklist: f.checklist.filter((_, j) => j !== i) })} className="text-fog hover:text-danger" aria-label="Remover passo"><I.trash className="w-3.5 h-3.5" /></button>
              </li>
            ))}</ul>
          )}
          <div className="flex gap-2">
            <input className="input" placeholder="Adicionar passo" value={item} onChange={(e) => setItem(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }} />
            <button type="button" className="btn btn-ghost" onClick={addItem} aria-label="Adicionar passo"><I.plus className="w-4 h-4" /></button>
          </div>
          {f.checklist.length > 5 && <p className="text-[0.6875rem] text-fog mt-1">Muitos passos deixam a rotina pesada de começar. Vale separar em duas.</p>}
        </div>

        <div>
          <label className="label">Observações</label>
          <textarea className="input min-h-[3.5rem]" placeholder="Opcional" value={f.description} onChange={(e) => set({ description: e.target.value })} />
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="label">Prioridade</label>
            <select className="input" value={f.priority} onChange={(e) => set({ priority: e.target.value })}>
              <option value="">Nenhuma</option>{PRIORITIES.map((p) => <option key={p.k} value={p.k}>{p.l}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Responsável</label>
            <select className="input" value={f.assignee} onChange={(e) => set({ assignee: e.target.value })}>
              <option value="">Eu</option>{team.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Espaço</label>
            <select className="input" value={f.space_id === rotinaId ? "" : f.space_id} onChange={(e) => set({ space_id: e.target.value || rotinaId || "" })}>
              <option value="">Rotina</option>{otherSpaces.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        </div>

        <p className="text-xs text-fog">{f.title.trim() ? `${f.title.trim()}: ` : ""}{scheduleLabel(f)}{f.gatilho.trim() ? `, depois de ${f.gatilho.trim()}` : ""}{f.until ? ` até ${ddmm(f.until)}` : ""}. Ao concluir, a próxima aparece sozinha.</p>
        <div className="flex items-center gap-2 pt-1">
          {onDelete && <button type="button" className="btn btn-ghost text-danger" disabled={busy} onClick={onDelete}><I.trash className="w-4 h-4" /> Excluir</button>}
          <button type="button" className="btn btn-ghost ml-auto" onClick={onClose}>Cancelar</button>
          <button className="btn btn-mint" disabled={busy || invalid}>{busy ? "Salvando…" : isNew ? "Criar rotina" : "Salvar"}</button>
        </div>
      </form>
    </Modal>
  );
}
