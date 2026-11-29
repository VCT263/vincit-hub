/**
 * Regras de uso da marca (data.regras da marca no Design): a parte operacional do kit de marca,
 * individual de cada perfil ou cliente. O manual diz quem a marca é; as regras de uso dizem como
 * fazer a peça sem errar e o que os números já ensinaram.
 *
 * Tudo aqui entra no brandPrompt, então vale para post, carrossel, roteiro, legenda, edição de vídeo,
 * motion, peças do Design, páginas e o conector do Claude. A grafia também vira o vocabulário do
 * Kit de estilo (legenda do vídeo). Fotografia continua em data.foto_moodboard e o técnico de vídeo
 * (LUFS, cortes, legenda) continua no Kit de estilo: aqui não se repete o que já existe.
 *
 * Método tirado da engenharia reversa do "Brand Kit Mentoria 2027" (28/11/2026): cada regra diz de onde
 * veio, e regra de marketing nasce como hipótese e só vira firme quando o número do mês confirma.
 */
import { contrast } from "./design";

export type Grafia = { certo: string; errado?: string };
export type Numero = { valor: string; uso?: string };
export type Meta = { nome: string; alvo: string; como?: string; atual?: string };
export type RegraMkt = { regra: string; status: "firme" | "hipotese"; prova?: string; desde?: string };
export type Angulo = { nome: string; porque?: string };
export type Regras = {
  grafia?: Grafia[];
  numeros?: Numero[];
  duras?: string[];
  montagem?: string[];
  metas?: Meta[];
  marketing?: RegraMkt[];
  angulos?: Angulo[];
  checklist?: string[];
  atualizado?: string;
};

/** regras duras que toda marca do HUB já nasce com (a pessoa pode tirar ou trocar) */
export const DURAS_PADRAO = [
  "Nenhum número inventado: só número com fonte (quem, quando, quanto).",
  "Rosto de cliente só com autorização por escrito.",
  "Nenhum dado pessoal de cliente na peça, nem anonimizado.",
  "Sem contagem regressiva ou escassez falsa: oferta só com motivo e prazo reais.",
  "Só trilha licenciada ou da biblioteca do Instagram; trilha de origem desconhecida não entra.",
  "Nome, preço, data e número sempre em texto do HUB, nunca gerado por IA de imagem ou vídeo.",
];

const arr = <T,>(v: any): T[] => (Array.isArray(v) ? v.filter(Boolean) : []);
const s = (v: any) => (v == null ? "" : String(v).replace(/\s+/g, " ").trim());

export const regrasDe = (d: any): Regras => (d && typeof d.regras === "object" && d.regras) || {};
export const temRegras = (d: any) => { const r = regrasDe(d); return !!(arr(r.grafia).length || arr(r.numeros).length || arr(r.metas).length || arr(r.marketing).length || arr(r.angulos).length || arr(r.montagem).length || arr(r.checklist).length || arr(r.duras).length); };
/** regras duras em vigor: as da marca ou, se ela nunca mexeu, as padrão */
export const durasDe = (d: any): string[] => { const r = regrasDe(d); return Array.isArray(r.duras) ? r.duras.filter(Boolean) : DURAS_PADRAO; };

/** onde cada par de cores da paleta pode ser usado (WCAG): calculado, nunca digitado */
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
const razaoBR = (r: number) => r.toFixed(1).replace(".", ",");

/** grafia no formato do vocabulário do Kit de estilo ("errado = certo", uma por linha) */
export function vocabularioDaMarca(d: any): string {
  return arr<Grafia>(regrasDe(d).grafia).filter((g) => s(g.certo) && s(g.errado))
    .flatMap((g) => s(g.errado).split(/\s*[;,]\s*/).filter(Boolean).map((e) => `${e.replace(/^"|"$/g, "")} = ${s(g.certo)}`)).join("\n");
}

