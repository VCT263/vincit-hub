/**
 * Pré-edição (30/11, ideia da Atena cb8a7644): vídeo editado pelo Claude só sai no padrão da marca quando,
 * antes de editar, existem o kit da marca (área segura, animações, legenda, som) e o processo
 * roteiro → referência → storyboard → plano em blocos de até 10 s.
 * Serve ao Editor do HUB (trava o "Pedir plano ao Claude") e ao conector (listar e enviar o plano).
 * Genérico: vale para qualquer cliente; nada aqui é da ISYS.
 */

/** área segura padrão do Instagram no 9:16 (1080x1920): topo 250 px, base 420 px, lados 60 px */
export const AREA_SEGURA_PADRAO = { topo: 250, base: 420, lados: 60 };
/** tamanho máximo de um bloco do plano (segundos) */
export const BLOCO_MAX_S = 10;

export type ItemPreEdicao = { id: string; grupo: "kit" | "processo"; nome: string; ok: boolean; falta: string; onde: string };
export type PreEdicao = { ok: boolean; itens: ItemPreEdicao[]; faltam: string[] };

type Entrada = {
  /** dados do kit como estão salvos (sem completar com o padrão do Editor) */
  kit?: any | null;
  kitId?: string | null;
  /** conteúdo do Quadro: roteiro (body) e direção técnica (tech_brief, onde fica a referência do vídeo) */
  conteudo?: { id?: string; body?: string | null; tech_brief?: any } | null;
  /** decupagem (av_shots) do conteúdo: é o storyboard, cena a cena */
  decupagem?: { description?: string | null }[] | null;
};

const temTexto = (v: any, min = 1) => typeof v === "string" && v.trim().length >= min;

/** marcas de texto por preencher no roteiro ({{nome do prêmio}}, [[data]]): roteiro com lacuna não está pronto para gravar */
export function lacunasDe(texto: any): string[] {
  const achadas = String(texto || "").match(/\{\{[^{}]{1,60}\}\}|\[\[[^[\]]{1,60}\]\]/g) || [];
  return [...new Set(achadas)].slice(0, 12);
}

/** referência do vídeo: link ou descrição em tech_brief.referencia, ou referências fixas do kit */
export function referenciaDe(e: Entrada): string | null {
  const r = e.conteudo?.tech_brief?.referencia;
  if (temTexto(r, 4)) return String(r).trim();
  const k = Array.isArray(e.kit?.referencias) ? e.kit.referencias.filter((x: any) => temTexto(x, 4)) : [];
  return k.length ? `Do kit: ${k.join(" · ")}` : null;
}

export function preEdicao(e: Entrada): PreEdicao {
  const k = e.kit || {};
  const kitLink = e.kitId ? `/audiovisual/kit?kit=${e.kitId}` : "/audiovisual/kit";
  const card = e.conteudo?.id ? `/creator/producao?c=${e.conteudo.id}` : "/creator/producao";
  const a = k.area_segura || {};
  const animacoes = [...(k.lettering?.tipos || []), ...(Array.isArray(k.motion) ? k.motion : k.motion?.tipos || [])];
  const r = k.regras || {};
  const temPaleta = r.paleta_som?.acoes && Object.keys(r.paleta_som.acoes).length > 0;
  const cenas = (e.decupagem || []).filter((s) => temTexto(s?.description, 3));
  const lacunas = lacunasDe(e.conteudo?.body);
  const itens: ItemPreEdicao[] = [
    { id: "kit", grupo: "kit", nome: "Kit da marca escolhido", ok: !!e.kitId && !!e.kit, falta: "Escolha o kit de estilo da marca do vídeo.", onde: "/audiovisual/kit" },
    { id: "area_segura", grupo: "kit", nome: "Área segura", ok: Number(a.topo) > 0 && Number(a.base) > 0, falta: "Defina a área segura no kit (Identidade › Área segura): onde texto e legenda não podem entrar.", onde: kitLink },
    { id: "animacoes", grupo: "kit", nome: "Animações aprovadas", ok: animacoes.length > 0, falta: "Marque no kit os letterings e motions que a marca usa.", onde: kitLink },
    { id: "legenda", grupo: "kit", nome: "Padrão de legenda", ok: temTexto(k.legenda?.estilo) && Number(k.legenda?.palavras_por_tela) > 0, falta: "Escolha o estilo de legenda e quantas palavras por tela.", onde: kitLink },
    { id: "som", grupo: "kit", nome: "Som da marca", ok: !!temPaleta || temTexto(r.som_estilo), falta: "Defina o estilo de som ou a paleta de sons da marca no kit.", onde: kitLink },
    { id: "roteiro", grupo: "processo", nome: "Roteiro", ok: temTexto(e.conteudo?.body, 80) && !lacunas.length, falta: !e.conteudo ? "Escolha o conteúdo do Quadro com o roteiro." : lacunas.length ? `O roteiro tem lacunas por preencher: ${lacunas.join(", ")}.` : "O card não tem roteiro escrito.", onde: card },
    { id: "referencia", grupo: "processo", nome: "Referência", ok: !!referenciaDe(e), falta: "Cole o link de um vídeo de referência (ou descreva) para este vídeo.", onde: card },
    { id: "storyboard", grupo: "processo", nome: "Storyboard", ok: cenas.length >= 2, falta: "Monte a decupagem (cena a cena) na folha do roteiro.", onde: card },
  ];
  const faltam = itens.filter((i) => !i.ok).map((i) => `${i.nome}: ${i.falta}`);
  return { ok: !faltam.length, itens, faltam };
}

/** confere se o brief do plano veio em blocos de até 10 s que cobrem o vídeo. Devolve o erro ou null. */
export function conferirBlocos(cenas: { inicio: number; fim: number }[] | undefined, duracao?: number | null): string | null {
  if (!cenas?.length) return `O plano precisa do brief com as cenas (storyboard) em blocos de até ${BLOCO_MAX_S} s. Escreva o brief antes do plano.`;
  const longas = cenas.filter((c) => +c.fim - +c.inicio > BLOCO_MAX_S + 0.5);
  if (longas.length) return `Blocos acima de ${BLOCO_MAX_S} s: ${longas.map((c) => `${(+c.inicio).toFixed(1)}–${(+c.fim).toFixed(1)} s`).join(", ")}. Divida em blocos de até ${BLOCO_MAX_S} s.`;
  const fim = Math.max(...cenas.map((c) => +c.fim));
  if (duracao && duracao > 0 && fim < duracao - BLOCO_MAX_S) return `As cenas param em ${fim.toFixed(1)} s, mas o vídeo tem ${(+duracao).toFixed(1)} s. Cubra o vídeo inteiro em blocos.`;
  return null;
}
