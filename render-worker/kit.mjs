/* Marca e sons vindos do kit de estilo (av_style_kits) e da marca do Design (design_projects kind=marca). Funções puras: quem busca no banco é executar-job.mjs. */
import path from "node:path";

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Cores do kit para o render. A sombra é o texto escurecido pela metade. */
export function marcaDoKit(kit, logoSvg) {
  const c = kit?.data?.cores || {};
  if (!c.fundo || !c.texto || !c.destaque) throw new Error("o kit não tem cores (fundo, texto e destaque)");
  return {
    cores: { fundo: c.fundo, tinta: c.texto, cor: c.destaque, sombra: hex(c.texto).map((v) => Math.round(v * 0.5)).join(",") },
    logo_svg: logoSvg || null,
  };
}

/** SVG da logo: data.logotype.svg do projeto de marca ligado ao perfil do card (design_projects.data.perfil_id = content_ideas.account_id) */
export function logoDaMarca(projetoMarca) {
  return projetoMarca?.data?.logotype?.svg || null;
}

/**
 * Efeitos da paleta sonora do kit nos momentos do vídeo. usos: [{acao, at}] com at = gancho | cartao | fim | fimCostura | segundos.
 * Ação que o kit não tem é ignorada (outra marca, outra paleta). Volume = ganho da paleta x 0,75.
 */
export function sonsDoKit(kit, usos, raizPublic) {
  const acoes = kit?.data?.regras?.paleta_som?.acoes || {};
  const sons = [], ignorados = [];
  for (const u of usos) {
    const a = acoes[u.acao];
    if (!a?.url) { ignorados.push(u.acao); continue; }
    sons.push({ arquivo: path.join(raizPublic, a.url), at: u.at, vol: +((a.ganho ?? 0.5) * 0.75).toFixed(2) });
  }
  return { sons, ignorados };
}
