/**
 * Estilos de som da marca: guiam os efeitos sonoros do Motion e da edição.
 * Os sons são do Earshot (github.com/Leonxlnx/earshot, MIT), gerados em código, sem API paga,
 * por scripts/gerar-sons.py; ficam em public/sons/<estilo>/<papel>.mp3 (+ previa.mp3).
 * Papéis: abertura, entrada, itens, destaque, transicao, marca.
 */
export type EstiloSom = "delicado" | "tatil" | "minimal" | "cinematico" | "agressivo";
export const ESTILO_SOM_IDS: EstiloSom[] = ["delicado", "tatil", "minimal", "cinematico", "agressivo"];

export const ESTILOS_SOM: Record<EstiloSom, { nome: string; quando: string; sons: Record<string, string> }> = {
  delicado: {
    nome: "Delicado",
    quando: "moda, beleza, marca afetiva: brilho, vidro e sininho, volume baixo",
    sons: { abertura: "shine/sweep", entrada: "whoosh/soft", itens: "tick/glass", destaque: "sparkle/burst", transicao: "whoosh/soft", marca: "coin/bright" },
  },
  tatil: {
    nome: "Tátil",
    quando: "moda e produto físico: sons reais de zíper, tecido, papel, tesoura e salto",
    sons: { abertura: "zipper/jacket", entrada: "cloth/rustle", itens: "paper/card", destaque: "scissors/snip", transicao: "swipe/hand", marca: "step/heels" },
  },
  minimal: {
    nome: "Minimal",
    quando: "educativo, serviço, tecnologia: cliques curtos e discretos que não disputam com a voz",
    sons: { abertura: "hover/tone", entrada: "click/trackpad", itens: "hover/tone", destaque: "success/click", transicao: "send/swoosh", marca: "next/step" },
  },
  cinematico: {
    nome: "Cinemático",
    quando: "lançamento, campanha, editorial: subida que chega no título, impacto grave e braam na marca",
    sons: { abertura: "rise/reverse", entrada: "boom/deep", itens: "tick/metal", destaque: "boom/short", transicao: "reverse_swell/cymbal", marca: "braam/hit" },
  },
  agressivo: {
    nome: "Agressivo",
    quando: "promoção, oferta, ritmo de viral: glitch, pancada seca e grave caindo",
    sons: { abertura: "glitch/burst", entrada: "hit/drop", itens: "glitch/short", destaque: "hit/crit", transicao: "whoosh/heavy", marca: "hit/crit + sub_drop/pro" },
  },
};

/**
 * Paleta sonora da marca (29/11): sons próprios de cada ação, escolhidos a partir do manual da marca
 * (arquétipo, tom de voz, universo do cliente). Fica no Kit de estilo em regras.paleta_som e completa o estilo:
 * a peça de Motion marca cada momento com o som da ação ("som:destaque@botao"); o que não tem ação usa o estilo.
 */
export type SomDaPaleta = { desc: string; url: string; pico?: number; ganho?: number };
export type PaletaSom = { nome?: string; porque?: string; acoes: Record<string, SomDaPaleta> };
export const ehPaletaSom = (v: unknown): v is PaletaSom => !!v && typeof v === "object" && !!(v as any).acoes && typeof (v as any).acoes === "object" && Object.keys((v as any).acoes).length > 0;

/** Texto para o pedido ao Claude: as ações da paleta, para ele escolher o som de cada momento da peça. */
export function guiaPaleta(p?: unknown): string {
  if (!ehPaletaSom(p)) return "";
  const acoes = Object.entries(p.acoes).map(([id, a]) => `@${id} (${a.desc})`).join("; ");
  return `Paleta sonora da marca${p.nome ? ` "${p.nome}"` : ""}${p.porque ? ` (${p.porque})` : ""}. Em cada rótulo de som, escolha a ação que combina com o que se vê naquele instante e escreva-a depois de @, por exemplo tl.addLabel("som:destaque@botao", 2.4). Ações: ${acoes}. Não repita a mesma ação em sequência se houver outra que descreva melhor o movimento.`;
}

export const ehEstiloSom = (v: unknown): v is EstiloSom => typeof v === "string" && (ESTILO_SOM_IDS as string[]).includes(v);
export const previaSom = (e: EstiloSom) => `/sons/${e}/previa.mp3`;

/** Texto para o pedido ao Claude: o estilo do kit e os sons de cada momento. */
export function guiaSom(estilo?: string): string {
  if (!ehEstiloSom(estilo)) return "";
  const e = ESTILOS_SOM[estilo];
  const sons = Object.entries(e.sons).map(([papel, id]) => `${papel}: ${id}`).join("; ");
  return `Estilo de som da marca: ${e.nome} (${e.quando}). O Motion do HUB já exporta com esses sons (spec.som = "${estilo}"). Para editar fora do HUB, os mesmos sons do Earshot por momento: ${sons}. Pico do som em cima do movimento, um som por ação visível, mix final no LUFS do kit.`;
}
