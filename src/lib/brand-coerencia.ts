/* Coerência da criação de marca (feedback da marca Palas, 30/11/2026, issue #216).
   Regras que amarram as etapas entre si para o resultado não sair "básico e sem direção":
   - arquétipo cruzando vários sinais do briefing, não só o ponto da roda;
   - cores que o cliente não quer como filtro duro da paleta;
   - fontes vetadas para logotipo (as que denunciam trabalho de IA);
   - expressão verbal mínima preenchida a partir do tom, para a pessoa só revisar;
   - a decisão de código do nicho com o risco de cada lado (Neumeier, Zag).
   Sem React: roda no navegador, nas rotas de API e no conector MCP. */
import { ARCHETYPES, archetypeMix, type Archetype } from "./brand-strategy";
import { hexToRgb, hexToHsl, hslToHex, type Swatch } from "./design";
import { arqMix } from "./briefing-cliente";

const norm = (s: any) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const arr = (v: any): string[] => (Array.isArray(v) ? v.filter(Boolean).map(String) : v ? String(v).split(/\n+/).filter(Boolean) : []);

/* ───────── 1. Arquétipo cruzado ───────── */

/** radicais que puxam cada arquétipo (palavras do briefing, história, orgulho, propósito) */
const ARQ_RADICAIS: Record<string, string[]> = {
  inocente: ["simpl", "leve", "pur", "otimis", "honest", "natural", "tranquil"],
  sabio: ["conhec", "metod", "clarez", "estud", "verdad", "criter", "ensin", "dado", "intelig", "saber", "analis", "racional", "lucid"],
  explorador: ["liberd", "descob", "aventur", "viag", "autent", "livre", "caminho", "explor", "independ"],
  rebelde: ["ousad", "provoc", "quebr", "contra", "ruptur", "sem filtro", "inconform", "desafi"],
  mago: ["transform", "visao", "visionar", "encant", "magi", "inova", "intuit", "revel"],
  heroi: ["supera", "corag", "forca", "forte", "disciplin", "conquist", "resultado", "meta", "resilien", "constanc", "vencer", "esforc", "sacrific", "execuc"],
  amante: ["desej", "sensu", "eleg", "beleza", "bonit", "sedu", "intim", "especial", "paixa", "charm"],
  bobo: ["divert", "alegr", "humor", "brinc", "espontan", "irreveren"],
  cara_comum: ["proxim", "gente", "real", "acessiv", "junto", "amig", "pe no chao", "sincer"],
  cuidador: ["cuid", "acolh", "proteg", "carinh", "atenc", "empat", "generos", "servir", "ajud"],
  governante: ["lider", "padra", "exclus", "excelen", "sofistic", "solid", "estrutur", "control", "premium", "refinad", "legado", "ordem", "organiz", "seguranc", "patrimon", "gestao", "confian"],
  criador: ["criativ", "criar", "criad", "autoral", "origin", "arte", "artist", "feito a mao", "oficio", "constru", "capricho", "design", "imagin"],
};
/** estilos visuais do briefing do cliente → arquétipos que eles costumam vestir */
const ESTILO_ARQ: Record<string, string[]> = {
  minimal: ["sabio", "governante"], elegante: ["governante", "amante"], delicado: ["inocente", "cuidador"],
  natural: ["explorador", "cuidador"], luxo: ["governante", "amante"], moderno: ["rebelde", "criador"],
  jovem: ["bobo", "inocente"], esportivo: ["heroi", "explorador"], artesanal: ["criador", "cara_comum"], tech: ["mago", "sabio"],
};

export type SinaisArq = { arq?: { x: number; y: number }; palavras?: string[]; estilos?: string[]; historia?: string };
export type MixCruzado = { mix: { a: Archetype; pct: number }[]; sinais: string[] };

/** distribuição de pontos por arquétipo a partir de um texto */
function porTexto(t: string) {
  const s = norm(t); const out: Record<string, number> = {};
  if (!s.trim()) return out;
  for (const [k, rs] of Object.entries(ARQ_RADICAIS)) for (const r of rs) { const n = s.split(r).length - 1; if (n) out[k] = (out[k] || 0) + n; }
  return out;
}
const normaliza = (m: Record<string, number>) => { const t = Object.values(m).reduce((a, b) => a + b, 0); return t ? Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / t])) : null; };

