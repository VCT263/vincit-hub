/**
 * Som do Motion: escolhe os efeitos do estilo de som (public/sons) para cada cena e mistura numa trilha.
 * O pico de cada som (sons.json, gerado por scripts/gerar-sons.py) cai em cima do movimento.
 */
import { ehEstiloSom, ehPaletaSom, type EstiloSom, type PaletaSom } from "@/lib/editor/som";
import { motionDuration, type MotionSpec } from "./engine";
import PICOS from "./sons.json";

export type PapelSom = "abertura" | "entrada" | "itens" | "destaque" | "transicao" | "marca";
const GANHO: Record<PapelSom, number> = { abertura: 0.7, entrada: 0.8, itens: 0.45, destaque: 0.85, transicao: 0.75, marca: 0.9 };
const GANHO_ESTILO: Partial<Record<EstiloSom, number>> = { minimal: 0.6, delicado: 0.8 };
const SELF = new Set(["lower_third", "transicao", "encerramento"]);

/** Os momentos de som de um motion: [segundo, papel]. */
export function eventosSom(s: MotionSpec): [number, PapelSom][] {
  const k = s.ritmo === "calmo" ? 1.35 : s.ritmo === "rapido" ? 0.72 : 1;
  const ev: [number, PapelSom][] = [];
  let t0 = 0;
  s.cenas.forEach((c, i) => {
    const em = (dt: number, p: PapelSom) => { if (dt >= 0 && dt < c.dur) ev.push([t0 + dt, p]); };
    switch (c.tipo) {
      case "vinheta": em(0.1, "abertura"); em(c.dur * 0.55, "marca"); break;
      case "titulo": case "citacao": case "editorial": em(0.15, "entrada"); break;
      case "palavras": {
        const n = (c.texto || "").split(/\s+/).filter(Boolean).length;
        for (let w = 0; w < Math.min(n, 10); w++) em(w * (c.dur / Math.max(1, n)) + 0.05, w === 0 ? "entrada" : "itens");
        break;
      }
      case "numero": em(0.1, "entrada"); em(1.4 * k, "destaque"); break;
      case "lista": em(0.15, "entrada"); (c.itens || []).filter(Boolean).forEach((_, j) => em(0.45 * k + j * 0.38 * k + 0.3 * k, "itens")); break;
      case "grafico": em(0.15, "entrada"); (c.itens || []).forEach((_, j) => em(0.4 * k + j * 0.15 * k, "itens")); break;
      case "lower_third": em(0.2, "entrada"); break;
      case "cta": em(0.25, "destaque"); break;
      case "encerramento": em(0.3, "marca"); break;
      case "transicao": em(c.dur * 0.45, "transicao"); break;
    }
    t0 += c.dur;
    const prox = s.cenas[i + 1];
    if (prox && s.transicao !== "corte" && !SELF.has(c.tipo) && !SELF.has(prox.tipo)) ev.push([t0 - 0.05, "transicao"]);
  });
  return ev.sort((a, b) => a[0] - b[0]);
}

/** Mistura a trilha de efeitos do motion. Devolve null sem estilo de som ou sem Web Audio. */
export async function trilhaSom(s: MotionSpec, sampleRate = 48000): Promise<AudioBuffer | null> {
  if (!ehEstiloSom(s.som)) return null;
  return mixarEventos(s.som, eventosSom(s), motionDuration(s), sampleRate);
}

