/**
 * Regras de uso: o kit de trabalho da marca, individual de cada perfil ou cliente.
 * Junta, sem copiar, o que já mora em dois lugares:
 * - no briefing do perfil (Creator › Metas & regras, src/lib/regrasMarketing.ts): modelo de negócio, as 2 metas,
 *   regras duras, grafia, ângulos e aprendizados com status hipótese/firme;
 * - na marca do Design (data.regras): a ordem de montagem da peça e os itens extras do checklist,
 *   mais o que sai calculado da própria marca (contraste da paleta, cor de destaque, letras).
 *
 * O checklist antes de publicar nasce dessas duas partes. regrasText entra no brandPrompt (post, roteiro,
 * edição, motion, peças, páginas, conector); as regras do perfil já vão por regrasTexto do regrasMarketing.
 * A grafia do perfil também entra no vocabulário do Kit de estilo (legenda do vídeo).
 *
 * Método tirado da engenharia reversa do "Brand Kit Mentoria 2027" (28/11/2026).
 */
import { contrast } from "./design";

export type Regras = { montagem?: string[]; checklist?: string[]; atualizado?: string };

const arr = <T,>(v: any): T[] => (Array.isArray(v) ? v.filter(Boolean) : []);
const s = (v: any) => (v == null ? "" : String(v).replace(/\s+/g, " ").trim());

export const regrasDe = (d: any): Regras => (d && typeof d.regras === "object" && d.regras) || {};

/* ── contraste calculado da paleta (WCAG): nunca digitado ── */
export type ParCor = { fg: { hex: string; nome: string }; bg: { hex: string; nome: string }; razao: number; uso: "Tudo" | "Texto e destaque" | "Só título grande" | "Nunca" };
export function paresDeCor(palette: any[]): ParCor[] {
  const pal = arr<any>(palette).filter((p) => /^#?[0-9a-f]{3,8}$/i.test(String(p.hex || "")));
  const out: ParCor[] = [];
  for (const bg of pal) for (const fg of pal) {
    if (fg === bg || String(fg.hex).toLowerCase() === String(bg.hex).toLowerCase()) continue;
    const r = Math.round(contrast(fg.hex, bg.hex) * 10) / 10;
    out.push({ fg: { hex: fg.hex, nome: fg.name || fg.role }, bg: { hex: bg.hex, nome: bg.name || bg.role }, razao: r, uso: r >= 7 ? "Tudo" : r >= 4.5 ? "Texto e destaque" : r >= 3 ? "Só título grande" : "Nunca" });
  }
  return out.sort((a, b) => b.razao - a.razao);
}
/** um par por combinação (o contraste é o mesmo nos dois sentidos) */
export const paresUnicos = (palette: any[]) => paresDeCor(palette).filter((p, i, a) => a.findIndex((q) => q.fg.hex === p.bg.hex && q.bg.hex === p.fg.hex) > i);
export const razaoBR = (r: number) => r.toFixed(1).replace(".", ",");

/* ── grafia do briefing: chips "certo → errado, errado" ── */
export type Grafia = { certo: string; errados: string[] };
export function grafiaPares(chips: any): Grafia[] {
  return arr<string>(chips).map((c) => {
    const [certo, resto = ""] = String(c).split(/\s*(?:→|->|=>)\s*/);
    return { certo: s(certo), errados: resto.split(/\s*[;,]\s*/).map(s).filter(Boolean) };
  }).filter((g) => g.certo);
}
/** grafia no formato do vocabulário do Kit de estilo ("errado = certo", uma por linha) */
export const vocabularioDeGrafia = (chips: any) => grafiaPares(chips).flatMap((g) => g.errados.map((e) => `${e} = ${g.certo}`)).join("\n");
/** formas erradas achadas num texto (match exato, para não confundir "ISYS" com "Isys" quando os dois forem pedidos) */
export const grafiaErrada = (texto: string, chips: any) => grafiaPares(chips).flatMap((g) => g.errados.filter((e) => e.length > 2 && new RegExp(`(^|[^\\p{L}\\d_@])${e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\d_])`, "u").test(texto)).map((e) => `“${e}” → ${g.certo}`));

/** checklist antes de publicar: nasce da marca (cor, letras, contraste, montagem) e do perfil (grafia, regras duras) */
export function checklistDaMarca(d: any, briefing?: any): string[] {
  const r = regrasDe(d);
  const pal = arr<any>(d?.palette);
  const dest = pal.find((p) => p.role === "Primária");
  const t = d?.type || {};
  const ruins = paresUnicos(pal).filter((p) => p.uso === "Nunca").slice(-3).map((p) => `${p.fg.nome} com ${p.bg.nome}`);
  const graf = briefing ? grafiaPares(briefing.grafia).map((g) => g.certo).slice(0, 6) : [];
  const list = [
    dest ? `Destaque em ${dest.name || "cor primária"} ${String(dest.hex).toUpperCase()} só onde o manual manda; o resto na proporção da paleta.` : "",
    t.title ? `Letras do manual: títulos em ${t.title}, texto em ${t.body || "fonte de texto"}.` : "",
    ruins.length ? `Contraste: ${ruins.join(", ")} nunca como texto e fundo.` : "",
    arr(r.montagem).length ? "Peça montada na ordem da marca (Regras de uso)." : "",
    "Logo oficial, sem recolorir, esticar ou pôr sombra, com respiro em volta.",
    graf.length ? `Grafia conferida: ${graf.join(", ")}.` : "Grafia conferida com a lista do perfil.",
    "Regras duras do perfil respeitadas; nenhum número sem fonte.",
    "Nada de texto em cima do rosto (nem testa, nem boca).",
    "Gancho no primeiro segundo e uma ideia só; um pedido de ação no fim.",
    ...arr<string>(r.checklist).map(s),
  ].filter(Boolean);
  return Array.from(new Set(list));
}

/** a parte da marca em texto, para o direcionamento da IA (brandPrompt) */
export function regrasText(d: any): string {
  const r = regrasDe(d);
  const L = (title: string, lines: string[]) => (lines.filter(Boolean).length ? `## ${title}\n${lines.filter(Boolean).join("\n")}` : "");
  const pc = paresUnicos(d?.palette).filter((p) => p.uso !== "Tudo");
  return [
    L("Montagem da peça (ordem fixa)", arr<string>(r.montagem).map((x, i) => `${i + 1}. ${s(x)}`)),
    pc.length ? L("Contraste calculado da paleta", pc.slice(0, 8).map((p) => `- ${p.fg.nome} com ${p.bg.nome}: ${razaoBR(p.razao)}:1, ${p.uso.toLowerCase()}`)) : "",
    L("Checklist antes de publicar (com a grafia, as metas e as regras duras do perfil)", checklistDaMarca(d).map((x) => `- [ ] ${x}`)),
  ].filter(Boolean).join("\n\n");
}
