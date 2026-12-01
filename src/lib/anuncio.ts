/**
 * Central de anúncios (28/11, ampliada em 01/12/2026).
 * Anúncio é um card do Quadro com is_ad = true e ad_brief (regras próprias, não as do orgânico).
 * A campanha paga mora em ad_campaigns e a leitura do Gerenciador em ad_readings.
 * Quem lê o Gerenciador é o Claude, pelo MCP oficial da Meta em só leitura; o HUB guarda e decide junto.
 * Base: método 6P e CP60 (Pedro Sobral), Andromeda (criativo é a segmentação), régua de 2026 do HUB.
 */
export type AdBrief = {
  objetivo?: string; publico?: string; oferta?: string; botao?: string; ganchos?: string; texto?: string; titulo?: string;
  campanha_id?: string; codigo?: string; conceito?: string; angulo?: string; formato_ad?: string; url_destino?: string; origem_post?: string;
  hipotese?: string; persona?: string; referencia?: string; imagem_cliente?: string; meta_ad_id?: string;
};
/** foto ou vídeo de cliente no anúncio: uso comercial só com autorização expressa (CC art. 20, Súmula 403 do STJ) */
export const IMAGEM_CLIENTE = [
  { k: "nao_usa", l: "Não usa imagem de cliente" },
  { k: "autorizada", l: "Usa, com autorização guardada" },
  { k: "falta", l: "Usa, falta autorização" },
];

/** objetivos do Gerenciador (os 6 da Meta, com os destinos que a loja usa) e a métrica que decide cada um */
export const OBJETIVOS = [
  { k: "vendas", l: "Vendas no site", meta: "Vendas", metrica: "cpa", decide: "custo por compra e ROAS (pixel)", botao: "Comprar agora" },
  { k: "mensagens", l: "Mensagens no WhatsApp ou Direct", meta: "Engajamento › Mensagens", metrica: "custo_conversa", decide: "custo por conversa iniciada", botao: "Enviar mensagem" },
  { k: "trafego", l: "Tráfego para o site ou perfil", meta: "Tráfego", metrica: "cpc", decide: "custo por clique no link e CTR do link", botao: "Saiba mais" },
  { k: "engajamento", l: "Engajamento e vídeo", meta: "Engajamento", metrica: "custo_thruplay", decide: "taxa de gancho, retenção e custo por ThruPlay", botao: "Ver mais" },
  { k: "cadastros", l: "Cadastros (lista VIP, formulário)", meta: "Cadastros", metrica: "cpl", decide: "custo por cadastro", botao: "Cadastre-se" },
  { k: "reconhecimento", l: "Reconhecimento", meta: "Reconhecimento", metrica: "cpm", decide: "alcance, frequência e CPM", botao: "Saiba mais" },
] as const;
export type ObjetivoKey = (typeof OBJETIVOS)[number]["k"];
export const objetivoDe = (k?: string | null) => OBJETIVOS.find((o) => o.k === k) || OBJETIVOS.find((o) => k && o.l.toLowerCase().startsWith(String(k).toLowerCase().slice(0, 6)));

/** nomes antigos do card (antes de 01/12) continuam valendo no seletor */
export const AD_OBJETIVOS = ["Vendas no site", "Mensagens no WhatsApp", "Mensagens no Direct", "Tráfego para o site", "Tráfego para o perfil", "Engajamento", "Cadastros", "Reconhecimento"];
export const AD_BOTOES = ["Comprar agora", "Enviar mensagem", "Saiba mais", "Ver mais", "Cadastre-se", "Enviar mensagem no WhatsApp"];

