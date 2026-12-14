/**
 * Primeiro corte automático: tira pausas, gaguejo, vício de fala, falso começo e tomada repetida.
 * Tudo em tempo do ARQUIVO de origem, usando só a transcrição (palavra com início e fim).
 * A lógica espelha premiere-plugin/cortes.js (código próprio do HUB; a ideia de cortar tropeços pela transcrição é comum a vários kits de edição):
 * o plugin roda em UXP e não importa TypeScript, então as duas cópias ficam em sincronia pelo teste em scripts/testar-primeiro-corte.mjs.
 */
import { segLen, uid, type Kit, type Media, type Project, type Segment, type Word } from "./model";

export type Corte = { inicio: number; fim: number; motivo: string; tipo: "pausa" | "gaguejo" | "vicio" | "falso" | "tomada" };
export type RelatorioCorte = { porMidia: { mediaId: string; nome: string; cortes: Corte[] }[]; antes: number; depois: number; tirado: number };

const r2 = (n: number) => Math.round(n * 100) / 100;
const norm = (t: string) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");
const VICIOS = ["e", "ee", "eh", "ah", "ha", "ahn", "hum", "hmm", "uhm", "tipo", "ne"];

type W = { s: number; e: number; t: string };
const limpas = (words: Word[]): W[] => (words || []).filter((w) => w && w.t && w.s != null).map((w) => ({ s: +w.s, e: w.e != null ? +w.e : +w.s + 0.3, t: String(w.t) })).sort((a, b) => a.s - b.s);

export function acharPausas(words: Word[], duracao: number, pausaMin: number, folga: number): Corte[] {
  const ws = limpas(words);
  if (!ws.length) return [];
  const out: Corte[] = [];
  const add = (ini: number, fim: number, motivo: string) => { ini = Math.max(0, ini); fim = Math.min(duracao, fim); if (fim - ini >= 0.15) out.push({ inicio: r2(ini), fim: r2(fim), motivo, tipo: "pausa" }); };
  if (ws[0].s - folga > 0 && ws[0].s >= pausaMin) add(0, ws[0].s - folga, "Silêncio no começo");
  let fimFala = ws[0].e;
  for (let i = 1; i < ws.length; i++) {
    const gap = ws[i].s - fimFala;
    if (gap >= pausaMin) add(fimFala + folga, ws[i].s - folga, `Pausa de ${gap.toFixed(1).replace(".", ",")} s`);
    fimFala = Math.max(fimFala, ws[i].e);
  }
  if (duracao - fimFala >= pausaMin) add(fimFala + folga, duracao, "Silêncio no fim");
  return out;
}

function frases(ws: W[], gap: number) {
  const grupos: W[][] = [];
  let cur: W[] = [];
  ws.forEach((w, i) => {
    if (cur.length && w.s - ws[i - 1].e >= gap) { grupos.push(cur); cur = []; }
    cur.push(w);
    if (/[.!?]$/.test(w.t)) { grupos.push(cur); cur = []; }
  });
  if (cur.length) grupos.push(cur);
  return grupos.map((f) => ({ s: f[0].s, e: f[f.length - 1].e, ws: f, set: new Set(f.map((w) => norm(w.t)).filter(Boolean)), txt: f.map((w) => w.t.trim()).join(" ") }));
}
const jaccard = (a: Set<string>, b: Set<string>) => { let n = 0; a.forEach((x) => { if (b.has(x)) n++; }); return n / Math.max(1, a.size + b.size - n); };
const curto = (t: string, n: number) => { const p = String(t).split(/\s+/); return p.slice(0, n).join(" ") + (p.length > n ? "…" : ""); };