/** Mistura os sons do estilo nos momentos dados (usado pelo motor de cenas e pelas peças HyperFrames). */
export type EventoSom = [number, PapelSom] | [number, PapelSom, string];
export async function mixarEventos(estilo: string | undefined, ev: EventoSom[], total: number, sampleRate = 48000, paleta?: PaletaSom | null): Promise<AudioBuffer | null> {
  const temPaleta = ehPaletaSom(paleta);
  if ((!ehEstiloSom(estilo) && !temPaleta) || typeof OfflineAudioContext === "undefined") return null;
  if (!total || !ev.length) return null;
  const ctx = new OfflineAudioContext(2, Math.ceil(total * sampleRate), sampleRate);
  // som de cada evento: a ação da paleta da marca quando a peça marcou uma; senão o papel no estilo
  const chave = (e: EventoSom) => (temPaleta && e[2] && paleta!.acoes[e[2]] ? "@" + e[2] : ehEstiloSom(estilo) ? e[1] : "");
  const buf: Record<string, AudioBuffer> = {};
  await Promise.all(Array.from(new Set(ev.map(chave))).filter(Boolean).map(async (k) => {
    const url = k.startsWith("@") ? paleta!.acoes[k.slice(1)].url : `/sons/${estilo}/${k}.mp3`;
    const r = await fetch(url).catch(() => null);
    if (r?.ok) buf[k] = await ctx.decodeAudioData(await r.arrayBuffer());
  }));
  const picos = (PICOS as Record<string, Record<string, number>>)[estilo || ""] || {};
  const master = ctx.createGain(); master.gain.value = ehEstiloSom(estilo) ? GANHO_ESTILO[estilo] ?? 1 : 1; master.connect(ctx.destination);
  let ultimo = -1;
  for (const e of ev) {
    const [t, p] = e; const k = chave(e);
    const b = buf[k];
    if (!b) continue;
    if (p !== "itens" && t - ultimo < 0.12) continue; // dois sons grandes colados viram ruído
    if (p !== "itens") ultimo = t;
    const acao = k.startsWith("@") ? paleta!.acoes[k.slice(1)] : null;
    const ini = t - (acao ? acao.pico || 0 : picos[p] || 0);
    const src = ctx.createBufferSource(); src.buffer = b;
    const g = ctx.createGain(); g.gain.value = acao?.ganho ?? GANHO[p];
    src.connect(g).connect(acao ? ctx.destination : master); // a paleta já vem com o ganho certo
    src.start(Math.max(0, ini), Math.max(0, -ini));
  }
  return ctx.startRendering();
}

export type EventosHtml = { tweens: [number, number][]; sons: [number, string][] };
const PAPEIS: PapelSom[] = ["abertura", "entrada", "itens", "destaque", "transicao", "marca"];

/**
 * Momentos de som de uma peça HyperFrames. A peça diz onde quer som com rótulos na timeline
 * ("som:destaque", "som:itens:2", 29/11): aí o som segue as etapas da animação, um a um.
 * Peça sem rótulos (antigas e estilos de texto): pega só as animações que se veem (0,12 a 1,6 s;
 * empurrão de câmera e fundos longos ficam de fora), juntas a cada 0,45 s, com abertura, trocas de cena
 * e destaque na última entrada.
 */
export function eventosHtml(ev0: EventosHtml | [number, number][], cenas: { inicio: number }[], total: number): EventoSom[] {
  const { tweens, sons } = Array.isArray(ev0) ? { tweens: ev0, sons: [] as [number, string][] } : ev0;
  const fim = Math.max(0, total - 0.1);
  // rótulo "som:<papel>[:n][@acao]": a ação é o som da paleta da marca
  const marcados = (sons || []).map(([t, nome]) => { const [base, acao] = String(nome).split("@"); const p = base.split(/[:-]/)[1]; return (acao ? [t, p, acao.trim()] : [t, p]) as EventoSom; })
    .filter(([t, p]) => t >= 0 && t < fim && (PAPEIS as string[]).includes(p));
  if (marcados.length) return marcados.sort((a, b) => a[0] - b[0]).slice(0, 24);
  let ini = tweens.filter(([t, d]) => d >= 0.12 && d <= 1.6 && t >= 0 && t < fim).map(([t]) => t).sort((a, b) => a - b);
  if (!ini.length) ini = cenas.map((c) => c.inicio).filter((t) => t < fim);
  const trocas = cenas.map((c) => c.inicio).filter((t) => t > 0.3 && t < fim);
  const ev: EventoSom[] = [[Math.min(ini[0] ?? 0, 0.3), "abertura"]];
  for (const t of trocas) ev.push([t, "transicao"]);
  let ultimo = ev[0][0];
  const resto = ini.filter((t) => t - ev[0][0] > 0.45 && !trocas.some((x) => Math.abs(x - t) < 0.3));
  for (const t of resto) { if (t - ultimo < 0.45) continue; ev.push([t, "itens"]); ultimo = t; }
  const itens = ev.filter((e) => e[1] === "itens");
  if (itens.length) itens[itens.length - 1][1] = "destaque";
  return ev.sort((a, b) => a[0] - b[0]).slice(0, 12);
}
