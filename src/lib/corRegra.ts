/* Proporção de uso das cores da marca.
   Regra 60-30-10 (técnica clássica de design de interiores e de marca): 60% a cor primária domina,
   30% o apoio (o claro e o escuro, mais a cor de apoio se houver) e 10% o destaque, só em ação e ênfase.
   Genérica: vale para qualquer marca do Design; a marca liga a regra em data.cor_regra = "60-30-10".
   Sem React: roda nos slides, nas peças, nas rotas de API e no conector. */

export const REGRA_603010 = "60-30-10";

type Sw = { hex: string; role: string; name?: string };
export type Fatia = { hex: string; nome: string; role: string; pct: number; grupo: "60" | "30" | "10" | ""; uso: string };

const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const lum = (hex: string) => {
  const h = (hex || "#000").replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16) || 0;
  const f = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};
/** cor escura o bastante para texto claro por cima (mesmo critério do readableOn) */
export const corEscura = (hex: string) => (1.05 / (lum(hex) + 0.05)) >= ((lum(hex) + 0.05) / (0.00561 + 0.05));

export const usa603010 = (d: any) => d?.cor_regra === REGRA_603010;

/** quanto cada cor ocupa no 60-30-10: o claro e o escuro dividem os 30 (a cor de apoio, se houver, entra com 5) */
function fatias603010(pal: Sw[]): Fatia[] {
  const by = (r: string) => pal.find((p) => p.role === r);
  const P = by("Primária"), A = by("Apoio"), D = by("Destaque"), E = by("Escuro"), L = by("Claro");
  const trinta = [L, E, A].filter(Boolean) as Sw[];
  const parte = trinta.length === 3 ? [15, 10, 5] : trinta.length === 2 ? [18, 12] : [30];
  const f = (s: Sw, pct: number, grupo: Fatia["grupo"], uso: string): Fatia => ({ hex: s.hex, nome: s.name || s.role, role: s.role, pct, grupo, uso });
  return [
    ...(P ? [f(P, 60, "60", "Domina: fundos, grandes áreas e a cara da marca")] : []),
    ...trinta.map((s, i) => f(s, parte[i], "30", s.role === "Claro" ? "Apoio claro: respiro, papel e texto sobre a primária" : s.role === "Escuro" ? "Apoio escuro: texto, contraste e profundidade" : "Apoio: blocos secundários e variação")),
    ...(D ? [f(D, 10, "10", "Destaque: só ação e ênfase (botão, preço, palavra-chave)")] : []),
  ];
}

/** "Osso 45%, Grafite 35%, Marinho 15%" → fatias, casando o nome com a paleta */
function fatiasDoTexto(pal: Sw[], txt: string): Fatia[] {
  const out: Fatia[] = [];
  for (const m of (txt || "").matchAll(/([^,;%\d()]+?)\s*(\d{1,3})\s*%/g)) {
    const nome = norm(m[1]).replace(/^(e|y)\s+/, "").trim();
    const s = pal.find((p) => nome && (norm(p.name || "").startsWith(nome.split(" ")[0]) || norm(p.role) === nome));
    if (s && !out.some((o) => o.hex === s.hex)) out.push({ hex: s.hex, nome: s.name || s.role, role: s.role, pct: +m[2], grupo: "", uso: "" });
  }
  return out.length >= 2 ? out : [];
}

/** proporção de uso das cores da marca, na ordem em que aparece (a regra 60-30-10, o texto da plataforma ou o padrão) */
export function proporcaoCores(d: any): Fatia[] {
  const pal: Sw[] = d?.palette || [];
  if (!pal.length) return [];
  if (usa603010(d)) return fatias603010(pal);
  const doTexto = fatiasDoTexto(pal, d?.brief?.proporcao || "");
  if (doTexto.length) return doTexto;
  const by = (r: string) => pal.find((p) => p.role === r);
  const pad: [string, number, string][] = [["Claro", 55, "Fundos claros"], ["Escuro", 20, "Texto e contraste"], ["Primária", 15, "Cor da marca"], ["Apoio", 7, "Apoio"], ["Destaque", 3, "Destaque"]];
  return pad.flatMap(([r, pct, uso]) => { const s = by(r); return s ? [{ hex: s.hex, nome: s.name || r, role: r, pct, grupo: "" as const, uso }] : []; });
}

/** texto da proporção para a plataforma e para os prompts (ex.: "Marinho 60%, Osso 15%, Basalto 10%, Grafite 5%, Brasa 10% (só destaque)") */
export function proporcaoTexto603010(d: any) {
  return fatias603010(d?.palette || []).map((f) => `${f.nome} ${f.pct}%${f.grupo === "10" ? " (só destaque)" : ""}`).join(", ") + ". Regra 60-30-10.";
}

/** papéis de desenho (fundo escuro, papel claro, cor de ênfase) para slides, mockups e peças.
    Sem a regra: fundo neutro manda e a primária é a cor de ênfase (como sempre foi).
    Com 60-30-10: a primária vira o fundo que domina (no lugar do escuro, se for escura; do claro, se for clara)
    e a ênfase passa a ser a cor de destaque. */
export function papeisCor(d: any, C: Record<string, string>) {
  if (!usa603010(d)) return { ink: C["Escuro"], paper: C["Claro"], acc: C["Primária"] };
  const P = C["Primária"];
  return corEscura(P) ? { ink: P, paper: C["Claro"], acc: C["Destaque"] } : { ink: C["Escuro"], paper: P, acc: C["Destaque"] };
}