/** ângulo do anúncio: o motivo que faz a pessoa parar. Diversificar ângulo é o que o Andromeda lê como criativo diferente */
export const ANGULOS = [
  { k: "dor", l: "Dor", dica: "o problema que a peça resolve (não achar roupa para a ceia)" },
  { k: "desejo", l: "Desejo", dica: "como a pessoa quer se ver ou se sentir" },
  { k: "prova", l: "Prova", dica: "cliente real, número com referência, demonstração" },
  { k: "oferta", l: "Oferta", dica: "preço, frete, brinde ou prazo reais da loja" },
  { k: "objecao", l: "Objeção", dica: "tamanho, caimento, troca, entrega: a dúvida que trava a compra" },
  { k: "novidade", l: "Novidade", dica: "chegou agora, coleção nova" },
  { k: "bastidor", l: "Bastidor", dica: "quem faz, como escolhe, a loja por dentro" },
  { k: "ocasiao", l: "Ocasião", dica: "data ou momento: Natal, ceia, confraternização, virada" },
] as const;

/** formato no Gerenciador; formatos diferentes contam como criativos diferentes */
export const FORMATOS_AD = [
  { k: "video_9x16", l: "Vídeo 9:16" },
  { k: "estatico_4x5", l: "Estático 4:5" },
  { k: "carrossel", l: "Carrossel" },
  { k: "catalogo", l: "Catálogo" },
  { k: "post_impulsionado", l: "Post orgânico impulsionado" },
] as const;

export const AD_RULES = [
  "Gancho visual no 1º segundo: o produto ou a dor já aparecem, sem abertura de marca.",
  "Oferta e motivo nos 3 primeiros segundos; um anúncio, uma oferta.",
  "Legenda embutida em toda fala: a maioria assiste sem som.",
  "15 a 30 s em 9:16. Texto e rosto fora da zona de botões (14% de cima e 35% de baixo livres).",
  "Prova concreta: cliente real, número com referência ou demonstração da peça.",
  "Um CTA só, igual ao botão do anúncio (ex.: Enviar mensagem).",
  "3 variações de gancho para testar; o resto do vídeo é o mesmo.",
  "Texto principal curto (até 125 caracteres antes do 'mais') e título com até 40.",
  "Sem hashtags e sem horário de publicação: o anúncio roda pelo orçamento.",
  "Políticas da Meta: nada de antes/depois de corpo, nem pergunta sobre atributo pessoal (\"Você está acima do peso?\").",
];

/** texto das regras para o conector e para os prompts */
export const AD_RULES_TEXT = AD_RULES.map((r, i) => `${i + 1}. ${r}`).join(" ");

/** estrutura de campanha e regras de leitura (estudo de 01/12/2026; fontes no doc "Central de anúncios do HUB") */
export const ESTRUTURA_TEXTO = [
  "Loja pequena: 1 campanha de Vendas Advantage+ (evento Compra), com orçamento, público e posicionamentos Advantage+, e 1 conjunto só. Região e idade mínima são os únicos limites de verdade; o resto o criativo decide. Exclua quem comprou nos últimos 30 dias. Sem campanha separada de remarketing.",
  "O catálogo da loja entra como um dos anúncios (pixel ligado ao catálogo, várias fotos e tabela de medidas). Em data forte como o Natal, rode pelo menos 14 dias.",
  "Diversidade antes de volume: 3 a 5 conceitos de verdade diferentes (ângulo, pessoa, cenário, formato). Para a Meta, trocar só o texto ou usar imagens parecidas conta como um anúncio só. Cada conceito leva uma hipótese em 1 frase e até 3 ganchos.",
  "Teste de criativo: use a ferramenta Teste de Criativo do próprio anúncio (2 a 5 anúncios, até 20% da verba, 7 dias). O resto da verba fica no que já funciona: cerca de 70 a 80% no que roda e 20 a 30% em teste.",
  "Não mexer durante o aprendizado: subir verba mais de 20% de uma vez, trocar público, evento, criativo ou link reinicia o aprendizado. Com verba pequena, 'aprendizado limitado' é esperado: leia em janelas de 7 dias com pelo menos 2 semanas.",
  "Pelo menos 1 conceito novo por semana. Nada roda mais de 30 dias sem peça nova.",
  "Nome no Gerenciador com o código do card (ex.: ISYS · Natal · A03 · video_9x16 · prova) para a leitura achar o card certo. Link sempre com UTM (utm_source=meta, utm_medium=paid, utm_campaign, utm_content = código).",
  "Atribuição padrão desde março de 2026: 7 dias após clique, 1 dia após engajamento e 1 dia após visualização. Números de antes de março de 2026 não se comparam com os de depois.",
];