/** mistura de até 3 arquétipos cruzando roda (40%), palavras (25%), história do fundador (20%) e estilos (15%) */
export function arqCruzado(s: SinaisArq): MixCruzado {
  const fontes: [string, number, Record<string, number> | null][] = [];
  if (s.arq) {
    const m = arqMix(s.arq);
    fontes.push(["a roda", .4, normaliza(Object.fromEntries(m.map((x) => [x.a.k, x.pct])))]);
  }
  if (s.palavras?.length) fontes.push(["as palavras", .25, normaliza(porTexto(s.palavras.join(" ")))]);
  if (s.historia?.trim()) fontes.push(["a história do fundador", .2, normaliza(porTexto(s.historia))]);
  if (s.estilos?.length) {
    const m: Record<string, number> = {};
    s.estilos.forEach((e) => (ESTILO_ARQ[e] || []).forEach((k, i) => (m[k] = (m[k] || 0) + (i ? 1 : 1.5))));
    fontes.push(["os estilos", .15, normaliza(m)]);
  }
  const validas = fontes.filter(([, , m]) => m);
  const peso = validas.reduce((t, [, w]) => t + w, 0) || 1;
  const total: Record<string, number> = {};
  for (const [, w, m] of validas) for (const [k, v] of Object.entries(m!)) total[k] = (total[k] || 0) + (v * w) / peso;
  const top = Object.entries(total).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, v]) => v > .04);
  const soma = top.reduce((t, [, v]) => t + v, 0) || 1;
  const pct = top.map(([, v]) => Math.max(5, Math.round(((v / soma) * 100) / 5) * 5));
  if (pct.length) pct[0] += 100 - pct.reduce((t, n) => t + n, 0);
  return {
    mix: top.map(([k], i) => ({ a: ARCHETYPES.find((a) => a.k === k)!, pct: pct[i] })).filter((m) => m.a).sort((m, n) => n.pct - m.pct),
    sinais: validas.map(([l]) => l),
  };
}

/** os sinais de um projeto de marca já criado (briefing interno + respostas do cliente guardadas em data.cliente) */
export function sinaisDoProjeto(d: any = {}): SinaisArq {
  const b = d.brief || {}; const c = d.cliente || {};
  return {
    arq: c.arq, estilos: c.estilos,
    palavras: [...arr(b.palavras), ...arr(b.atributo).map((x) => x.split(/[:.]/)[0])],
    historia: [b.historia_fundador, b.proposito, b.framework].filter(Boolean).join("\n"),
  };
}

/* ───────── 4. Cores que o cliente não quer: filtro duro ───────── */

/** nomes de cor do briefing do cliente (mesma lista de src/lib/briefing-cliente.ts CORES) */
const NOMES_COR: Record<string, string> = {
  branco: "#ffffff", "off-white": "#f3efe8", nude: "#e6cfbf", areia: "#d8c3a5", "rosa claro": "#f2c9cf", rosa: "#e48aa0", terracota: "#c0603f",
  vermelho: "#c9252c", laranja: "#f08a24", amarelo: "#f2c84b", dourado: "#c2a56b", marrom: "#6b4a35", "verde-oliva": "#6e7444", verde: "#2f7d4f",
  "verde-agua": "#7fc8b8", "azul claro": "#a9c8e8", azul: "#2357a6", "azul-marinho": "#14264a", lilas: "#b7a3d6", roxo: "#5b2a86", cinza: "#9a9a9a", grafite: "#3a3a3a", preto: "#0e0e0e",
};
/** hex das cores evitadas (aceita nome, "azul claro", "#8FA3B8" ou texto com o nome dentro) */
export function hexEvitados(evita: any): { n: string; h: string }[] {
  const out: { n: string; h: string }[] = [];
  for (const raw of arr(evita)) {
    const s = norm(raw).trim();
    const hex = s.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/);
    if (hex) { out.push({ n: raw, h: hex[0] }); continue; }
    // o nome mais longo que aparece no texto (azul claro antes de azul)
    const nome = Object.keys(NOMES_COR).sort((a, b) => b.length - a.length).find((k) => s === k || new RegExp(`(^|[^a-z])${k.replace("-", "[- ]?")}($|[^a-z])`).test(s));
    if (nome) out.push({ n: raw, h: NOMES_COR[nome] });
  }
  return out;
}
function lab(h: string) {
  const [r, g, b] = hexToRgb(h).map((v) => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; });
  const f = (t: number) => (t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const X = f((r * .4124 + g * .3576 + b * .1805) / .95047), Y = f(r * .2126 + g * .7152 + b * .0722), Z = f((r * .0193 + g * .1192 + b * .9505) / 1.08883);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}