/** checklist antes de publicar: nasce do manual (cor, letra, grafia, números, regras duras) + itens da marca */
export function checklistDaMarca(d: any): string[] {
  const r = regrasDe(d);
  const pal = arr<any>(d?.palette);
  const dest = pal.find((p) => p.role === "Primária");
  const t = d?.type || {};
  const graf = arr<Grafia>(r.grafia).map((g) => s(g.certo)).filter(Boolean).slice(0, 6);
  const nums = arr<Numero>(r.numeros).map((n) => s(n.valor)).filter(Boolean).slice(0, 3);
  const nunca = pares(pal);
  const list = [
    dest ? `Destaque em ${dest.name || "cor primária"} ${String(dest.hex).toUpperCase()} só onde o manual manda; o resto na proporção da paleta.` : "",
    t.title ? `Letras do manual: títulos em ${t.title}, texto em ${t.body || "fonte de texto"}.` : "",
    nunca ? `Contraste: ${nunca} nunca como texto e fundo.` : "",
    "Logo oficial, sem recolorir, esticar ou pôr sombra, com respiro em volta.",
    graf.length ? `Grafia conferida: ${graf.join(", ")}.` : "",
    nums.length ? `Número só o oficial: ${nums.join(", ")}. Nenhum outro.` : "Nenhum número sem fonte.",
    "Nada de texto em cima do rosto (nem testa, nem boca).",
    "Gancho no primeiro segundo e uma ideia só; um pedido de ação no fim.",
    ...durasDe(d).filter((x) => /autoriza|trilha/i.test(x)).map((x) => x.replace(/:.*$/, ".")),
    ...arr<string>(r.checklist).map(s),
  ].filter(Boolean);
  return Array.from(new Set(list));
}

/** pares de cor que dão "Nunca", em texto curto */
function pares(pal: any[]): string {
  const ruins = paresUnicos(pal).filter((p) => p.uso === "Nunca").slice(-3);
  return ruins.map((p) => `${p.fg.nome} com ${p.bg.nome}`).join(", ");
}

/** as regras em texto, para o direcionamento da IA (brandPrompt) */
export function regrasText(d: any): string {
  const r = regrasDe(d);
  const L = (title: string, lines: string[]) => (lines.filter(Boolean).length ? `## ${title}\n${lines.filter(Boolean).join("\n")}` : "");
  const graf = arr<Grafia>(r.grafia).filter((g) => s(g.certo));
  const nums = arr<Numero>(r.numeros).filter((n) => s(n.valor));
  const metas = arr<Meta>(r.metas).filter((m) => s(m.nome));
  const mkt = arr<RegraMkt>(r.marketing).filter((m) => s(m.regra));
  const ang = arr<Angulo>(r.angulos).filter((a) => s(a.nome));
  const pc = paresUnicos(d?.palette).filter((p) => p.uso !== "Tudo");
  return [
    L("Grafia (o que não pode sair errado na tela e na legenda)", graf.map((g) => `- Certo: ${s(g.certo)}${s(g.errado) ? ` · errado: ${s(g.errado)}` : ""}`)),
    L("Números oficiais (só estes; nenhum outro número sem fonte)", nums.map((n) => `- ${s(n.valor)}${s(n.uso) ? ` (${s(n.uso)})` : ""}`)),
    L("Regras duras de qualquer peça", durasDe(d).map((x) => `- ${s(x)}`)),
    L("Montagem da peça (ordem fixa)", arr<string>(r.montagem).map((x, i) => `${i + 1}. ${s(x)}`)),
    pc.length ? L("Contraste calculado da paleta", pc.slice(0, 8).map((p) => `- ${p.fg.nome} com ${p.bg.nome}: ${razaoBR(p.razao)}:1, ${p.uso.toLowerCase()}`)) : "",
    L("Metas de desempenho deste perfil", metas.map((m) => `- ${s(m.nome)}: ${s(m.alvo)}${s(m.como) ? ` (${s(m.como)})` : ""}${s(m.atual) ? `; hoje: ${s(m.atual)}` : ""}`)),
    mkt.length ? L("O que os números já ensinaram", [
      ...mkt.map((m) => `- [${m.status === "firme" ? "firme" : "hipótese"}] ${s(m.regra)}${s(m.prova) ? ` Prova: ${s(m.prova)}` : ""}`),
      "- Regra firme é obrigatória. Hipótese é para testar: use quando couber e diga que é teste. No fechamento do mês, confira cada hipótese com ler_desempenho e proponha subir para firme ou tirar (salvar_regras_marca).",
    ]) : "",
    L("Ângulos que o público já respondeu", ang.map((a) => `- ${s(a.nome)}${s(a.porque) ? `: ${s(a.porque)}` : ""}`)),
    L("Checklist antes de publicar", checklistDaMarca(d).map((x) => `- [ ] ${x}`)),
  ].filter(Boolean).join("\n\n");
}