export function acharTropecos(words: Word[], vicios?: string[], silMin = 0.15): Corte[] {
  const ws = limpas(words);
  const out: Corte[] = [];
  const vs = new Set((vicios && vicios.length ? vicios : VICIOS).map(norm));
  for (let i = 0; i + 1 < ws.length; i++) {
    const a = norm(ws[i].t), b = norm(ws[i + 1].t);
    if (a && a === b && a.length <= 12 && ws[i + 1].s - ws[i].e < 0.6) out.push({ inicio: r2(ws[i].s), fim: r2(ws[i + 1].s), motivo: `Gaguejo: "${ws[i].t.trim()} ${ws[i + 1].t.trim()}"`, tipo: "gaguejo" });
  }
  ws.forEach((w, i) => {
    if (!vs.has(norm(w.t))) return;
    const antes = i ? w.s - ws[i - 1].e : 1, depois = i + 1 < ws.length ? ws[i + 1].s - w.e : 1;
    if (antes >= silMin && depois >= silMin) out.push({ inicio: r2(w.s), fim: r2(w.e), motivo: `Vício: "${w.t.trim()}"`, tipo: "vicio" });
  });
  const fs = frases(ws, 0.45);
  let ate = -1;
  for (let i = 0; i < fs.length; i++) {
    if (i <= ate) continue;
    for (let j = i + 1; j <= Math.min(fs.length - 1, i + 3); j++) {
      const a = fs[i], b = fs[j];
      // falso começo: só com a frase seguinte, e ela precisa recomeçar com as mesmas palavras (as 2 primeiras, ou a única)
      const prefixo = Math.min(2, a.ws.length);
      const falso = j === i + 1 && a.ws.length <= 4 && b.ws.length > a.ws.length && a.ws.slice(0, prefixo).every((w, k) => norm(w.t) === norm(b.ws[k].t)) && (prefixo === 2 || norm(a.ws[0].t).length >= 4);
      if ((a.ws.length >= 3 && jaccard(a.set, b.set) >= 0.55) || falso) {
        // sai só a tomada antiga; o que foi dito entre ela e a nova fica
        out.push({ inicio: r2(a.s), fim: r2(fs[i + 1].s), motivo: `${falso ? "Falso começo" : "Tomada repetida"}: "${curto(a.txt, 6)}"`, tipo: falso ? "falso" : "tomada" });
        ate = j - 1;
        break;
      }
    }
  }
  return out.sort((a, b) => a.inicio - b.inicio);
}

/** junta cortes que se encostam ou se sobrepõem */
export function juntar(cortes: Corte[]): Corte[] {
  const cs = cortes.filter((c) => c.fim > c.inicio).map((c) => ({ ...c })).sort((a, b) => a.inicio - b.inicio);
  const out: Corte[] = [];
  for (const c of cs) {
    const last = out[out.length - 1];
    if (last && c.inicio <= last.fim + 0.02) { last.fim = Math.max(last.fim, c.fim); if (!last.motivo.includes(c.motivo)) last.motivo += " + " + c.motivo; }
    else out.push(c);
  }
  return out;
}

/** tira os cortes (tempo do arquivo) de cada trecho da timeline; cada pedaço com menos de 0,1 s some */
export function subtrair(seg: Segment, cortes: Corte[]): Segment[] {
  let pedacos: [number, number][] = [[seg.in, seg.out]];
  for (const c of cortes) {
    pedacos = pedacos.flatMap(([a, b]): [number, number][] => (c.fim <= a || c.inicio >= b ? [[a, b]] : ([[a, Math.min(b, c.inicio)], [Math.max(a, c.fim), b]] as [number, number][]).filter(([x, y]) => y - x >= 0.1)));
  }
  return pedacos.map(([a, b], i) => ({ id: i === 0 ? seg.id : uid(), mediaId: seg.mediaId, in: a, out: b }));
}

/** o primeiro corte do projeto inteiro. Não mexe em B-roll nem em clipe sem transcrição. */
export function primeiroCorte(p: Project, media: Media[], kit: Kit): { segments: Segment[]; relatorio: RelatorioCorte } {
  const regras = kit.regras || {};
  const pausaMin = (regras.silencio_ms ?? 350) / 1000;
  const folga = (regras.folga_ms ?? 100) / 1000;
  const porMidia: RelatorioCorte["porMidia"] = [];
  const cortesDe = new Map<string, Corte[]>();
  for (const m of media) {
    if (m.broll || !m.words?.length) continue;
    const todos = juntar([...acharPausas(m.words, m.duration, pausaMin, folga), ...acharTropecos(m.words, regras.vicios, 0.15)]);
    cortesDe.set(m.id, todos);
    if (todos.length) porMidia.push({ mediaId: m.id, nome: m.name, cortes: todos });
  }
  const segments = p.segments.flatMap((s) => (cortesDe.has(s.mediaId) ? subtrair(s, cortesDe.get(s.mediaId)!) : [s]));
  const antes = p.segments.reduce((a, s) => a + segLen(s), 0);
  const depois = segments.reduce((a, s) => a + segLen(s), 0);
  return { segments, relatorio: { porMidia, antes, depois, tirado: antes - depois } };
}