/** limites da decisão semanal. São referências de mercado (Runneth, Meta via Lebesgue, 3:2:2), não regra da Meta: ajuste por perfil com histórico real */
export const LIMITES = {
  diasMinimos: 3,            // antes de 3 dias no ar, não decide
  impressoesMinimas: 2000,   // nem com menos de ~2.000 impressões
  diasParaEscalar: 7,        // escalar só com 7 dias de dados
  ganchoMorto: 0.15,         // views de 3 s ÷ impressões abaixo de 15% = pausar o criativo
  ganchoFraco: 0.25,         // abaixo de 25% = trocar só o gancho
  frequenciaFadiga: 4,       // a Meta viu queda média de 45% depois de 4 exposições (estudo de 2022)
  quedaCtrFadiga: 0.2,       // CTR do link caiu 20% ou mais contra a semana anterior
  pausarSemResultado: 2,     // gastou 2× o custo-alvo sem nenhum resultado = pausar
  pausarAcimaDoAlvo: 1.2,    // custo por resultado acima de 120% do alvo, depois dos mínimos = pausar
  escalarAbaixoDoAlvo: 0.85, // custo por resultado até 85% do alvo = escalar
  escalarPasso: 0.2,         // escalar no máximo 20% da verba por vez
};

export type LinhaLeitura = {
  nome?: string; conteudo_id?: string | null; codigo?: string;
  gasto?: number; impressoes?: number; alcance?: number; frequencia?: number; cliques_link?: number; ctr_link?: number; cpc?: number; cpm?: number;
  views_3s?: number; thruplay?: number; conversas?: number; compras?: number; receita?: number; cadastros?: number;
  ctr_anterior?: number; dias_no_ar?: number; status_meta?: string; decisao?: string; motivo?: string;
};
export const DECISOES = {
  aprendendo: { l: "Aprendendo", c: "#a7a7a7", dica: "menos de 3 dias ou de 2.000 impressões: não mexer" },
  escalar: { l: "Escalar", c: "#18f2b2", dica: "custo até 85% do alvo com 7 dias: subir no máximo 20% da verba" },
  manter: { l: "Manter", c: "#8fb0c4", dica: "dentro do esperado: deixar rodar" },
  trocar_gancho: { l: "Trocar gancho", c: "#e3c27a", dica: "menos de 25% param nos 3 primeiros segundos" },
  repor: { l: "Repor criativo", c: "#e3c27a", dica: "Meta marcou fadiga, ou frequência alta com CTR caindo" },
  pausar: { l: "Pausar", c: "#ff6b6b", dica: "custo acima de 120% do alvo, 2× o alvo sem resultado ou gancho abaixo de 15%" },
} as const;
export type Decisao = keyof typeof DECISOES;

const n = (v: any) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
/** custo por resultado da linha, conforme o objetivo da campanha */
export function custoPorResultado(l: LinhaLeitura, objetivo?: string | null) {
  const gasto = n(l.gasto); if (!gasto) return null;
  const res = objetivo === "mensagens" ? n(l.conversas) : objetivo === "cadastros" ? n(l.cadastros) : objetivo === "trafego" ? n(l.cliques_link) : objetivo === "engajamento" ? n(l.thruplay) : n(l.compras);
  return res ? gasto / res : null;
}
export const roas = (l: LinhaLeitura) => (n(l.gasto) && n(l.receita) != null ? Number(l.receita) / Number(l.gasto) : null);
export const taxaGancho = (l: LinhaLeitura) => (n(l.impressoes) && n(l.views_3s) != null ? Number(l.views_3s) / Number(l.impressoes) : null);
export const ctrLink = (l: LinhaLeitura) => (l.ctr_link != null ? Number(l.ctr_link) / (Number(l.ctr_link) > 1 ? 100 : 1) : n(l.impressoes) && n(l.cliques_link) != null ? Number(l.cliques_link) / Number(l.impressoes) : null);

