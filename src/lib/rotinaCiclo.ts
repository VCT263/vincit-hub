/**
 * Ciclo de planejar e revisar do /rotina, configurável por pessoa.
 * Cada um escolhe o tamanho do período, os dias (ou nenhum dia fixo), o que aparece e as perguntas da revisão.
 */
import { addDays } from "@/components/dia/shared";

export type Periodo = "dia" | "semana" | "quinzena" | "mes";
export type Modo = "planejar" | "revisar";
export type Ciclo = {
  periodo: Periodo;
  /** dia da semana em que o período começa (semana e quinzena), 0 = domingo */
  inicio: number;
  /** dia da semana de planejar e de revisar; null = sem dia fixo */
  planejar: number | null;
  revisar: number | null;
  /** quantas prioridades escolher por período (0 = não usa) */
  foco: number;
  /** blocos que aparecem na tela */
  blocos: Bloco[];
  perguntas: string[];
};

export const BLOCOS = {
  foco: ["Prioridades do período", "planejar"],
  ultima: ["O que a última revisão pediu", "planejar"],
  pendentes: ["O que ficou do período anterior", "planejar"],
  vence: ["O que vence no período", "planejar"],
  revFoco: ["Prioridades: cumpri?", "revisar"],
  concluidas: ["Concluídas", "revisar"],
  abertas: ["Ficaram abertas", "revisar"],
  conteudos: ["Conteúdos publicados", "revisar"],
  constancia: ["Constância das rotinas", "revisar"],
  perguntas: ["Perguntas da revisão", "revisar"],
  editor: ["Editor de rotinas", "ambos"],
} as const;
export type Bloco = keyof typeof BLOCOS;

export const PERGUNTAS_PADRAO = [
  "O que funcionou e vale repetir?",
  "O que travou? Qual o menor ajuste para o próximo período?",
  "O que pode sair da lista ou esperar?",
];

export const CICLO_PADRAO: Ciclo = {
  periodo: "semana", inicio: 1, planejar: 1, revisar: 5, foco: 3,
  blocos: Object.keys(BLOCOS) as Bloco[],
  perguntas: PERGUNTAS_PADRAO,
};

/** pontos de partida; depois de escolher, a pessoa ajusta o que quiser */
export const MODELOS: { nome: string; desc: string; ciclo: Partial<Ciclo> }[] = [
  { nome: "Planeja e revisa em dias separados", desc: "Semana de segunda a domingo: organiza na segunda, revisa na sexta.", ciclo: { periodo: "semana", inicio: 1, planejar: 1, revisar: 5 } },
  { nome: "Revisão semanal num dia só", desc: "Fecha a semana e já monta a próxima no mesmo momento (estilo GTD). Você escolhe o dia.", ciclo: { periodo: "semana", inicio: 1, planejar: 0, revisar: 0 } },
  { nome: "Dia a dia", desc: "Planeja de manhã e fecha o dia no fim da tarde.", ciclo: { periodo: "dia", planejar: null, revisar: null, foco: 3 } },
  { nome: "Quinzena", desc: "Ciclos de 14 dias, para quem trabalha por sprint.", ciclo: { periodo: "quinzena", inicio: 1, planejar: 1, revisar: 5 } },
  { nome: "Mês", desc: "Planeja nos primeiros dias e revisa nos últimos.", ciclo: { periodo: "mes", planejar: null, revisar: null } },
];

export const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const NOME_PERIODO: Record<Periodo, [string, string]> = { dia: ["do dia", "dia"], semana: ["da semana", "semana"], quinzena: ["da quinzena", "quinzena"], mes: ["do mês", "mês"] };

export function normalizar(c: any): Ciclo {
  const x = { ...CICLO_PADRAO, ...(c && typeof c === "object" ? c : {}) };
  if (!["dia", "semana", "quinzena", "mes"].includes(x.periodo)) x.periodo = "semana";
  x.inicio = Number.isInteger(x.inicio) && x.inicio >= 0 && x.inicio <= 6 ? x.inicio : 1;
  for (const k of ["planejar", "revisar"] as const) if (!(x[k] === null || (Number.isInteger(x[k]) && x[k]! >= 0 && x[k]! <= 6))) x[k] = null;
  x.foco = Math.max(0, Math.min(7, Number(x.foco) || 0));
  x.blocos = Array.isArray(x.blocos) ? x.blocos.filter((b: string) => b in BLOCOS) : CICLO_PADRAO.blocos;
  x.perguntas = Array.isArray(x.perguntas) ? x.perguntas.filter((p: any) => typeof p === "string").slice(0, 10) : PERGUNTAS_PADRAO;
  return x;
}

