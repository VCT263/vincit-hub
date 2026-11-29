/**
 * Pesos de marketing e regras de negócio por modelo (29/11/2026, aprovado pelo Vinícius).
 *
 * Pesos: o que o Instagram declarou que mais pesa (Mosseri, 2025 e 2026): tempo assistido, envios por alcance
 * e curtidas por alcance. Envios pesam mais para quem não segue; curtidas, para quem já segue. Salvamentos
 * mostram valor de consulta. Comentários servem de pauta, não de meta. Hashtag não dá alcance.
 *
 * Regras por modelo: o perfil herda o modelo do cliente no Gestor (ag_clients.modelo) ou usa o campo
 * "Modelo de negócio" do briefing. O HUB é genérico: nada aqui é só da ISYS.
 */

export type MetricaK = "envios" | "assistido" | "curtidas" | "salvos" | "views" | "visitas" | "cliques";
export type ModeloK = "varejo" | "audiovisual" | "webdesign";

type Post = { reach?: number | null; shares?: number | null; saved?: number | null; like_count?: number | null; plays?: number | null; avg_watch_ms?: number | null };

/** ordem de leitura em toda análise, fechamento e plano */
export const PESOS: { k: MetricaK; l: string; porque: string }[] = [
  { k: "envios", l: "Envios por alcance", porque: "Compartilhar e mandar por mensagem é o que mais leva o post a quem ainda não segue." },
  { k: "assistido", l: "Tempo assistido", porque: "Quanto do vídeo as pessoas veem. É o primeiro sinal de Reels." },
  { k: "views", l: "Views por alcance", porque: "Quantas vezes o conteúdo foi visto para cada conta alcançada (rever é sinal bom)." },
  { k: "curtidas", l: "Curtidas por alcance", porque: "Mostra se quem já segue gostou. Pesa mais para seguidores." },
  { k: "salvos", l: "Salvamentos por alcance", porque: "Valor de consulta: ensino, look, tabela, passo a passo." },
];

export const PESOS_TEXTO =
  "Pesos de marketing (Instagram 2026): leia nesta ordem, sempre por alcance: 1) envios (compartilhamentos) por alcance, o que mais leva o post a quem não segue; 2) tempo médio assistido dos Reels; 3) views por alcance; 4) curtidas por alcance, o sinal de quem já segue; 5) salvamentos por alcance, o valor de consulta. Comentários são fonte de pauta, não meta. Seguidores e números absolutos vêm por último. Hashtag não aumenta alcance (no máximo 5, do assunto). Repost ou conteúdo de terceiros não entra nas recomendações: só material original. Para testar gancho com quem não segue, sugira Trial Reels.";

/** métricas que podem virar meta do perfil. conta = vem dos resultados da conta (Business Suite), não do post */
export const METRICAS_META: Record<MetricaK, { l: string; un: "%" | "s" | "n"; conta?: boolean }> = {
  envios: { l: "Envios por alcance", un: "%" },
  assistido: { l: "Tempo médio assistido (Reels)", un: "s" },
  views: { l: "Views por alcance", un: "%" },
  curtidas: { l: "Curtidas por alcance", un: "%" },
  salvos: { l: "Salvamentos por alcance", un: "%" },
  visitas: { l: "Visitas ao perfil", un: "n", conta: true },
  cliques: { l: "Cliques no link", un: "n", conta: true },
};
export const METRICA_KEYS = Object.keys(METRICAS_META) as MetricaK[];
const metricaPeloNome = (l?: string | null): MetricaK | null => (METRICA_KEYS.find((k) => METRICAS_META[k].l === l) || null);

export type RegrasModelo = { nome: string; metas: [MetricaK, MetricaK]; foco: string; mix: string; regras_duras: string[] };

