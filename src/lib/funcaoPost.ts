/**
 * Função do post e teste de gancho (ideia da Atena 563f17ec, 30/11/2026).
 * Cada post nasce com UMA função; a ideia forte de Reels pode ir para o teste de gancho:
 * a mesma ideia em 5 ganchos, com o resto do roteiro e a chamada iguais, publicados como Trial Reels.
 * Genérico para todo perfil do HUB; a medição sai de ler_desempenho (envios e salvamentos por alcance
 * dos posts com função contra a média do perfil).
 */
export type FuncaoK = "alcancar" | "provar" | "conectar" | "salvar" | "proximo_passo";

/** campos de cada post em ler_desempenho que medem uma função */
export type MetricaPost = "compart_por_alcance_pct" | "salvos_por_alcance_pct" | "comentarios_por_alcance_pct" | "views_por_alcance_pct" | "tempo_medio_assistido_s";
export const METRICA_NOME: Record<MetricaPost, string> = {
  compart_por_alcance_pct: "envios por alcance", salvos_por_alcance_pct: "salvamentos por alcance", comentarios_por_alcance_pct: "comentários por alcance",
  views_por_alcance_pct: "views por alcance", tempo_medio_assistido_s: "tempo médio assistido",
};

/**
 * Cada função se lê pela própria métrica (método de conteúdo da VINCIT, nota da Atena 52d87315, 01/12/2026).
 * principal/apoio = campo do post; null quando a métrica não existe por post (cliques no link e direct vêm da conta).
 */
export const FUNCOES: { k: FuncaoK; l: string; dica: string; metrica: string; principal: MetricaPost | null; apoio: MetricaPost | null }[] = [
  { k: "alcancar", l: "Alcançar", dica: "Levar a marca a quem ainda não segue. Reels de gancho forte, assunto que se manda para alguém.", metrica: "envios por alcance, apoio views por alcance", principal: "compart_por_alcance_pct", apoio: "views_por_alcance_pct" },
  { k: "provar", l: "Provar", dica: "Mostrar que funciona: resultado real, cliente real, antes e depois autorizado, bastidor do método.", metrica: "tempo assistido, apoio salvamentos por alcance", principal: "tempo_medio_assistido_s", apoio: "salvos_por_alcance_pct" },
  { k: "conectar", l: "Conectar", dica: "Aproximar quem já segue: história, bastidor, gente da marca.", metrica: "comentários (e respostas aos stories), apoio envios por alcance", principal: "comentarios_por_alcance_pct", apoio: "compart_por_alcance_pct" },
  { k: "salvar", l: "Ser salvo", dica: "Conteúdo de consulta: guia, tabela, passo a passo, jeitos de usar.", metrica: "salvamentos por alcance, apoio envios por alcance", principal: "salvos_por_alcance_pct", apoio: "compart_por_alcance_pct" },
  { k: "proximo_passo", l: "Próximo passo", dica: "Levar à ação: comprar, chamar no WhatsApp, visitar a loja, clicar no link.", metrica: "cliques no link e direct (da conta), apoio conversas no WhatsApp", principal: null, apoio: "compart_por_alcance_pct" },
];
export const FUNCAO_KEYS = FUNCOES.map((f) => f.k);
export const funcaoLabel = (k?: string | null) => FUNCOES.find((f) => f.k === k)?.l || null;
/** aceita a chave ou o nome ("Ser salvo", "próximo passo") e devolve a chave */
export function funcaoKey(v?: string | null): FuncaoK | null {
  if (!v) return null;
  const n = String(v).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, "_");
  const hit = FUNCOES.find((f) => f.k === n || f.l.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, "_") === n);
  if (hit) return hit.k;
  if (/^salv/.test(n)) return "salvar";
  if (/^alcan/.test(n)) return "alcancar";
  if (/proximo|acao|venda/.test(n)) return "proximo_passo";
  return null;
}

