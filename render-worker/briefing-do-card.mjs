/**
 * Briefing do render a partir do card do HUB (content_ideas): frases do roteiro, textos na tela e números permitidos.
 * O que é desenho da peça (cartão de lista, cartão final, destaques, apelidos de grafia) vem de tech_brief.render do card;
 * sem isso o job sai só com corte, legenda, gancho e títulos, e o relatório avisa o que faltou.
 */

/** Linhas da tabela "Roteiro" do corpo do card: [{tempo, etapa, fala, texto}] */
export function linhasDoRoteiro(body) {
  const sec = (body || "").split(/\*\*Roteiro:\*\*/i)[1]?.split(/\n\*\*[A-Za-zÀ-ú ]+:\*\*/)[0] || "";
  const linhas = sec.split("\n").filter((l) => l.trim().startsWith("|"));
  const out = [];
  for (const l of linhas) {
    const c = l.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim());
    if (c.length < 6 || /^-+$/.test(c[0].replace(/\s/g, "")) || /^tempo$/i.test(c[0])) continue;
    out.push({ tempo: c[0], etapa: c[1], fala: c[2], texto: c[5] });
  }
  return out;
}

const semPlaceholder = (s) => !/\{\{.*?\}\}/.test(s);

/** Frases faladas (uma por frase de cada célula Fala). Frase com {{lacuna}} fica de fora e vira aviso. */
export function frasesDoCard(linhas) {
  const frases = [], lacunas = [];
  for (const l of linhas) {
    for (const f of l.fala.split(/(?<=[.?!])\s+/).map((x) => x.trim()).filter(Boolean)) {
      (semPlaceholder(f) ? frases : lacunas).push(f);
    }
  }
  return { frases, lacunas };
}

/** Números e datas que o card autoriza (fala, texto na tela e legenda; a coluna de tempo não conta): a fala com outro número é avisada. */
export function numerosDoCard(body) {
  const legenda = (body || "").split(/\*\*Legenda:\*\*/i)[1] || "";
  const texto = [...linhasDoRoteiro(body).flatMap((l) => [l.fala, l.texto]), legenda].join("\n");
  const set = new Set();
  for (const m of texto.matchAll(/\d+(?:[.,]\d+)?/g)) set.add(parseInt(m[0].replace(/[.,]\d+$/, "").replace(/\D/g, ""), 10));
  return set;
}

export function briefingDoCard(card, extra = {}) {
  const linhas = linhasDoRoteiro(card.body);
  const { frases, lacunas } = frasesDoCard(linhas);
  const r = card.tech_brief?.render || {};
  const falta = [];
  if (!r.fim) falta.push("tech_brief.render.fim (cartão final)");
  if (!r.cartao) falta.push("tech_brief.render.cartao (cartão de lista, opcional)");
  return {
    briefing: { frases, fatos: r.fatos || [], apelidos: r.apelidos || {}, grafia: r.grafia || {}, fusoes: r.fusoes || [], destaques: r.destaques || [], gancho: r.gancho, titulos: r.titulos || [], cartao: r.cartao, fim: r.fim, sonsUso: r.sons || [], ...extra },
    numerosPermitidos: [...numerosDoCard(card.body)],
    avisos: [...lacunas.map((l) => ({ nivel: "lacuna", msg: `o roteiro tem lacuna a preencher e a frase ficou fora: "${l.slice(0, 70)}"` })), ...falta.map((f) => ({ nivel: "falta", msg: `o card não tem ${f}` }))],
  };
}