export const REGRAS_MODELO: Record<ModeloK, RegrasModelo> = {
  varejo: {
    nome: "Varejo (e-commerce + loja física)",
    metas: ["envios", "cliques"],
    foco: "Levar a peça a quem não segue (envios) e a pessoa para a loja (cliques no link, visitas, WhatsApp). O fechamento do mês soma a venda digitada no relatório.",
    mix: "Pilares do perfil; em moda, os 4 tipos (Fundadora, Estilo de vida, Educativo, Editorial só com verba) e 1 peça fora do padrão por semana. No máximo 1 oferta a cada 5 peças.",
    regras_duras: [
      "Preço, frete, estoque e prazo só como estão no Nuvemshop (ou na loja do cliente); nunca estimar.",
      "Foto ou vídeo de cliente só com autorização por escrito.",
      "Sem escassez falsa: \"últimas peças\" ou contagem regressiva só se o estoque ou a data confirmarem.",
      "Material original: nada de repost de outra marca.",
    ],
  },
  audiovisual: {
    nome: "Audiovisual (gravação e edição)",
    metas: ["assistido", "envios"],
    foco: "Segurar quem assiste (tempo assistido) e fazer o vídeo ser mandado para alguém (envios). Prova de trabalho é o que vende o serviço.",
    mix: "Bastidor, Educativo, Prova (caso real) e Institucional. Pelo menos 1 prova por semana.",
    regras_duras: [
      "Gancho visual até 1,5 s, sem abertura de marca.",
      "Legenda na tela em toda fala.",
      "Só trilha licenciada ou da biblioteca do Instagram.",
      "Imagem de cliente ou de aluno só com autorização; nada de repost.",
    ],
  },
  webdesign: {
    nome: "Web design (páginas e sites)",
    metas: ["salvos", "cliques"],
    foco: "Conteúdo de consulta que a pessoa salva e leva para o site ou o WhatsApp (cliques no link, visitas ao perfil).",
    mix: "Oferta, Prova, Dúvidas e Contato. No máximo 1 oferta a cada 4 peças.",
    regras_duras: [
      "Antes e depois só de projeto real e autorizado pelo cliente.",
      "Número de resultado (visitas, vendas, velocidade) só com referência: quem, quando, quanto.",
      "Print de site de terceiros só como referência, nunca como trabalho próprio.",
    ],
  },
};

export const MODELO_OPCOES = (Object.keys(REGRAS_MODELO) as ModeloK[]).map((k) => REGRAS_MODELO[k].nome);
const modeloPeloNome = (l?: string | null): ModeloK | null => ((Object.keys(REGRAS_MODELO) as ModeloK[]).find((k) => REGRAS_MODELO[k].nome === l) || null);

/** modelo do perfil: o do briefing vence; senão, o do cliente no Gestor */
export function modeloDoPerfil(briefing: any, modeloCliente?: string | null): ModeloK | null {
  const b = modeloPeloNome(briefing?.modelo_negocio);
  if (b) return b;
  return modeloCliente && modeloCliente in REGRAS_MODELO ? (modeloCliente as ModeloK) : null;
}

/** lê o modelo do cliente ligado ao perfil (ig_accounts.client_id → ag_clients.modelo) */
export async function modeloClienteDe(sb: any, accountId?: string | null): Promise<string | null> {
  if (!accountId) return null;
  try {
    const { data: a } = await sb.from("ig_accounts").select("client_id").eq("id", accountId).maybeSingle();
    if (!a?.client_id) return null;
    const { data: c } = await sb.from("ag_clients").select("modelo").eq("id", a.client_id).maybeSingle();
    return c?.modelo || null;
  } catch { return null; }
}

export type Meta = { k: MetricaK; l: string; un: "%" | "s" | "n"; alvo: number | null; alvoTexto: string; doModelo: boolean };

const numero = (s: any) => { const m = String(s ?? "").replace(",", ".").match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; };

/** as 2 metas do perfil: as do briefing; o que faltar vem do modelo (sem alvo) */
export function metasDoPerfil(briefing: any, modelo: ModeloK | null): Meta[] {
  const b = briefing || {};
  const padrao = modelo ? REGRAS_MODELO[modelo].metas : (["envios", "assistido"] as MetricaK[]);
  return [1, 2].map((i) => {
    const k = metricaPeloNome(b[`meta_${i}`]);
    const key = k || padrao[i - 1];
    const alvoTexto = k ? String(b[`meta_${i}_alvo`] || "").trim() : "";
    return { k: key, l: METRICAS_META[key].l, un: METRICAS_META[key].un, alvo: numero(alvoTexto), alvoTexto, doModelo: !k };
  });
}

const daConta = (v: any) => { const x = v && typeof v === "object" ? v.valor : v; return x == null ? null : Number(x); };

/** valor atual de uma métrica nos posts (média por post, em % ou s) ou nos resultados da conta */
export function valorAtual(k: MetricaK, posts: Post[], conta?: Record<string, any> | null): number | null {
  const media = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null && isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const taxa = (campo: keyof Post) => media(posts.map((p) => (Number(p.reach) ? ((Number(p[campo]) || 0) / Number(p.reach)) * 100 : null)));
  const r2 = (v: number | null) => (v == null ? null : Math.round(v * 100) / 100);
  switch (k) {
    case "envios": return r2(taxa("shares"));
    case "salvos": return r2(taxa("saved"));
    case "curtidas": return r2(taxa("like_count"));
    case "views": return r2(taxa("plays"));
    case "assistido": { const v = media(posts.map((p) => (p.avg_watch_ms != null ? p.avg_watch_ms / 1000 : null))); return v == null ? null : Math.round(v * 10) / 10; }
    case "visitas": return daConta(conta?.profile_views);
    case "cliques": return daConta(conta?.profile_links_taps);
  }
}