export type GanchoK = "curiosidade" | "autoridade" | "erro" | "historia" | "contraste" | "promessa_fim";
export const GANCHOS: { k: GanchoK; l: string; dica: string }[] = [
  { k: "curiosidade", l: "Curiosidade", dica: "Abre uma pergunta que só o vídeo responde." },
  { k: "autoridade", l: "Autoridade", dica: "Começa pelo número, pela experiência ou pelo resultado real." },
  { k: "erro", l: "Erro", dica: "Aponta o erro comum que o público comete." },
  { k: "historia", l: "História", dica: "Começa no meio de uma cena real, sem \"hoje vou falar sobre\"." },
  { k: "contraste", l: "Contraste", dica: "Põe duas coisas lado a lado: antes e depois, isso ou aquilo." },
];
/**
 * 6º tipo, opcional (ideia da Atena 760c3929, nota 61f1540e, 06/12/2026): promete na abertura algo que só aparece no fim.
 * Só entra quando o roteiro tem uma entrega concreta no final (número, exemplo, antes e depois); senão vira isca.
 */
export const GANCHO_PROMESSA = { k: "promessa_fim" as GanchoK, l: "Promessa no fim", dica: "Promete na abertura algo que só aparece no final. Só use se o fim entrega um número, exemplo ou antes e depois real." };
export const TODOS_GANCHOS = [...GANCHOS, GANCHO_PROMESSA];
export const GANCHOS_MAX = TODOS_GANCHOS.length;
export const ganchoLabel = (k?: string | null) => TODOS_GANCHOS.find((g) => g.k === k)?.l || k || "";

export type GanchoTeste = { tipo: GanchoK | string; texto: string; post_url?: string | null };

/** limpa a lista vinda do conector ou da tela: até 6 (5 + promessa no fim), tipo conhecido, texto obrigatório */
export function limparGanchos(xs: any): GanchoTeste[] {
  if (!Array.isArray(xs)) return [];
  return xs.slice(0, GANCHOS_MAX).map((g: any) => {
    const tipo = String(g?.tipo || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, "_");
    const k = TODOS_GANCHOS.find((x) => x.k === tipo || tipo.startsWith(x.k.slice(0, 4)))?.k || tipo.slice(0, 30);
    const url = String(g?.post_url || "").trim();
    return { tipo: k, texto: String(g?.texto || "").slice(0, 300).trim(), ...(url ? { post_url: url.slice(0, 300) } : {}) };
  }).filter((g) => g.texto);
}

/** regra do conector (vai nas instruções do servidor MCP) */
export const FUNCAO_TEXTO =
  "Função do post: todo post do plano nasce com UMA função só (campo funcao): alcancar (gente nova, Reels que se manda para alguém), provar (resultado e cliente reais), conectar (história e bastidor para quem já segue), salvar (consulta: guia, tabela, passo a passo) ou proximo_passo (comprar, chamar, clicar). Não peça que um post faça tudo. O mix da semana cobre as 5 funções, e o modelo do perfil decide o peso (varejo puxa alcancar e proximo_passo). Teste de gancho: na ideia mais forte de Reels da semana, ofereça ganchos_teste com 5 ganchos da mesma ideia (curiosidade, autoridade, erro, história, contraste), mantendo o resto do roteiro e a chamada iguais, para publicar como Trial Reels (só para quem não segue). Só quando o roteiro tiver uma entrega concreta no final (número, exemplo, antes e depois real), acrescente um 6º gancho opcional, promessa_fim: a abertura promete o que só aparece no fim; sem entrega real, não use. Ganha o de mais envios por alcance (no promessa_fim, olhe também o tempo médio assistido); o vencedor vira o gancho do post e o padrão entra como aprendizado em hipótese. Cada função se lê pela própria métrica: alcancar por envios por alcance, provar por tempo assistido, conectar por comentários, salvar por salvamentos por alcance e proximo_passo por cliques no link e direct da conta. ler_desempenho traz por_funcao (cada função na sua métrica contra a média do perfil), teste_de_gancho (cada gancho com o post do Trial Reel ligado) e cards_sem_post (cards com data passada sem o post ligado: ligue com ligar_post antes de analisar).";
