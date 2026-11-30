/**
 * Função do post e teste de gancho (ideia da Atena 563f17ec, 30/11/2026).
 * Cada post nasce com UMA função; a ideia forte de Reels pode ir para o teste de gancho:
 * a mesma ideia em 5 ganchos, com o resto do roteiro e a chamada iguais, publicados como Trial Reels.
 * Genérico para todo perfil do HUB; a medição sai de ler_desempenho (envios e salvamentos por alcance
 * dos posts com função contra a média do perfil).
 */
export type FuncaoK = "alcancar" | "provar" | "conectar" | "salvar" | "proximo_passo";

export const FUNCOES: { k: FuncaoK; l: string; dica: string; metrica: string }[] = [
  { k: "alcancar", l: "Alcançar", dica: "Levar a marca a quem ainda não segue. Reels de gancho forte, assunto que se manda para alguém.", metrica: "envios por alcance" },
  { k: "provar", l: "Provar", dica: "Mostrar que funciona: resultado real, cliente real, antes e depois autorizado, bastidor do método.", metrica: "envios e salvamentos por alcance" },
  { k: "conectar", l: "Conectar", dica: "Aproximar quem já segue: história, bastidor, gente da marca.", metrica: "curtidas e comentários por alcance" },
  { k: "salvar", l: "Ser salvo", dica: "Conteúdo de consulta: guia, tabela, passo a passo, jeitos de usar.", metrica: "salvamentos por alcance" },
  { k: "proximo_passo", l: "Próximo passo", dica: "Levar à ação: comprar, chamar no WhatsApp, visitar a loja, clicar no link.", metrica: "cliques no link e mensagens" },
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

export type GanchoK = "curiosidade" | "autoridade" | "erro" | "historia" | "contraste";
export const GANCHOS: { k: GanchoK; l: string; dica: string }[] = [
  { k: "curiosidade", l: "Curiosidade", dica: "Abre uma pergunta que só o vídeo responde." },
  { k: "autoridade", l: "Autoridade", dica: "Começa pelo número, pela experiência ou pelo resultado real." },
  { k: "erro", l: "Erro", dica: "Aponta o erro comum que o público comete." },
  { k: "historia", l: "História", dica: "Começa no meio de uma cena real, sem \"hoje vou falar sobre\"." },
  { k: "contraste", l: "Contraste", dica: "Põe duas coisas lado a lado: antes e depois, isso ou aquilo." },
];
export const ganchoLabel = (k?: string | null) => GANCHOS.find((g) => g.k === k)?.l || k || "";

export type GanchoTeste = { tipo: GanchoK | string; texto: string; post_url?: string | null };

/** limpa a lista vinda do conector ou da tela: até 5, tipo conhecido, texto obrigatório */
export function limparGanchos(xs: any): GanchoTeste[] {
  if (!Array.isArray(xs)) return [];
  return xs.slice(0, 5).map((g: any) => {
    const tipo = String(g?.tipo || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    const k = GANCHOS.find((x) => x.k === tipo || tipo.startsWith(x.k.slice(0, 4)))?.k || tipo.slice(0, 30);
    const url = String(g?.post_url || "").trim();
    return { tipo: k, texto: String(g?.texto || "").slice(0, 300).trim(), ...(url ? { post_url: url.slice(0, 300) } : {}) };
  }).filter((g) => g.texto);
}

/** regra do conector (vai nas instruções do servidor MCP) */
export const FUNCAO_TEXTO =
  "Função do post: todo post do plano nasce com UMA função só (campo funcao): alcancar (gente nova, Reels que se manda para alguém), provar (resultado e cliente reais), conectar (história e bastidor para quem já segue), salvar (consulta: guia, tabela, passo a passo) ou proximo_passo (comprar, chamar, clicar). Não peça que um post faça tudo. O mix da semana cobre as 5 funções, e o modelo do perfil decide o peso (varejo puxa alcancar e proximo_passo). Teste de gancho: na ideia mais forte de Reels da semana, ofereça ganchos_teste com 5 ganchos da mesma ideia (curiosidade, autoridade, erro, história, contraste), mantendo o resto do roteiro e a chamada iguais, para publicar como Trial Reels (só para quem não segue). Ganha o de mais envios por alcance; o vencedor vira o gancho do post e o padrão entra como aprendizado em hipótese. Para medir, ler_desempenho traz por_funcao (envios e salvamentos por alcance de cada função contra a média do perfil) e teste_de_gancho (cada gancho com o post do Trial Reel ligado).";