export const fmtMeta = (v: number | null, un: "%" | "s" | "n") => (v == null ? "–" : un === "%" ? `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%` : un === "s" ? `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s` : v.toLocaleString("pt-BR"));

/** compara as metas com os números reais (para ler_desempenho, a ficha e o fechamento) */
export function compararMetas(metas: Meta[], posts: Post[], conta?: Record<string, any> | null) {
  return metas.map((m) => {
    const atual = valorAtual(m.k, posts, conta);
    return { meta: m.l, atual: fmtMeta(atual, m.un), alvo: m.alvo != null ? fmtMeta(m.alvo, m.un) : "sem alvo (defina no briefing)", bateu: atual != null && m.alvo != null ? atual >= m.alvo : null, atual_num: atual, alvo_num: m.alvo, origem: m.doModelo ? "padrão do modelo" : "briefing" };
  });
}

/* ── aprendizados com status (hipótese × firme), prova e data de reconferir ──
 * Ficam no mesmo campo de chips (briefing.aprendizados), num texto que a pessoa lê e edita:
 * "regra · hipótese · prova: <post e número> · reconferir até AAAA-MM-DD". Regra sem marca = firme. */
export type Aprendizado = { regra: string; status: "hipotese" | "firme"; prova: string; reconferir: string; texto: string };

export function lerAprendizado(s: string): Aprendizado {
  const partes = String(s || "").split(" · ").map((x) => x.trim());
  const a: Aprendizado = { regra: partes[0] || "", status: "firme", prova: "", reconferir: "", texto: s };
  for (const p of partes.slice(1)) {
    if (/^hip[óo]tese$/i.test(p)) a.status = "hipotese";
    else if (/^firme$/i.test(p)) a.status = "firme";
    else if (/^prova:/i.test(p)) a.prova = p.replace(/^prova:\s*/i, "");
    else if (/^reconferir/i.test(p)) a.reconferir = (p.match(/\d{4}-\d{2}-\d{2}/) || [""])[0];
    else a.regra += ` · ${p}`;
  }
  return a;
}

export function escreverAprendizado(a: { regra: string; status?: string; prova?: string; reconferir?: string }) {
  const st = a.status === "hipotese" ? "hipótese" : "firme";
  return [a.regra.trim(), st, a.prova?.trim() ? `prova: ${a.prova.trim()}` : "", st === "hipótese" && a.reconferir ? `reconferir até ${a.reconferir}` : ""].filter(Boolean).join(" · ");
}

/** bloco de texto com pesos, modelo, metas e regras do perfil, para os prompts e o conector */
export function regrasTexto(briefing: any, modeloCliente?: string | null): string {
  const modelo = modeloDoPerfil(briefing, modeloCliente);
  const b = briefing || {};
  const linhas = [PESOS_TEXTO];
  if (modelo) {
    const r = REGRAS_MODELO[modelo];
    linhas.push(`Modelo de negócio do perfil: ${r.nome}. Foco: ${r.foco} Mix: ${r.mix}`);
  }
  const metas = metasDoPerfil(b, modelo);
  linhas.push(`Metas do perfil (compare com os números reais em toda análise e fechamento; são os KPIs do plano): ${metas.map((m) => `${m.l}${m.alvoTexto ? ` com alvo ${m.alvoTexto}` : " (sem alvo: proponha um a partir da média real)"}`).join("; ")}.`);
  const duras = [...(modelo ? REGRAS_MODELO[modelo].regras_duras : []), ...(Array.isArray(b.regras_duras) ? b.regras_duras : [])];
  if (duras.length) linhas.push(`Regras duras (nunca quebre): ${duras.join(" ")}`);
  if (Array.isArray(b.grafia) && b.grafia.length) linhas.push(`Grafia (certo → errado; confira antes de entregar): ${b.grafia.join("; ")}.`);
  if (Array.isArray(b.angulos) && b.angulos.length) linhas.push(`Ângulos que o público já respondeu (use como pauta antes de ideia nova): ${b.angulos.join("; ")}.`);
  const hip = (Array.isArray(b.aprendizados) ? b.aprendizados : []).map(lerAprendizado).filter((a: Aprendizado) => a.status === "hipotese");
  if (hip.length) linhas.push(`Aprendizados em hipótese (siga, mas reconfira com os números e diga se subiu para firme ou caiu): ${hip.map((a: Aprendizado) => a.regra).join("; ")}.`);
  return linhas.join("\n");
}