/** decisão sugerida para uma linha da leitura; a pessoa (ou o Claude) confirma */
export function decidir(l: LinhaLeitura, camp: { objetivo?: string | null; alvo?: number | null } = {}): { decisao: Decisao; motivo: string } {
  const dias = n(l.dias_no_ar);
  const impr = n(l.impressoes);
  const custo = custoPorResultado(l, camp.objetivo);
  const alvo = n(camp.alvo);
  const gasto = n(l.gasto) || 0;
  const resultados = camp.objetivo === "mensagens" ? n(l.conversas) : camp.objetivo === "cadastros" ? n(l.cadastros) : camp.objetivo === "trafego" ? n(l.cliques_link) : camp.objetivo === "engajamento" ? n(l.thruplay) : n(l.compras);
  const brl = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;
  if (alvo && gasto >= LIMITES.pausarSemResultado * alvo && !resultados) return { decisao: "pausar", motivo: `gastou ${brl(gasto)} (${LIMITES.pausarSemResultado}× o alvo) sem resultado` };
  if ((dias != null && dias < LIMITES.diasMinimos) || (impr != null && impr < LIMITES.impressoesMinimas)) return { decisao: "aprendendo", motivo: `${dias != null ? `${dias} dia(s)` : ""}${dias != null && impr != null ? " e " : ""}${impr != null ? `${impr} impressões` : ""}: ainda cedo para decidir` };
  if (/fadiga|fatigue/i.test(l.status_meta || "")) return { decisao: "repor", motivo: "a própria Meta marcou fadiga criativa (custo 2× o histórico)" };
  const tg = taxaGancho(l);
  if (tg != null && tg < LIMITES.ganchoMorto) return { decisao: "pausar", motivo: `só ${(tg * 100).toFixed(0)}% param nos 3 primeiros segundos` };
  if (alvo && custo != null && custo > LIMITES.pausarAcimaDoAlvo * alvo) return { decisao: "pausar", motivo: `custo por resultado ${brl(custo)}, acima de 120% do alvo (${brl(alvo)})` };
  const ctr = ctrLink(l); const ctrAnt = n(l.ctr_anterior) != null ? Number(l.ctr_anterior) / (Number(l.ctr_anterior) > 1 ? 100 : 1) : null;
  if ((n(l.frequencia) || 0) >= LIMITES.frequenciaFadiga && ctr != null && ctrAnt && ctr <= ctrAnt * (1 - LIMITES.quedaCtrFadiga)) return { decisao: "repor", motivo: `frequência ${Number(l.frequencia).toFixed(1)} e CTR do link caiu de ${(ctrAnt * 100).toFixed(2)}% para ${(ctr * 100).toFixed(2)}%` };
  if (tg != null && tg < LIMITES.ganchoFraco) return { decisao: "trocar_gancho", motivo: `${(tg * 100).toFixed(0)}% param nos 3 primeiros segundos (referência: 25 a 35%)` };
  if (alvo && custo != null && custo <= LIMITES.escalarAbaixoDoAlvo * alvo && (dias == null || dias >= LIMITES.diasParaEscalar)) return { decisao: "escalar", motivo: `custo por resultado ${brl(custo)}, alvo ${brl(alvo)}` };
  return { decisao: "manter", motivo: custo != null ? `custo por resultado ${brl(custo)}${alvo ? `, alvo ${brl(alvo)}` : ""}` : "sem resultado suficiente para decidir" };
}