const dow = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
const fimDoMes = (d: string) => { const x = new Date(d.slice(0, 7) + "-01T12:00:00Z"); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return x.toISOString().slice(0, 10); };
const somaMes = (d: string, n: number) => { const x = new Date(d.slice(0, 7) + "-01T12:00:00Z"); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); };
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);

/** início e fim do período que contém `dia`, deslocado `n` períodos */
export function periodoDe(c: Ciclo, dia: string, n = 0): { inicio: string; fim: string } {
  if (c.periodo === "dia") { const d = addDays(dia, n); return { inicio: d, fim: d }; }
  if (c.periodo === "mes") { const i = somaMes(dia, n); return { inicio: i, fim: fimDoMes(i) }; }
  const volta = (dow(dia) - c.inicio + 7) % 7;
  let ini = addDays(dia, -volta);
  if (c.periodo === "quinzena") {
    // quinzenas contadas a partir de uma data fixa, para não mudarem de semana em semana
    let base = "2026-01-04"; base = addDays(base, (c.inicio - dow(base) + 7) % 7);
    const k = Math.floor(diasEntre(base, ini) / 14);
    ini = addDays(base, k * 14);
  }
  const tam = c.periodo === "semana" ? 7 : 14;
  ini = addDays(ini, n * tam);
  return { inicio: ini, fim: addDays(ini, tam - 1) };
}

/** qual tela abrir hoje: o dia escolhido manda; sem dia fixo, a primeira metade do período planeja e a segunda revisa */
export function modoDeHoje(c: Ciclo, dia: string, hora: number): Modo {
  if (c.periodo === "dia") return hora < 14 ? "planejar" : "revisar";
  const w = dow(dia);
  if (c.revisar === w) return "revisar";
  if (c.planejar === w) return "planejar";
  const { inicio, fim } = periodoDe(c, dia);
  return diasEntre(inicio, dia) < diasEntre(inicio, fim) / 2 ? "planejar" : "revisar";
}

/** qual período cada tela mostra hoje: revisar no começo do período fecha o que acabou;
 *  planejar no fim do período monta o próximo */
export function deslocamento(c: Ciclo, dia: string, modo: Modo): number {
  if (c.periodo === "dia") return 0;
  const { inicio, fim } = periodoDe(c, dia);
  const metade = diasEntre(inicio, dia) >= diasEntre(inicio, fim) / 2;
  if (modo === "revisar") return metade ? 0 : -1;
  return metade ? 1 : 0;
}

export function rotuloPeriodo(c: Ciclo, inicio: string, fim: string) {
  const f = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  if (c.periodo === "dia") return `${DIAS[dow(inicio)]}, ${f(inicio)}`;
  if (c.periodo === "mes") return new Date(inicio + "T12:00:00Z").toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  return `${f(inicio)} a ${f(fim)}`;
}

export function resumoCiclo(c: Ciclo) {
  const [, nome] = NOME_PERIODO[c.periodo];
  if (c.periodo === "dia") return "Ciclo diário: planeja de manhã e fecha o dia à tarde.";
  if (c.periodo === "mes") return "Ciclo mensal: planeja na primeira metade do mês e revisa na segunda metade.";
  const p = c.planejar, r = c.revisar;
  if (p !== null && p === r) return `Ciclo de ${nome}, começando ${em(c.inicio)}: revisa e planeja no mesmo dia, ${em(p)}.`;
  return `Ciclo de ${nome}, começando ${em(c.inicio)}: planeja ${p !== null ? em(p) : "sem dia fixo"} e revisa ${r !== null ? em(r) : "sem dia fixo"}.`;
}

/** "na segunda", "no sábado" */
export const em = (d: number) => (d === 0 || d === 6 ? "no " : "na ") + DIAS[d];
