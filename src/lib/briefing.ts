/** Briefing estratégico de cada perfil do CREATOR */
import { MANIFESTO_FIELDS } from "./manifesto";
import { METRICAS_META, METRICA_KEYS, MODELO_OPCOES } from "./regrasMarketing";
const METRICA_OPCOES = METRICA_KEYS.map((k) => METRICAS_META[k].l);
export type BField = { k: string; l: string; type?: "text" | "textarea" | "chips" | "multi" | "select"; options?: string[]; ph?: string; help?: string };
export type BSection = { k: string; l: string; d: string; fields: BField[] };

export const BRIEFING: BSection[] = [
  { k: "manifesto", l: "Manifesto & direção", d: "O documento mestre: quem a marca é, o que defende, como fala e o que nunca faz. Tudo o mais parte daqui.", fields: MANIFESTO_FIELDS },
  { k: "negocio", l: "Negócio & objetivo", d: "O que o perfil vende e o que precisa acontecer para valer a pena.", fields: [
    { k: "oferta", l: "O que você vende / oferece", type: "textarea", ph: "Ex.: vídeos institucionais e conteúdo mensal para empresas de saúde e educação." },
    { k: "diferencial", l: "Diferencial (por que escolher você)", type: "textarea", ph: "Ex.: roteiro estratégico incluso, entrega em 5 dias, equipe que já gravou 300+ aulas." },
    { k: "ticket", l: "Ticket médio / faixa de preço", ph: "Ex.: R$ 2 mil a R$ 15 mil por projeto" },
    { k: "objetivo", l: "Objetivo principal do perfil", type: "select", options: ["Gerar clientes / vendas", "Autoridade e posicionamento", "Crescer audiência", "Comunidade e relacionamento", "Portfólio / prova de trabalho"] },
    { k: "cta", l: "Para onde levar as pessoas (CTA principal)", ph: "Ex.: WhatsApp, link na bio, comentar palavra-chave, agendar reunião" },
    { k: "metas", l: "Metas e números", ph: "Ex.: 10 reuniões/mês, 20 mil seguidores até dezembro" },
  ] },
  { k: "metas", l: "Metas & regras", d: "O que o perfil precisa bater e o que nunca pode fazer. Toda análise, fechamento e plano compara com isso.", fields: [
    { k: "modelo_negocio", l: "Modelo de negócio", type: "select", options: MODELO_OPCOES, help: "Vazio: usa o modelo do cliente no Gestor. Define as metas padrão, o mix e as regras duras." },
    { k: "meta_1", l: "Meta 1", type: "select", options: METRICA_OPCOES, help: "Vazio: usa a meta padrão do modelo." },
    { k: "meta_1_alvo", l: "Alvo da meta 1", ph: "Ex.: 2% ou 8 s ou 300" },
    { k: "meta_2", l: "Meta 2", type: "select", options: METRICA_OPCOES },
    { k: "meta_2_alvo", l: "Alvo da meta 2", ph: "Ex.: 2% ou 8 s ou 300" },
    { k: "regras_duras", l: "Regras duras do perfil", type: "chips", ph: "Ex.: nunca mostrar o rosto de cliente sem autorização", help: "Somam com as regras do modelo. A IA nunca quebra." },
    { k: "grafia", l: "Grafia certa → errada", type: "chips", ph: "Ex.: ISYS → Isys, isys", help: "Nomes, @, coleções e números oficiais. O Claude confere antes de entregar." },
    { k: "angulos", l: "Ângulos que o público já respondeu", type: "chips", ph: "Ex.: Uma peça, três jeitos de usar (Viviane 1,45% de salvos)", help: "Temas que já deram envio, salvamento ou DM, com o número. Viram pauta antes de ideia nova." },
  ] },
  { k: "publico", l: "Público", d: "Para quem cada conteúdo é feito.", fields: [
    { k: "persona", l: "Quem é o cliente ideal", type: "textarea", ph: "Ex.: dono(a) de clínica ou escola, 30–50 anos, sem tempo, já tentou gravar sozinho." },
    { k: "regiao", l: "Idade, região, classe", ph: "Ex.: 28–50 anos, Goiânia e Brasília, classes A/B" },
    { k: "dores", l: "Dores e problemas", type: "chips", ph: "Digite e aperte Enter", help: "O que tira o sono dele." },
    { k: "desejos", l: "Desejos e resultados que quer", type: "chips", ph: "Digite e aperte Enter" },
    { k: "objecoes", l: "Objeções (por que não compra)", type: "chips", ph: "Ex.: caro, sem tempo, vergonha de câmera" },
    { k: "consciencia", l: "Nível de consciência da maioria", type: "select", options: ["Não sabe que tem o problema", "Sabe do problema", "Conhece soluções", "Conhece você/seu produto", "Pronto para comprar"] },
    { k: "linguagem", l: "Palavras e expressões que o público usa", type: "chips", ph: "Ex.: 'gravar story', 'ficar natural', 'vídeo profissional'" },
  ] },
  { k: "mercado", l: "Nicho & mercado", d: "Onde o perfil compete e como se diferenciar.", fields: [
    { k: "nicho", l: "Nicho e subnicho", ph: "Ex.: produção audiovisual › vídeo para empresas de educação" },
    { k: "concorrentes", l: "Concorrentes / perfis de referência", type: "chips", ph: "@perfil" },
    { k: "padrao", l: "O que todo mundo do nicho faz (para evitar)", type: "textarea", ph: "Ex.: vídeo de drone com música épica, 'dicas' genéricas de equipamento." },
    { k: "oportunidades", l: "Lacunas e oportunidades", type: "textarea", ph: "Ex.: ninguém mostra bastidores reais nem números de clientes." },
    { k: "datas", l: "Sazonalidade e datas importantes", type: "chips", ph: "Ex.: volta às aulas, Black Friday, formaturas" },
  ] },
  { k: "marca", l: "Marca & estilo", d: "Como o perfil soa e se parece.", fields: [
    { k: "personalidade", l: "Personalidade em 3 adjetivos", type: "chips", ph: "Ex.: direto, criativo, confiável" },
    { k: "tom", l: "Tom de voz", type: "multi", options: ["Direto", "Educativo", "Bem-humorado", "Inspirador", "Técnico", "Próximo / informal", "Premium / sofisticado", "Provocador"] },
    { k: "estetica", l: "Estética visual", type: "textarea", ph: "Ex.: preto e grafite com verde menta, luz contrastada, cortes rápidos, tipografia bold." },
    { k: "gosta", l: "Referências que admira (contas, filmes, marcas)", type: "chips", ph: "Ex.: @perfil, Apple, A24" },
    { k: "evitar", l: "O que NÃO combina com a marca", type: "chips", ph: "Ex.: dancinha, clickbait, palavrão" },
    { k: "aprendizados", l: "Aprendizados (regras das correções)", type: "chips", ph: "Ex.: não reescrever gancho já aprovado", help: "Cada correção sua vira regra. O Claude acrescenta pelo conector e toda IA do HUB segue." },
    { k: "rosto", l: "Quem aparece nos conteúdos", type: "select", options: ["Fundador(a) aparece sempre", "Equipe e clientes", "Às vezes aparece alguém", "Ninguém aparece (só produto/bastidor)"] },
  ] },
  { k: "conteudo", l: "Conteúdo & produção", d: "O que você tem em mãos para criar.", fields: [
    { k: "pilares", l: "Pilares de conteúdo (3 a 5 temas)", type: "chips", ph: "Ex.: bastidores, educação, cases, opinião" },
    { k: "formatos", l: "Formatos prioritários", type: "multi", options: ["Reels", "Carrossel", "Stories", "YouTube (vídeo longo)", "Foto", "Lives"] },
    { k: "frequencia", l: "Frequência possível", ph: "Ex.: 3 Reels + 2 carrosséis por semana, stories diários" },
    { k: "recursos", l: "Recursos de produção", type: "textarea", ph: "Ex.: equipe com câmera, estúdio, 1 diária de gravação por mês, editor próprio." },
    { k: "provas", l: "Provas reais (números, cases, depoimentos)", type: "textarea", ph: "Ex.: 300+ aulas gravadas para a IPM; cliente X saiu de 800 para 40 mil views.", help: "A IA só usa números que estiverem aqui." },
    { k: "historias", l: "Histórias que podem virar conteúdo", type: "textarea", ph: "Ex.: o dia em que o HD queimou na véspera da entrega; como a empresa começou." },
  ] },
];

/* aprendizados crescem com o uso: não contam no % de briefing pronto */
/* metas e regras também não: são ajuste fino e têm padrão pelo modelo */
const ALL = BRIEFING.filter((s) => s.k !== "metas").flatMap((s) => s.fields).filter((f) => f.k !== "aprendizados");
const filled = (v: any) => (Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim()));
export const briefingProgress = (b: any) => Math.round((ALL.filter((f) => filled(b?.[f.k])).length / ALL.length) * 100);

/** texto compacto do briefing para o contexto da IA */
export function briefingText(b: any): string {
  if (!b || typeof b !== "object") return "";
  const lines: string[] = [];
  for (const s of BRIEFING) {
    const parts = s.fields.filter((f) => filled(b[f.k])).map((f) => `${f.l}: ${Array.isArray(b[f.k]) ? b[f.k].join("; ") : String(b[f.k]).replace(/\s+/g, " ").trim()}`);
    if (parts.length) lines.push(`[${s.l}] ${parts.join(" | ")}`);
  }
  return lines.length ? `BRIEFING DO PERFIL (use para ser específico; respeite o que deve ser evitado; só use números das provas):\n${lines.join("\n")}` : "";
}