/** checagem do card de anúncio antes de subir: o que dá para conferir sozinho */
export function checarAnuncio(card: { ad_brief?: AdBrief | null; format?: string | null; hook?: string | null }) {
  const a = (card.ad_brief || {}) as AdBrief;
  const ganchos = String(a.ganchos || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const itens = [
    { ok: !!a.objetivo, t: "Objetivo escolhido" },
    { ok: !!a.oferta, t: "Oferta e motivo escritos" },
    { ok: !!a.botao, t: "Botão (CTA) escolhido" },
    { ok: ganchos.length >= 3, t: `3 variações de gancho (${ganchos.length})` },
    { ok: !!a.texto && a.texto.length <= 125, t: `Texto principal até 125 caracteres${a.texto ? ` (${a.texto.length})` : ""}` },
    { ok: !!a.titulo && a.titulo.length <= 40, t: `Título até 40 caracteres${a.titulo ? ` (${a.titulo.length})` : ""}` },
    { ok: !/#\w/.test(`${a.texto || ""} ${a.titulo || ""}`), t: "Sem hashtag no texto" },
    { ok: !!a.angulo, t: "Ângulo marcado" },
    { ok: !!a.formato_ad, t: "Formato no Gerenciador marcado" },
    { ok: !a.url_destino || /utm_source=/.test(a.url_destino) || !/^https?:/.test(a.url_destino), t: "Link de destino com UTM" },
    { ok: !!a.hipotese, t: "Hipótese do teste em 1 frase" },
    { ok: a.imagem_cliente !== "falta", t: "Imagem de cliente só com autorização" },
  ];
  return { itens, ok: itens.filter((i) => i.ok).length, total: itens.length };
}

/** diversidade da campanha (Andromeda): quantos ângulos e formatos diferentes há */
export function diversidade(cards: { ad_brief?: AdBrief | null }[]) {
  const ang = new Set(cards.map((c) => c.ad_brief?.angulo).filter(Boolean));
  const fmt = new Set(cards.map((c) => c.ad_brief?.formato_ad).filter(Boolean));
  const avisos: string[] = [];
  if (cards.length && cards.length < 3) avisos.push("Menos de 3 anúncios: a Meta tem pouca opção para achar público.");
  if (cards.length >= 2 && ang.size < 2) avisos.push("Todos os anúncios têm o mesmo ângulo: para o Andromeda eles contam quase como um só.");
  if (cards.length >= 2 && fmt.size < 2) avisos.push("Um formato só: varie entre vídeo 9:16, estático 4:5 e carrossel.");
  return { angulos: ang.size, formatos: fmt.size, avisos };
}

/** link de destino com UTM; não troca UTM que já existe */
export function comUtm(url: string, campanha: string, codigo?: string) {
  if (!url || !/^https?:\/\//.test(url)) return url;
  try {
    const u = new URL(url);
    const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!u.searchParams.get("utm_source")) u.searchParams.set("utm_source", "meta");
    if (!u.searchParams.get("utm_medium")) u.searchParams.set("utm_medium", "paid");
    if (!u.searchParams.get("utm_campaign") && campanha) u.searchParams.set("utm_campaign", slug(campanha));
    if (!u.searchParams.get("utm_content") && codigo) u.searchParams.set("utm_content", slug(codigo));
    return u.toString();
  } catch { return url; }
}

/** nome do anúncio no Gerenciador, com o código do card */
export const nomeNoGerenciador = (perfil: string, campanha: string, a: AdBrief) =>
  [perfil.replace(/^@/, "").toUpperCase(), campanha, a.codigo, a.formato_ad, a.angulo].filter(Boolean).join(" · ");

/** próximo código livre da campanha (A01, A02…) */
export function proximoCodigo(cards: { ad_brief?: AdBrief | null }[]) {
  const nums = cards.map((c) => Number(/^A(\d+)/i.exec(c.ad_brief?.codigo || "")?.[1] || 0));
  return `A${String(Math.max(0, ...nums) + 1).padStart(2, "0")}`;
}

/** Biblioteca de Anúncios da Meta (grátis, sem API): anúncios ativos no Brasil por termo */
export const bibliotecaUrl = (termo: string) =>
  `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&media_type=all&search_type=keyword_unordered&q=${encodeURIComponent(termo)}`;