/** distância perceptual (CIE76) entre duas cores */
export const deltaE = (a: string, b: string) => { const [x, y] = [lab(a), lab(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const LIMITE = 22;
export const corEvitada = (hex: string, ev: { n: string; h: string }[]) => ev.find((e) => deltaE(hex, e.h) < LIMITE);

/** tira da paleta qualquer cor perto de uma cor evitada: gira o matiz (e, nos neutros, só o tom) até sair de perto */
export function filtraEvitadas(pal: Swatch[], evita: any): { palette: Swatch[]; trocadas: { de: string; para: string; por: string }[] } {
  const ev = hexEvitados(evita);
  const trocadas: { de: string; para: string; por: string }[] = [];
  if (!ev.length) return { palette: pal, trocadas };
  const palette = pal.map((s) => {
    const hit = corEvitada(s.hex, ev);
    if (!hit || s.locked) return s;
    const [h, sat, l] = hexToHsl(s.hex);
    const neutro = s.role === "Escuro" || s.role === "Claro";
    const tentativas = neutro
      ? [[30, 0], [-30, 0], [60, -.5], [180, -.6], [0, -1]]
      : [[40, 0], [-40, 0], [80, 0], [-80, 0], [140, 0], [180, 0], [0, 25], [0, -25]];
    for (const [dh, ds] of tentativas) {
      const novo = hslToHex(h + dh, ds < 0 ? Math.max(0, sat * (1 + ds)) : sat, neutro ? l : Math.max(12, Math.min(88, l + (dh === 0 ? ds : 0))));
      if (!corEvitada(novo, ev)) { trocadas.push({ de: s.hex, para: novo, por: hit.n }); return { ...s, hex: novo }; }
    }
    return s;
  });
  return { palette, trocadas };
}

/* ───────── 5. Fontes vetadas para logotipo ───────── */

/** fontes que viraram a cara do "feito por IA" ou de template: não servem para logotipo de quem pediu para sair do óbvio */
export const LOGO_VETADAS = ["Bricolage Grotesque", "Inter", "Poppins", "Montserrat", "Roboto", "Open Sans", "Lato", "Space Grotesk", "Playfair Display", "Raleway", "Nunito", "Arial", "Helvetica"];
export const logoVetada = (f?: string) => !!f && LOGO_VETADAS.some((v) => norm(v) === norm(f));

/* ───────── 6. Expressão verbal mínima a partir do tom ───────── */

/** "somos X, mas não Y": Y é o exagero do traço, não o oposto */
const EXAGERO: Record<string, [string, string][]> = {
  inocente: [["simples", "simplórios"], ["otimistas", "ingênuos"]],
  sabio: [["didáticos", "professorais"], ["criteriosos", "frios"]],
  explorador: [["livres", "sem compromisso"], ["curiosos", "dispersos"]],
  rebelde: [["diretos", "agressivos"], ["ousados", "do contra"]],
  mago: [["visionários", "vendedores de milagre"], ["encantadores", "misteriosos demais"]],
  heroi: [["determinados", "arrogantes"], ["exigentes", "duros"]],
  amante: [["sensíveis", "melosos"], ["elegantes", "inacessíveis"]],
  bobo: [["bem-humorados", "palhaços"], ["leves", "rasos"]],
  cara_comum: [["próximos", "comuns"], ["simples", "sem capricho"]],
  cuidador: [["acolhedores", "maternais demais"], ["atentos", "invasivos"]],
  governante: [["firmes", "autoritários"], ["exigentes", "distantes"]],
  criador: [["autorais", "herméticos"], ["caprichosos", "perfeccionistas que não entregam"]],
};
/** trocas de mercado: o texto genérico e o caminho honesto (com marcador quando falta dado) */
const TROCAS_BASE = (formal: boolean) => [
  { em_vez: "Promoção imperdível!", dizemos: formal ? "Condição válida até {{data}}." : "Tá valendo até {{data}}." },
  { em_vez: "Somos referência no mercado", dizemos: "{{número real}} clientes desde {{ano}}." },
  { em_vez: "Qualidade e excelência", dizemos: "O detalhe concreto que prova a qualidade (material, prazo, processo)." },
  { em_vez: "Transforme a sua vida", dizemos: "O que muda, em quanto tempo e para quem." },
  { em_vez: "Clique no link da bio", dizemos: formal ? "Salve para consultar quando precisar." : "Salva aqui e manda para quem precisa." },
];

export type VerbalAuto = { somos: { somos: string; nao: string }[]; trocas: { em_vez: string; dizemos: string }[]; situacoes: { quando: string; tom: string; exemplo: string }[]; canais: { canal: string; como: string; exemplo: string }[] };

/** o que falta da expressão verbal, montado a partir do tom, dos arquétipos e das palavras (sugestão para revisar) */
export function verbalAuto(d: any = {}): VerbalAuto {
  const b = d.brief || {}; const v = d.verbal || {};
  const nome = b.nome || "a marca";
  const mix = archetypeMix(d.strategy);
  const tom = v.tom || {};
  const formal = (tom.formal ?? 50) < 45, objetivo = (tom.energia ?? 50) > 55, serio = (tom.serio ?? 50) < 45;
  const pal = arr(b.palavras).slice(0, 3).map((p) => p.toLowerCase());
  const somos = mix.flatMap((m) => EXAGERO[m.a.k] || []).slice(0, 4).map(([s, n]) => ({ somos: s, nao: n }));
  if (pal[0] && somos.length < 5) somos.push({ somos: pal[0], nao: `${pal[0]} só no discurso` });
  const jeito = [formal ? "formal sem ser frio" : "próximo sem gíria forçada", objetivo ? "vai direto ao ponto" : "explica o porquê", serio ? "sem piada" : "com leveza na medida"].join(", ");
  const situacoes = [
    { quando: "Lançamento", tom: `Firme e concreto, ${jeito}.`, exemplo: `${nome} lança {{o quê}}: {{o que muda para o cliente}}, a partir de {{data}}.` },
    { quando: "Atendimento", tom: formal ? "Cordial, frases completas, chama pelo nome." : "Perto, pelo nome, sem pressa.", exemplo: "{{Nome}}, já vi o seu caso. Te respondo até {{hora}} com o próximo passo." },
    { quando: "Oferta", tom: "Condição clara, prazo real, sem escassez falsa.", exemplo: "{{Condição}} até {{data}}. Depois volta ao valor normal." },
    { quando: "Erro ou atraso", tom: "Assume, explica e diz o que já fez. Sem desculpa genérica.", exemplo: "Erramos em {{o quê}}. Já corrigimos assim: {{como}}. Se ainda afetar você, fala direto comigo." },
  ];
  const onde = arr(b.aplicacoes);
  const canais = [
    { canal: "Instagram", como: objetivo ? "Uma ideia por post, gancho que responde uma pergunta, fecho com pedido de salvar ou enviar." : "Bastidor e porquê das decisões, com o rosto de quem faz.", exemplo: "{{pergunta do cliente}}? A resposta curta: {{resposta}}." },
    { canal: "WhatsApp", como: formal ? "Mensagem curta, cordial, sempre com o próximo passo e o prazo." : "Mensagem curta, pelo nome, com o próximo passo.", exemplo: "{{Nome}}, segue o que combinamos: {{resumo}}. Próximo passo: {{passo}}." },
    ...(onde.some((o) => /site/i.test(o)) ? [{ canal: "Site", como: "Frases completas, prova antes de promessa, um pedido de ação por página.", exemplo: `${nome}: {{o que faz}} para {{quem}}.` }] : []),
    { canal: "E-mail e proposta", como: "Assunto que diz o conteúdo, número com data e fonte, fecho com a decisão que se espera.", exemplo: "Assunto: {{tema}} · {{data}}" },
  ];
  return { somos, trocas: TROCAS_BASE(formal), situacoes, canais };
}

/** a expressão verbal com o que falta preenchido (o que a pessoa escreveu nunca é trocado) */
export function verbalCompleto(d: any = {}) {
  const v = d.verbal || {}; const a = verbalAuto(d);
  const auto: string[] = [];
  const pega = <K extends keyof VerbalAuto>(k: K) => { if ((v[k] || []).length) return v[k]; auto.push(k); return a[k]; };
  return { verbal: { ...v, somos: pega("somos"), trocas: pega("trocas"), situacoes: pega("situacoes"), canais: pega("canais") }, auto };
}

/* ───────── 8. Código do nicho: decisão real, com risco ───────── */
export const CODIGO = {
  seguir: { l: "Seguir o código do nicho", curto: "Seguir o código do nicho para ser reconhecida de cara.", ganho: "O cliente entende o que você é em 1 segundo.", risco: "Virar mais uma: compete por preço e por volume de mídia." },
  quebrar: { l: "Quebrar o código (Zag)", curto: "Quebrar o código do nicho para ser lembrada.", ganho: "Fica na memória e ocupa um espaço só dela.", risco: "Estranhamento no começo: exige constância e uma explicação clara do porquê." },
} as const;
