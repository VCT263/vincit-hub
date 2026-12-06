import { regrasTexto, modeloDoPerfil, metasDoPerfil, compararMetas, escreverAprendizado, REGRAS_MODELO } from "@/lib/regrasMarketing";
import { brandPrompt } from "@/lib/brandPrompt";
import { GUIA_REFINAR_EDICAO, normalizeBrief } from "@/lib/briefs";
import { BLOCO_MAX_S, conferirBlocos, lacunasDe, preEdicao, referenciaDe } from "@/lib/editor/prontidao";
import type { SupabaseClient } from "@supabase/supabase-js";
import { can, hubAllowed, type Access } from "@/lib/access";
import { ESTILOS, estiloByNum, estiloTags } from "@/lib/editor/styles";
import { igTokenForOwner } from "@/lib/tokens";
import { gget } from "@/lib/meta";
import { contaInsights } from "@/lib/igInsights";
import { porMes } from "@/lib/igHistorico";
import { NOVIDADES, VERSAO_IA, novidadesDesde } from "@/lib/novidades";
import { briefingProgress } from "@/lib/briefing";
import { FORMATO_ROTEIRO, rowsFromScript } from "@/lib/roteiro";
import { AD_RULES_TEXT, ANGULOS, DECISOES, ESTRUTURA_TEXTO, FORMATOS_AD, LIMITES, OBJETIVOS, checarAnuncio, comUtm, decidir, diversidade, nomeNoGerenciador, objetivoDe, proximoCodigo, type AdBrief, type LinhaLeitura } from "@/lib/anuncio";
import { TEMAS, REGRAS_CONDUCAO, contextoPerfil, esquemaBriefing, limparProposta, type Turno } from "@/lib/entrevista";
import { kitsComMarca } from "./kitMarca";
import { HUB_URL, PAINEL_URI } from "@/lib/painelApp";
import { SKILL_PAGINAS, slugify } from "@/lib/paginas";
import { SKILL_SEO, checarFicha, checarTela, dadosEstruturados, fichaVazia, principais, slugSeo, INTENCOES, oportunidades, proximosPassos } from "@/lib/seo";
import { FUNCAO_KEYS, FUNCOES, GANCHOS_MAX, METRICA_NOME, TODOS_GANCHOS, funcaoKey, funcaoLabel, limparGanchos } from "@/lib/funcaoPost";

/**
 * Ferramentas do conector VINCIT HUB para o Claude (MCP).
 * Rodam com o token da própria pessoa: o RLS do Supabase limita tudo aos dados dela.
 * Nenhuma ferramenta chama IA: quem escreve é o Claude, na assinatura de quem usa.
 */
export type Ctx = { sb: SupabaseClient; userId: string; email: string; access: Access };

type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: any;
  readOnly?: boolean;
  needs?: string; // ferramenta do plano exigida
  meta?: Record<string, any>; // _meta do MCP (ex.: painel desenhado na conversa)
  run: (ctx: Ctx, a: any) => Promise<any>;
};

const TZ = "America/Sao_Paulo";
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
const addDays = (d: string, n: number) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const clip = (s: any, n: number) => (s == null ? null : String(s).slice(0, n));
const ORIGIN = "Enviado pelo Claude";
/** anéis da constelação de pauta; o anel fica numa linha do corpo do card ("**Constelação:** pessoas") */
const ANEIS = ["nucleo", "pessoas", "temas", "fontes"];
const anelDo = (body: any) => { const m = /\*\*Constelação:\*\* (nucleo|pessoas|temas|fontes)/.exec(String(body || "")); return m ? m[1] : null; };
/** partes do corpo do card gravadas pelo conector ("**Roteiro:**", "**Legenda:**", "**CTA:**") */
const parteDo = (body: any, nome: string) => {
  const m = new RegExp(`\\*\\*${nome}:\\*\\*\\s*([\\s\\S]*?)(?=\\n\\n\\*\\*[A-ZÀ-Ú][^*]{1,30}:\\*\\*|\\n\\n_${ORIGIN}_|$)`).exec(String(body || ""));
  const v = m?.[1]?.trim(); return v && v !== "-" ? v : null;
};
const roteiroDo = (body: any) => parteDo(body, "Roteiro") || (String(body || "").trim() || null);
const legendaDo = (body: any) => parteDo(body, "Legenda");
const ctaDo = (body: any) => parteDo(body, "CTA");

class UserError extends Error {}
const fail = (m: string): never => { throw new UserError(m); };
export const isUserError = (e: unknown) => e instanceof UserError;

async function account(ctx: Ctx, id?: string | null) {
  if (!id) return null;
  const { data } = await ctx.sb.from("ig_accounts").select("id, username").eq("id", id).maybeSingle();
  if (!data) fail("Perfil não encontrado. Use listar_perfis para ver os ids dos seus perfis.");
  return data;
}

/** célula de tabela markdown: sem quebra de linha nem barra vertical */
const celula = (v: any) => String(v ?? "").replace(/\r?\n+/g, " ").replace(/\|/g, "/").trim() || "—";
/** cenas do conector → tabela do roteiro (Tempo · Etapa · Fala · Direção · B-roll · Texto na tela) */
export function tabelaRoteiro(cenas: any[]) {
  const linhas = cenas.map((c) => {
    const dir = [[c.plano, c.camera].filter(Boolean).join(", "), c.direcao].filter((x) => x && String(x).trim()).join(". ");
    return `| ${[c.tempo, c.etapa, c.fala, dir, c.broll, c.texto_tela].map(celula).join(" | ")} |`;
  });
  return ["| Tempo | Etapa | Fala | Direção | B-roll | Texto na tela |", "|---|---|---|---|---|---|", ...linhas].join("\n");
}
/** refaz a folha do roteiro técnico (av_shots) a partir da tabela; os planos antigos vão para a lixeira */
async function refazerFolha(ctx: Ctx, contentId: string, roteiro: string) {
  if (!/^\s*\|/m.test(roteiro || "")) return 0;
  const rows = rowsFromScript(roteiro);
  if (!rows.length) return 0;
  const { count } = await ctx.sb.from("av_shots").select("id", { count: "exact", head: true }).eq("content_id", contentId);
  if (count) {
    const { error } = await ctx.sb.rpc("lixeira_apagar_varios", { p_passos: [{ tabela: "av_shots", filtro: { content_id: contentId } }], p_rotulo: "Roteiro técnico substituído pelo Claude", p_link: "/creator/producao" });
    if (error && !/nada para apagar/.test(error.message)) return 0;
  }
  const { error } = await ctx.sb.from("av_shots").insert(rows.map((r, i) => ({ content_id: contentId, position: i, ...r })));
  return error ? 0 : rows.length;
}

/** status do Quadro de produção pela etapa (ideia, roteiro…); null se a pessoa não tiver o modelo */
async function statusFor(ctx: Ctx, stage: string) {
  const { data } = await ctx.sb.from("content_statuses").select("id").eq("stage", stage).order("position").limit(1);
  return data?.[0]?.id || null;
}

const date = { type: "string", description: "Data no formato AAAA-MM-DD" };
const accountId = { type: "string", description: "id do perfil (de listar_perfis). Opcional." };
const funcaoProp = { type: "string", enum: FUNCAO_KEYS, description: "Função única do post: alcancar (gente nova), provar (resultado real), conectar (quem já segue), salvar (consulta) ou proximo_passo (comprar, chamar, clicar)" };
const ganchosProp = {
  type: "array", maxItems: GANCHOS_MAX, description: "Teste de gancho (Trial Reels): a mesma ideia em 5 ganchos, um de cada tipo, com o resto do roteiro e a chamada iguais. Só na ideia mais forte de Reels. promessa_fim é um 6º tipo opcional: só quando o fim do roteiro entrega algo concreto (número, exemplo, antes e depois real)",
  items: { type: "object", required: ["tipo", "texto"], properties: { tipo: { type: "string", enum: TODOS_GANCHOS.map((g) => g.k) }, texto: { type: "string", description: "o gancho falado, até 1,5 s" } } },
};
/** código do post no link do Instagram (/p/, /reel/, /tv/) */
const codigoPost = (u?: string | null) => String(u || "").match(/\/(?:reels?|p|tv)\/([^/?#]+)/)?.[1] || null;
const termoProp = { type: "string", description: "Termo de busca do post (da ficha de Busca e SEO, termos_de_busca do perfil): vai falado no gancho, na 1ª linha da legenda e no texto da capa. Opcional; use em posts de alcançar e salvar." };
/** função, ganchos de teste e termo de busca vindos do conector → colunas do card */
const funcaoCampos = (x: any) => {
  const out: Record<string, any> = {};
  if (typeof x?.termo_busca === "string" && x.termo_busca.trim()) out.termo_busca = clip(x.termo_busca.trim(), 80);
  const f = funcaoKey(x?.funcao); if (f) out.funcao = f;
  const g = limparGanchos(x?.ganchos_teste); if (g.length) out.ganchos_teste = g;
  return out;
};

export const TOOLS: Tool[] = [
  {
    name: "comecar_no_hub",
    title: "Começar no HUB",
    description: "Chame uma vez no começo da conversa. Traz a conta do HUB, os perfis (briefing pronto em %, se há manual da marca), as pendências (pedidos de IA na fila, entrevistas em andamento) e as novidades de IA desde a última visita desta pessoa, e marca as novidades como vistas.",
    inputSchema: { type: "object", properties: {} },
    meta: { ui: { resourceUri: PAINEL_URI }, "ui/resourceUri": PAINEL_URI },
    run: async (ctx) => {
      const [{ data: perfis }, { data: marcas }, { count: pedidos }, { data: ents }, { data: visto }] = await Promise.all([
        ctx.sb.from("ig_accounts").select("id, username, name, niche, briefing, connected").order("created_at"),
        ctx.sb.from("design_projects").select("data").eq("kind", "marca").is("archived_at", null).not("data->>perfil_id", "is", null),
        ctx.sb.from("ai_requests").select("id", { count: "exact", head: true }).in("status", ["pending", "running"]),
        ctx.sb.from("brand_interviews").select("id, account_id, status, updated_at").in("status", ["andamento", "concluida"]).order("updated_at", { ascending: false }).limit(10),
        ctx.sb.from("hub_ai_seen").select("versao").eq("user_id", ctx.userId).maybeSingle(),
      ]);
      const comManual = new Set((marcas || []).map((m: any) => m.data?.perfil_id));
      const nomes = new Map((perfis || []).map((p: any) => [p.id, p.username]));
      const novas = novidadesDesde(visto?.versao);
      if (visto?.versao !== VERSAO_IA) await ctx.sb.from("hub_ai_seen").upsert({ user_id: ctx.userId, versao: VERSAO_IA, visto_em: new Date().toISOString() });
      return {
        conta: { email: ctx.email, nome: ctx.access.name || null, plano: ctx.access.plan || null, status: ctx.access.status },
        perfis: (perfis || []).map((p: any) => ({ id: p.id, perfil: `@${p.username}`, nicho: p.niche || null, briefing_pronto_pct: briefingProgress(p.briefing), manual_da_marca: comManual.has(p.id), instagram_conectado: !!p.connected })),
        pendencias: {
          pedidos_de_ia_na_fila: pedidos || 0,
          entrevistas: (ents || []).map((e: any) => ({ id: e.id, perfil: `@${nomes.get(e.account_id) || "?"}`, status: e.status === "concluida" ? "briefing proposto, falta aprovar no HUB" : "em andamento" })),
        },
        versao_ia: VERSAO_IA,
        novidades: novas,
        ultimas: novas.length ? [] : NOVIDADES.slice(0, 3),
        painel: { na_conversa: "Este resultado aparece como o painel da VINCIT aqui na conversa, com o botão Atualizar.", hub: HUB_URL },
        dica: novas.length ? "Conte as novidades em 2 ou 3 linhas antes de seguir." : "Sem novidades desde a última visita.",
        prompts_prontos: ["Começar no HUB", "Dossiê do perfil", "Plano do mês", "Pacote da semana", "Análise do perfil", "Refazer aberturas", "Responder pedidos de IA", "Entrevista de marca", "Criar página"],
      };
    },
  },
  {
    name: "novidades",
    title: "Novidades de IA do HUB",
    description: "Lista as novidades de IA do VINCIT HUB (o que mudou nas ferramentas, prompts e regras), da mais nova para a mais antiga.",
    inputSchema: { type: "object", properties: {} },
    readOnly: true,
    run: async () => ({ versao_ia: VERSAO_IA, novidades: NOVIDADES }),
  },
  {
    name: "quem_sou_eu",
    title: "Minha conta no HUB",
    description: "Mostra a conta do VINCIT HUB ligada a este conector: e-mail, plano, status e ferramentas liberadas.",
    inputSchema: { type: "object", properties: {} },
    readOnly: true,
    run: async (ctx) => ({ email: ctx.email, nome: ctx.access.name || null, plano: ctx.access.plan || null, status: ctx.access.status, papel: ctx.access.role, ferramentas: ctx.access.tools, vence_em: ctx.access.expires_at || null }),
  },
  {
    name: "listar_perfis",
    title: "Listar perfis",
    description: "Lista os perfis de Instagram da pessoa no HUB, com nicho, objetivos, voz da marca, briefing e, quando houver, o direcionamento_marca (manual da marca do Design: voz, frases, proibidas, cores, letras, regras de post e de vídeo). Cada perfil traz regras_de_marketing (pesos, modelo de negócio, as 2 metas, regras duras e grafia): siga em todo conteúdo, análise e plano. Use antes de criar conteúdo e siga a marca à risca.",
    inputSchema: { type: "object", properties: {} },
    readOnly: true,
    needs: "creator",
    run: async (ctx) => {
      const { data, error } = await ctx.sb.from("ig_accounts")
        .select("id, username, name, niche, goals, brand_voice, briefing, client_id, followers_count, follows_count, media_count, connected, last_synced_at")
        .order("created_at");
      if (error) fail(error.message);
      // modelo de negócio do cliente (Gestor): define metas padrão, mix e regras duras do perfil
      const cids = [...new Set((data || []).map((p: any) => p.client_id).filter(Boolean))];
      const { data: clis } = cids.length ? await ctx.sb.from("ag_clients").select("id, modelo").in("id", cids) : { data: [] as any[] };
      const modeloCli = new Map((clis || []).map((c: any) => [c.id, c.modelo]));
      const comRegras = (p: any) => {
        const mc = modeloCli.get(p.client_id) || null; const m = modeloDoPerfil(p.briefing, mc);
        const { client_id, ...r } = p;
        return { ...r, modelo_negocio: m ? REGRAS_MODELO[m].nome : null, regras_de_marketing: regrasTexto(p.briefing, mc) };
      };
      // marca do Design ligada a cada perfil: o direcionamento completo para a IA
      const { data: marcas } = await ctx.sb.from("design_projects").select("data").eq("kind", "marca").is("archived_at", null).not("data->>perfil_id", "is", null);
      const porPerfil = new Map((marcas || []).map((m: any) => [m.data?.perfil_id, m.data]));
      // ficha de busca (Design › Busca e SEO): palavras do produto para legenda, gancho e páginas
      const { data: fichas } = await ctx.sb.from("seo_fichas").select("account_id, termos");
      const busca = new Map((fichas || []).map((f: any) => [f.account_id, principais(f).slice(0, 10).map((t) => t.termo)]));
      return { perfis: (data || []).map((p: any) => {
        const r: any = comRegras(p);
        if (busca.get(p.id)?.length) r.termos_de_busca = busca.get(p.id);
        return porPerfil.has(p.id) ? { ...r, direcionamento_marca: brandPrompt(porPerfil.get(p.id)) } : r;
      }) };
    },
  },
  {
    name: "ler_desempenho",
    title: "Ler desempenho do perfil",
    description: "Traz o desempenho de um perfil: os posts dos últimos N dias (alcance, curtidas, comentários, salvamentos, compartilhamentos, views, tempo médio assistido dos Reels, pilar do Quadro), as taxas por alcance, médias por formato e por pilar, os destaques e os resultados da conta no Business Suite (visualizações, alcance, interações, visitas ao perfil, novos seguidores e cliques no link contra o período anterior; alcance de seguidores × não seguidores; horários com mais seguidores online; público; histórico mês a mês guardado no HUB). Use os números reais; não invente métricas. Leia na ordem dos pesos: envios (compartilhamentos) por alcance, tempo assistido, views por alcance, curtidas por alcance e salvamentos por alcance; seguidores e números absolutos por último. O campo metas compara as 2 metas do perfil com os números reais: comece a análise por elas.",
    inputSchema: { type: "object", properties: { perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" }, dias: { type: "integer", minimum: 1, maximum: 365, default: 30 } }, required: ["perfil_id"] },
    readOnly: true,
    needs: "creator",
    run: async (ctx, a) => {
      const acc = await account(ctx, a.perfil_id);
      const dias = Math.min(365, Math.max(1, Number(a.dias) || 30));
      const since = new Date(Date.now() - dias * 864e5).toISOString();
      const { data, error } = await ctx.sb.from("ig_posts")
        .select("ig_media_id, media_type, caption, permalink, posted_at, like_count, comments_count, reach, saved, shares, plays, avg_watch_ms")
        .eq("account_id", a.perfil_id).gte("posted_at", since).order("posted_at", { ascending: false }).limit(200);
      if (error) fail(error.message);
      const rate = (p: any, k: string) => (Number(p.reach) ? Math.round(((Number(p[k]) || 0) / Number(p.reach)) * 10000) / 100 : null);
      const ids = (data || []).map((p: any) => p.ig_media_id).filter(Boolean);
      // card do Quadro que virou o post: pelo link do post no card ou pelo agendamento do HUB
      const { data: ideas } = ids.length ? await ctx.sb.from("content_ideas").select("ig_media_id, pillar, funcao").in("ig_media_id", ids) : { data: [] as any[] };
      const cardDe = new Map<string, any>((ideas || []).map((i: any) => [i.ig_media_id, i]));
      if (ids.length) {
        const { data: ag } = await ctx.sb.from("scheduled_posts").select("ig_media_id, idea_id").in("ig_media_id", ids).not("idea_id", "is", null);
        const falta = (ag || []).filter((x: any) => !cardDe.has(x.ig_media_id));
        if (falta.length) {
          const { data: cs } = await ctx.sb.from("content_ideas").select("id, pillar, funcao").in("id", falta.map((x: any) => x.idea_id));
          const porId = new Map((cs || []).map((c: any) => [c.id, c]));
          falta.forEach((x: any) => { const c = porId.get(x.idea_id); if (c) cardDe.set(x.ig_media_id, c); });
        }
      }
      const pilarDe = new Map([...cardDe].filter(([, i]) => i.pillar).map(([k, i]) => [k, i.pillar]));
      const funcaoDe = new Map([...cardDe].filter(([, i]) => i.funcao).map(([k, i]) => [k, i.funcao]));
      const posts = (data || []).map(({ ig_media_id, avg_watch_ms, ...p }: any) => ({
        ...p, caption: clip(p.caption, 300), compart_por_alcance_pct: rate(p, "shares"), salvos_por_alcance_pct: rate(p, "saved"), curtidas_por_alcance_pct: rate(p, "like_count"), comentarios_por_alcance_pct: rate(p, "comments_count"), views_por_alcance_pct: rate(p, "plays"),
        tempo_medio_assistido_s: avg_watch_ms != null ? Math.round(avg_watch_ms / 100) / 10 : null, pilar: pilarDe.get(ig_media_id) || null, funcao: funcaoDe.get(ig_media_id) || null,
      }));
      const media = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null; };
      const grupo = (key: (p: any) => string | null) => {
        const g: Record<string, any[]> = {};
        posts.forEach((p: any) => { const k = key(p); if (k) (g[k] ??= []).push(p); });
        return Object.entries(g).map(([k, ps]) => ({ grupo: k, posts: ps.length, compart_por_alcance_pct: media(ps.map((p) => p.compart_por_alcance_pct)), curtidas_por_alcance_pct: media(ps.map((p) => p.curtidas_por_alcance_pct)), salvos_por_alcance_pct: media(ps.map((p) => p.salvos_por_alcance_pct)), alcance_medio: media(ps.map((p) => p.reach)), tempo_medio_assistido_s: media(ps.map((p) => p.tempo_medio_assistido_s)) }))
          .sort((a, b) => ((b.compart_por_alcance_pct || 0) * 2 + (b.salvos_por_alcance_pct || 0)) - ((a.compart_por_alcance_pct || 0) * 2 + (a.salvos_por_alcance_pct || 0)));
      };
      // resultados da conta (Business Suite), quando o perfil está conectado à Meta
      let conta: any = null;
      try {
        const { data: full } = await ctx.sb.from("ig_accounts").select("ig_user_id, followers_count, connected").eq("id", a.perfil_id).maybeSingle();
        const token = full?.ig_user_id ? await igTokenForOwner(a.perfil_id, ctx.userId) : null;
        if (full?.ig_user_id && token) {
          const r: any = await contaInsights(full as any, token, Math.min(30, Math.max(7, dias)), false);
          const varia = (k: string) => (r.current?.[k] != null && r.previous?.[k] ? Math.round(((r.current[k] - r.previous[k]) / r.previous[k]) * 1000) / 10 : null);
          const pctOf = (x: number, t: number) => (t ? Math.round((x / t) * 1000) / 10 : null);
          const grid: number[][] | null = r.online;
          const DS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
          const horas = grid ? grid.flatMap((row, d) => row.map((v, h) => ({ dia: DS[d], hora: h, online: v }))).sort((x, y) => y.online - x.online) : [];
          const g = (r.audience?.gender || []).filter((x: any) => x.k[0] !== "U"); const gt = g.reduce((t: number, x: any) => t + x.v, 0);
          conta = {
            periodo_dias: r.days,
            resultados: Object.fromEntries(["views", "reach", "total_interactions", "profile_views", "follows", "profile_links_taps"].map((k) => [k, { valor: r.current?.[k] ?? null, periodo_anterior: r.previous?.[k] ?? null, variacao_pct: varia(k) }])),
            alcance_nao_seguidores_pct: r.follow?.reach ? pctOf(r.follow.reach.nao, r.follow.reach.nao + r.follow.reach.seguidores) : null,
            views_nao_seguidores_pct: r.follow?.views ? pctOf(r.follow.views.nao, r.follow.views.nao + r.follow.views.seguidores) : null,
            horarios_mais_online: horas.slice(0, 5),
            historico_mensal: await (async () => {
              const { data: h } = await ctx.sb.from("ig_account_daily").select("day,views,total_interactions,profile_views,follows,profile_links_taps").eq("account_id", a.perfil_id).order("day");
              return porMes(h || []);
            })(),
            publico: {
              genero_pct: Object.fromEntries(g.map((x: any) => [x.k[0] === "F" ? "mulheres" : "homens", pctOf(x.v, gt)])),
              faixas_etarias: (r.audience?.age || []).map((x: any) => ({ faixa: x.k[0], seguidores: x.v })),
              cidades: (r.audience?.city || []).slice(0, 5).map((x: any) => ({ cidade: x.k[0], pct_seguidores: pctOf(x.v, r.audience.total || 0) })),
            },
          };
        }
      } catch {}
      const sum = (k: string) => posts.reduce((t: number, p: any) => t + (Number(p[k]) || 0), 0);
      const alc = sum("reach");
      // envios pesam o dobro: é o sinal que leva o post a quem não segue
      const sinal = (p: any) => (p.compart_por_alcance_pct ?? -1) * 2 + (p.salvos_por_alcance_pct ?? 0);
      const destaques = posts.filter((p: any) => p.reach).sort((a: any, b: any) => sinal(b) - sinal(a)).slice(0, 5)
        .map((p: any) => ({ permalink: p.permalink, media_type: p.media_type, posted_at: p.posted_at, compart_por_alcance_pct: p.compart_por_alcance_pct, curtidas_por_alcance_pct: p.curtidas_por_alcance_pct, salvos_por_alcance_pct: p.salvos_por_alcance_pct, plays: p.plays, tempo_medio_assistido_s: p.tempo_medio_assistido_s, pilar: p.pilar }));
      return {
        perfil: acc, periodo_dias: dias, quantidade: posts.length,
        ...(await (async () => {
          // posts vêm da última sincronização; o agendador sincroniza 1x por dia, mas avisa se estiver velha
          const { data: s } = await ctx.sb.from("ig_accounts").select("last_synced_at").eq("id", a.perfil_id).maybeSingle();
          const em = s?.last_synced_at || null;
          const velha = !em || Date.now() - new Date(em).getTime() > 36 * 3600e3;
          return { posts_sincronizados_em: em, ...(velha ? { aviso_sincronizacao: "Os posts não são sincronizados há mais de 36 h: números de posts recentes podem faltar. Peça para sincronizar no Desempenho do HUB antes de concluir." } : {}) };
        })()),
        totais: { alcance: alc, curtidas: sum("like_count"), comentarios: sum("comments_count"), salvamentos: sum("saved"), compartilhamentos: sum("shares"), plays: sum("plays") },
        taxas_por_alcance_pct: alc ? { compartilhamentos: Math.round((sum("shares") / alc) * 10000) / 100, curtidas: Math.round((sum("like_count") / alc) * 10000) / 100, salvamentos: Math.round((sum("saved") / alc) * 10000) / 100, views: Math.round((sum("plays") / alc) * 10000) / 100 } : null,
        metas: await (async () => {
          const { data: b } = await ctx.sb.from("ig_accounts").select("briefing, client_id").eq("id", a.perfil_id).maybeSingle();
          const { data: c } = b?.client_id ? await ctx.sb.from("ag_clients").select("modelo").eq("id", b.client_id).maybeSingle() : { data: null as any };
          const brutos = (data || []) as any[];
          return compararMetas(metasDoPerfil(b?.briefing, modeloDoPerfil(b?.briefing, c?.modelo)), brutos, conta?.resultados);
        })(),
        destaques_por_compart_e_salvos: destaques,
        por_formato: grupo((p) => p.media_type),
        por_pilar: grupo((p) => p.pilar),
        por_funcao: (() => {
          // posts com função marcada contra a média do perfil no período (envios e salvamentos por alcance)
          const base = { compart_por_alcance_pct: media(posts.map((p: any) => p.compart_por_alcance_pct)), salvos_por_alcance_pct: media(posts.map((p: any) => p.salvos_por_alcance_pct)) };
          const dif = (x: number | null, b: number | null) => (x != null && b ? Math.round(((x - b) / b) * 1000) / 10 : null);
          // cada função na sua métrica (método de conteúdo da VINCIT): principal e apoio contra a média do perfil
          const naMetrica = (k: string | null, ps: any[]) => {
            if (!k) return null;
            const doGrupo = media(ps.map((p: any) => p[k])), doPerfil = media(posts.map((p: any) => p[k]));
            return { metrica: METRICA_NOME[k as keyof typeof METRICA_NOME], valor: doGrupo, media_do_perfil: doPerfil, vs_media_pct: dif(doGrupo, doPerfil) };
          };
          const grupos = grupo((p) => p.funcao).map((g) => {
            const def = FUNCOES.find((x) => x.k === g.grupo);
            const ps = posts.filter((p: any) => p.funcao === g.grupo);
            return {
              ...g, funcao: funcaoLabel(g.grupo) || g.grupo, envios_vs_media_pct: dif(g.compart_por_alcance_pct, base.compart_por_alcance_pct), salvos_vs_media_pct: dif(g.salvos_por_alcance_pct, base.salvos_por_alcance_pct),
              le_por: def?.metrica || null,
              metrica_principal: def?.principal ? naMetrica(def.principal, ps) : { metrica: "cliques no link e direct", leitura: "Não existe por post: compare conta.resultados.profile_links_taps com o período anterior e as conversas do período." },
              metrica_apoio: naMetrica(def?.apoio || null, ps),
            };
          });
          const com = posts.filter((p: any) => p.funcao);
          return {
            media_do_perfil: base,
            com_funcao: com.length ? { posts: com.length, compart_por_alcance_pct: media(com.map((p: any) => p.compart_por_alcance_pct)), salvos_por_alcance_pct: media(com.map((p: any) => p.salvos_por_alcance_pct)) } : null,
            grupos,
            aviso: com.length ? undefined : "Nenhum post do período veio de card com função marcada. A função só entra na conta quando o post do card tem o link do post (ou foi agendado pelo HUB).",
          };
        })(),
        busca: await (async () => {
          // ficha de Busca e SEO: posts com um termo da ficha na legenda contra os sem termo
          const { data: fi } = await ctx.sb.from("seo_fichas").select("termos").eq("account_id", a.perfil_id).maybeSingle();
          const termos = principais(fi || { termos: [] }).map((t) => t.termo);
          if (!termos.length) return { aviso: "Perfil sem ficha de Busca e SEO. Monte com ler_seo e salvar_seo." };
          const n = (x: any) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          const brutos = (data || []) as any[];
          const comT = posts.filter((_: any, i: number) => termos.some((t) => n(brutos[i]?.caption).includes(n(t))));
          const semT = posts.filter((_: any, i: number) => !termos.some((t) => n(brutos[i]?.caption).includes(n(t))));
          const resumo = (ps: any[]) => (ps.length ? { posts: ps.length, alcance_medio: media(ps.map((p) => p.reach)), compart_por_alcance_pct: media(ps.map((p) => p.compart_por_alcance_pct)), salvos_por_alcance_pct: media(ps.map((p) => p.salvos_por_alcance_pct)), views_por_alcance_pct: media(ps.map((p) => p.views_por_alcance_pct)) } : null);
          return { termos_da_ficha: termos.slice(0, 10), com_termo_na_legenda: resumo(comT), sem_termo: resumo(semT), leitura: "Compare alcance e views por alcance: termo na legenda e no gancho ajuda o post a aparecer na busca do Instagram e do Google para quem não segue. Poucos posts = hipótese." };
        })(),
        teste_de_gancho: await (async () => {
          const { data: tg } = await ctx.sb.from("content_ideas").select("id, title, hook, ganchos_teste").eq("account_id", a.perfil_id).neq("ganchos_teste", "[]").is("archived_at", null).limit(20);
          if (!tg?.length) return undefined;
          const code = (u?: string | null) => String(u || "").match(/\/(?:reel|p|tv)\/([^/?#]+)/)?.[1] || null;
          const porCodigo = new Map(posts.map((p: any) => [code(p.permalink), p]));
          return tg.map((c: any) => ({
            card_id: c.id, titulo: c.title, gancho_atual: c.hook,
            ganchos: (c.ganchos_teste || []).map((g: any) => {
              const p: any = porCodigo.get(code(g.post_url));
              return { tipo: g.tipo, texto: g.texto, post_url: g.post_url || null, compart_por_alcance_pct: p?.compart_por_alcance_pct ?? null, salvos_por_alcance_pct: p?.salvos_por_alcance_pct ?? null, alcance: p?.reach ?? null, tempo_medio_assistido_s: p?.tempo_medio_assistido_s ?? null, sem_dados: p ? undefined : (g.post_url ? "post fora do período ou não sincronizado" : "sem link do Trial Reel") };
            }),
          }));
        })(),
        cards_sem_post: await (async () => {
          // cards com data no período que já passou e sem post ligado: sem o link, função, gancho e constelação não entram na conta
          const hoje = today();
          const { data: cs } = await ctx.sb.from("content_ideas").select("id, title, planned_for, format, funcao, post_url, ig_media_id, is_ad, content_statuses(name, stage)")
            .eq("account_id", a.perfil_id).is("archived_at", null).is("ig_media_id", null).or("is_ad.is.null,is_ad.eq.false")
            .gte("planned_for", since.slice(0, 10)).lt("planned_for", hoje).order("planned_for").limit(60);
          const brutos = (data || []) as any[];
          const usados = new Set([...cardDe.keys()]);
          const lista = (cs || []).filter((c: any) => !["ideia", "pauta"].includes(c.content_statuses?.stage)).map((c: any) => {
            // sugestão: post do mesmo dia (ou do dia seguinte) que ainda não está ligado a nenhum card
            const sug = brutos.filter((p: any) => !usados.has(p.ig_media_id) && p.posted_at && [c.planned_for, addDays(c.planned_for, 1)].includes(new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(p.posted_at))))
              .map((p: any) => ({ link: p.permalink, data: p.posted_at?.slice(0, 10), tipo: p.media_type, legenda: clip(p.caption, 80) }));
            return { conteudo_id: c.id, titulo: c.title, data: c.planned_for, formato: c.format, funcao: c.funcao || null, status: c.content_statuses?.name || null, link_colado: c.post_url || null, posts_do_dia: sug.length ? sug.slice(0, 3) : undefined };
          });
          return lista.length ? { quantidade: lista.length, cards: lista, como_ligar: "Confirme com a pessoa qual post é de cada card e chame ligar_post(conteudo_id, link). Card com link colado e sem post achado: sincronize o perfil no Desempenho do HUB." } : undefined;
        })(),
        tempo_medio_assistido_reels_s: media(posts.map((p: any) => p.tempo_medio_assistido_s)),
        conta,
        posts,
        aviso: posts.length ? undefined : "Sem posts sincronizados nesse período. Sincronize o perfil no HUB (Desempenho) antes de analisar.",
      };
    },
  },
  {
    name: "resumo_do_hub",
    title: "Resumo do HUB",
    description: "Números do momento: tarefas de hoje, conteúdos previstos para os próximos 7 dias, ideias no Quadro de produção e os últimos itens enviados.",
    inputSchema: { type: "object", properties: {} },
    readOnly: true,
    run: async (ctx) => {
      const d = today(), w = addDays(d, 7);
      const [t, sem, ideias, ult] = await Promise.all([
        ctx.sb.from("ag_tasks").select("id", { count: "exact", head: true }).eq("done", false).lte("due_date", d),
        ctx.sb.from("content_ideas").select("id", { count: "exact", head: true }).is("archived_at", null).gte("planned_for", d).lte("planned_for", w),
        ctx.sb.from("content_ideas").select("id", { count: "exact", head: true }).is("archived_at", null),
        ctx.sb.from("content_ideas").select("id, title, kind, format, planned_for, created_at, account_id, ig_accounts(username), content_statuses(name)").is("archived_at", null).order("created_at", { ascending: false }).limit(8),
      ]);
      return {
        hoje: d,
        tarefas_hoje_ou_atrasadas: t.count ?? 0,
        conteudos_proximos_7_dias: sem.count ?? 0,
        conteudos_no_quadro: ideias.count ?? 0,
        ultimos: (ult.data || []).map((x: any) => ({ id: x.id, titulo: x.title, tipo: x.kind, formato: x.format, data: x.planned_for, criado_em: x.created_at, perfil: x.ig_accounts?.username || null, status: x.content_statuses?.name || null })),
      };
    },
  },
  {
    name: "listar_conteudos",
    title: "Listar conteúdos do quadro",
    description: "Lista os conteúdos do Quadro de produção (mais recentes primeiro), com filtro opcional por perfil. Com completo = true, cada card traz também roteiro, legenda, CTA, hashtags, horário, link do post publicado e se o post está ligado (para revisar grafia, regras duras e fecho, e para medir).",
    inputSchema: { type: "object", properties: { perfil_id: accountId, completo: { type: "boolean", default: false, description: "Traz roteiro, legenda, CTA, hashtags e link do post de cada card (use com limite menor)" }, limite: { type: "integer", minimum: 1, maximum: 50, default: 20 }, de: { type: "string", description: "Só conteúdos com data a partir deste dia (AAAA-MM-DD). Opcional; com de/ate a lista vem em ordem de data." }, ate: { type: "string", description: "Só conteúdos com data até este dia (AAAA-MM-DD). Opcional." } } },
    readOnly: true,
    needs: "creator",
    run: async (ctx, a) => {
      const periodo = Boolean(a.de || a.ate);
      let q = ctx.sb.from("content_ideas").select("id, title, kind, format, pillar, funcao, termo_busca, ganchos_teste, hook, body, caption, hashtags, publish_time, post_url, ig_media_id, planned_for, created_at, content_statuses(name, stage)").is("archived_at", null).order(periodo ? "planned_for" : "created_at", { ascending: periodo }).limit(Math.min(50, Number(a.limite) || 20));
      if (a.perfil_id) q = q.eq("account_id", a.perfil_id);
      if (a.de) q = q.gte("planned_for", a.de);
      if (a.ate) q = q.lte("planned_for", a.ate);
      const { data, error } = await q;
      if (error) fail(error.message);
      const extra = (x: any) => !a.completo ? {} : {
        roteiro: clip(roteiroDo(x.body), 6000), legenda: x.caption || legendaDo(x.body), cta: ctaDo(x.body), hashtags: x.hashtags || null, horario: x.publish_time || null,
        post_url: x.post_url || null, post_ligado: !!x.ig_media_id, lacunas: lacunasDe(x.body).length ? lacunasDe(x.body) : undefined,
      };
      return { conteudos: (data || []).map((x: any) => ({ id: x.id, titulo: x.title, tipo: x.kind, formato: x.format, pilar: x.pillar, anel: anelDo(x.body), funcao: x.funcao || null, termo_busca: x.termo_busca || undefined, ganchos_teste: (x.ganchos_teste || []).length ? x.ganchos_teste : undefined, gancho: x.hook, data: x.planned_for, status: x.content_statuses?.name || null, criado_em: x.created_at, ...extra(x) })) };
    },
  },
  {
    name: "enviar_campanha",
    title: "Enviar campanha ao Quadro",
    description: "Grava uma campanha (série de posts com data) no Quadro de produção do CREATOR (também aparece na vista Calendário). Cada post vira um card com gancho, roteiro, legenda e CTA. Todo post leva uma função só (funcao) e o mix cobre as 5; a ideia mais forte de Reels pode levar ganchos_teste (5 ganchos para Trial Reels).",
    inputSchema: {
      type: "object",
      required: ["nome", "posts"],
      properties: {
        perfil_id: accountId,
        nome: { type: "string", description: "Nome da campanha" },
        objetivo: { type: "string" },
        posts: {
          type: "array", minItems: 1, maxItems: 60,
          items: {
            type: "object", required: ["titulo"],
            properties: { titulo: { type: "string" }, data: date, formato: { type: "string", enum: ["Reels", "Carrossel", "Stories", "Foto", "YouTube", "Live"] }, pilar: { type: "string" }, anel: { type: "string", enum: ["nucleo", "pessoas", "temas", "fontes"], description: "Anel da constelação de pauta: nucleo (produto e cliente ideal), pessoas (quem vive com ele), temas (assuntos maiores que o produto) ou fontes (notícia, famoso, data, acontecimento). Opcional." }, funcao: funcaoProp, termo_busca: termoProp, gancho: { type: "string" }, ganchos_teste: ganchosProp, roteiro: { type: "string" }, legenda: { type: "string" }, cta: { type: "string" } },
          },
        },
      },
    },
    needs: "creator:planejador",
    run: async (ctx, a) => {
      await account(ctx, a.perfil_id);
      const posts: any[] = Array.isArray(a.posts) ? a.posts.slice(0, 60) : [];
      if (!posts.length) fail("Envie ao menos um post.");
      const status_id = await statusFor(ctx, "pauta") || await statusFor(ctx, "ideia");
      const rows = posts.map((p) => ({
        account_id: a.perfil_id || null, kind: "plano", status: "backlog", status_id,
        title: clip(p.titulo, 120) || "Post", format: p.formato || null, planned_for: p.data || null, pillar: clip(p.pilar || a.nome, 80), hook: clip(p.gancho, 300),
        body: `**Campanha:** ${a.nome}${a.objetivo ? ` · **Objetivo:** ${a.objetivo}` : ""}${ANEIS.includes(p.anel) ? ` · **Constelação:** ${p.anel}` : ""}\n\n**Gancho:** ${p.gancho || "-"}\n\n**Roteiro:**\n${p.roteiro || "-"}\n\n**Legenda:**\n${p.legenda || "-"}\n\n**CTA:** ${p.cta || "-"}\n\n_${ORIGIN}_`,
        caption: p.legenda || null, ...funcaoCampos(p),
      }));
      const { data, error } = await ctx.sb.from("content_ideas").insert(rows).select("id");
      if (error) fail(error.message);
      return { ok: true, criados: data?.length || 0, onde: "CREATOR › Quadro de produção", ids: (data || []).map((x: any) => x.id) };
    },
  },
  {
    name: "enviar_roteiro",
    title: "Enviar roteiro",
    description: "Grava um roteiro de vídeo no Quadro de produção, na etapa Roteiro (gancho, cenas, legenda). Para vídeo (Reels, Stories, YouTube, Live) mande as cenas em 'cenas': cada plano com a fala, a direção de gravação (plano, câmera e estilo da cena) e o B-roll em campos separados. O HUB monta a tabela do roteiro, o teleprompter (só as falas) e a folha do roteiro técnico do set. Com conteudo_id, completa um card que já existe (por exemplo, um post da campanha) e o move para Roteiro, sem criar card novo; a folha técnica desse card é refeita com as cenas novas.",
    inputSchema: {
      type: "object", required: ["titulo"],
      properties: { conteudo_id: { type: "string", description: "id de um card do Quadro (de listar_conteudos) para completar em vez de criar outro. Opcional." }, perfil_id: accountId, titulo: { type: "string" }, formato: { type: "string", enum: ["Reels", "Carrossel", "Stories", "Foto", "YouTube", "Live"] }, gancho: { type: "string" },
        cenas: {
          type: "array", maxItems: 40, description: "Vídeo: um item por plano, na ordem da montagem. Fala, direção e B-roll nunca se misturam.",
          items: { type: "object", properties: {
            tempo: { type: "string", description: "ex.: 0–3s" },
            etapa: { type: "string", description: "Gancho, Desenvolvimento, Prova, CTA ou Fechamento" },
            fala: { type: "string", description: "só o que a pessoa diz em voz alta (vai para o teleprompter). Vazio quando o plano é só imagem" },
            plano: { type: "string", description: "enquadramento: Close, Médio · olho, Médio fechado, Detalhe, Plano aberto, Top shot, POV…" },
            camera: { type: "string", description: "movimento: Fixa (tripé), Na mão, leve, Push-in lento, Pull-out, Acompanha a ação, Gimbal…" },
            direcao: { type: "string", description: "estilo da cena que se grava junto da fala: quem, onde, ação, olhar, tom. Sem repetir a fala" },
            broll: { type: "string", description: "imagens de apoio para gravar à parte, sem fala, que cobrem este trecho na edição. Vazio se não tiver" },
            texto_tela: { type: "string", description: "texto que aparece na tela, se houver" },
          } },
        },
        roteiro: { type: "string", description: "Para carrossel, foto ou texto: o conteúdo slide a slide. Em vídeo, prefira 'cenas'; se mandar roteiro de vídeo aqui, use a tabela: " + FORMATO_ROTEIRO }, legenda: { type: "string", description: "Legenda sem as hashtags (vão em 'hashtags'). Não use em anúncio: o texto do anúncio vai em 'anuncio.texto'" },
        hashtags: { type: "string", description: "Até 5 hashtags separadas por espaço, de acordo com o conteúdo. Não use em anúncio" },
        horario: { type: "string", description: "Horário sugerido de publicação, HH:MM (veja horarios_mais_online em ler_desempenho e o formato). Não use em anúncio" },
        direcao_editor: { type: "string", description: "Direção para o editor: ritmo, cortes, legenda na tela, trilha, zooms e onde entra cada B-roll. O Editor do HUB abre com ela no pedido" },
        direcao_motion: { type: "string", description: "Pedido para o Motion, se a peça precisar: o que animar, duração e em que momento entra. Vazio se não precisar" },
        anuncio: { type: "object", description: "Só quando a peça for anúncio (segue as regras de anúncio, não as de conteúdo).", properties: { objetivo: { type: "string", description: "Mensagens no WhatsApp, Vendas no site, Tráfego para o perfil ou Reconhecimento" }, publico: { type: "string" }, oferta: { type: "string", description: "oferta e motivo, com prazo" }, botao: { type: "string", description: "Enviar mensagem, Comprar agora, Saiba mais, Ver mais ou Cadastre-se" }, ganchos: { type: "string", description: "3 variações de gancho, uma por linha" }, texto: { type: "string", description: "texto principal, até 125 caracteres antes do 'mais'" }, titulo: { type: "string", description: "até 40 caracteres" } } },
        data: date, pilar: { type: "string" }, anel: { type: "string", enum: ["nucleo", "pessoas", "temas", "fontes"], description: "Anel da constelação de pauta: nucleo (produto e cliente ideal), pessoas (quem vive com ele), temas (assuntos maiores que o produto) ou fontes (notícia, famoso, data, acontecimento). Opcional." }, funcao: funcaoProp, termo_busca: termoProp, ganchos_teste: ganchosProp, estilo: { type: "string", description: "Estilo de edição sugerido, número do catálogo '01' a '12' (veja catalogo_de_estilos em listar_edicoes_premiere). O Editor do HUB já abre com ele" },
        referencia: { type: "string", description: "Referência do vídeo para a pré-edição: link de um Reel real (do próprio perfil ou de outro) ou descrição do ritmo e da linguagem. Só cite link que existe; se não tiver, deixe vazio e diga à pessoa" } },
    },
    needs: "creator:producao",
    run: async (ctx, a) => {
      await account(ctx, a.perfil_id);
      const status_id = await statusFor(ctx, "roteiro");
      const est = estiloByNum(a.estilo);
      const cenas: any[] = Array.isArray(a.cenas) ? a.cenas.slice(0, 40) : [];
      if (!cenas.length && !a.roteiro) fail("Mande as cenas (vídeo) ou o roteiro (carrossel, foto).");
      const roteiro = cenas.length ? tabelaRoteiro(cenas) : a.roteiro;
      // o que o post precisa para ir ao ar e a direção de quem edita e anima
      const extras = { ...camposDoCard(a), ...funcaoCampos(a) };
      const body = `${a.gancho ? `**Gancho:** ${a.gancho}\n\n` : ""}**Roteiro:**\n${roteiro}${a.legenda ? `\n\n**Legenda:**\n${a.legenda}` : ""}${est ? `\n\n**Estilo de edição:** ${est.num} · ${est.nome}` : ""}\n\n_${ORIGIN}_`;
      if (a.conteudo_id) {
        const { data: atual } = await ctx.sb.from("content_ideas").select("id, account_id, format, planned_for, pillar, hook").eq("id", a.conteudo_id).maybeSingle();
        if (!atual) fail("Card não encontrado. Use listar_conteudos para ver os ids.");
        const ref = await comReferencia(ctx, a.conteudo_id, a.referencia);
        const patch: Record<string, any> = {
          ...ref,
          title: clip(a.titulo, 120), body, kind: "copy",
          format: a.formato || atual!.format || "Reels", hook: clip(a.gancho, 300) || atual!.hook,
          planned_for: a.data || atual!.planned_for, pillar: clip(a.pilar, 80) || atual!.pillar,
        };
        if (a.legenda) patch.caption = a.legenda;
        Object.assign(patch, extras);
        if (a.perfil_id) patch.account_id = a.perfil_id;
        if (status_id) patch.status_id = status_id;
        const { error } = await ctx.sb.from("content_ideas").update(patch).eq("id", a.conteudo_id);
        if (error) fail(error.message);
        const folha = await refazerFolha(ctx, a.conteudo_id, roteiro);
        return { ok: true, id: a.conteudo_id, atualizado: true, planos: folha, onde: "CREATOR › Quadro de produção (etapa Roteiro)" };
      }
      const { data, error } = await ctx.sb.from("content_ideas").insert({
        account_id: a.perfil_id || null, kind: "copy", status_id, title: clip(a.titulo, 120), format: a.formato || "Reels", hook: clip(a.gancho, 300), planned_for: a.data || null, pillar: clip(a.pilar, 80),
        body, caption: a.legenda || null, ...extras, ...(await comReferencia(ctx, null, a.referencia)),
      }).select("id").single();
      if (error) fail(error.message);
      const folha = data?.id ? await refazerFolha(ctx, data.id, roteiro) : 0;
      return { ok: true, id: data?.id, planos: folha, onde: "CREATOR › Quadro de produção (etapa Roteiro)" };
    },
  },
  {
    name: "enviar_ideias",
    title: "Enviar ideias",
    description: "Grava uma lista de ideias de conteúdo no Quadro de produção, na etapa Ideia.",
    inputSchema: {
      type: "object", required: ["ideias"],
      properties: { perfil_id: accountId, ideias: { type: "array", minItems: 1, maxItems: 30, items: { type: "object", required: ["titulo"], properties: { titulo: { type: "string" }, formato: { type: "string" }, funcao: funcaoProp, termo_busca: termoProp, descricao: { type: "string" }, gancho: { type: "string" }, ganchos_teste: ganchosProp } } } },
    },
    needs: "creator:producao",
    run: async (ctx, a) => {
      await account(ctx, a.perfil_id);
      const list: any[] = Array.isArray(a.ideias) ? a.ideias.slice(0, 30) : [];
      if (!list.length) fail("Envie ao menos uma ideia.");
      const status_id = await statusFor(ctx, "ideia");
      const { data, error } = await ctx.sb.from("content_ideas").insert(list.map((i) => ({
        account_id: a.perfil_id || null, kind: "ideia", status_id, title: clip(i.titulo, 200), format: i.formato || null, hook: clip(i.gancho, 300),
        body: `${i.descricao || ""}\n\n_${ORIGIN}_`.trim(), ...funcaoCampos(i),
      }))).select("id");
      if (error) fail(error.message);
      return { ok: true, criados: data?.length || 0, onde: "CREATOR › Quadro de produção (etapa Ideia)" };
    },
  },
  {
    name: "salvar_analise",
    title: "Salvar análise",
    description: "Salva uma análise (diagnóstico) de um perfil no HUB, junto dos diagnósticos do Desempenho. Baseie-se em ler_desempenho; não invente números.",
    inputSchema: { type: "object", required: ["perfil_id", "texto"], properties: { perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" }, titulo: { type: "string" }, texto: { type: "string", description: "Análise em Markdown" } } },
    needs: "creator:desempenho",
    run: async (ctx, a) => {
      const acc: any = await account(ctx, a.perfil_id);
      const title = clip(a.titulo, 150) || `Análise @${acc?.username} · ${new Date().toLocaleDateString("pt-BR", { timeZone: TZ })}`;
      const { data, error } = await ctx.sb.from("content_ideas").insert({ account_id: a.perfil_id, kind: "diagnostico", title, body: `${a.texto}\n\n_${ORIGIN}_` }).select("id").single();
      if (error) fail(error.message);
      return { ok: true, id: data?.id, onde: "CREATOR › Perfis & marca (desempenho do perfil)" };
    },
  },
  {
    name: "ler_analises",
    title: "Ler análises salvas",
    description: "Lê de volta as análises salvas de um perfil (salvar_analise), como a \"Constelação de pauta\" do Plano do mês, os fechamentos e diagnósticos anteriores. Use antes de planejar o mês ou de fechar, para partir do que já foi decidido em vez de refazer.",
    inputSchema: { type: "object", required: ["perfil_id"], properties: { perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" }, busca: { type: "string", description: "Parte do título (ex.: Constelação). Opcional" }, limite: { type: "integer", minimum: 1, maximum: 20, default: 5 } } },
    readOnly: true,
    needs: "creator",
    run: async (ctx, a) => {
      const acc: any = await account(ctx, a.perfil_id);
      let q = ctx.sb.from("content_ideas").select("id, title, body, created_at").eq("account_id", a.perfil_id).eq("kind", "diagnostico").is("archived_at", null).order("created_at", { ascending: false }).limit(Math.min(20, Math.max(1, Number(a.limite) || 5)));
      if (a.busca) q = q.ilike("title", `%${String(a.busca).replace(/[%_,()]/g, " ").trim().slice(0, 60)}%`);
      const { data, error } = await q;
      if (error) fail(error.message);
      const analises = (data || []).map((x: any) => ({ id: x.id, titulo: x.title, salva_em: x.created_at, texto: clip(String(x.body || "").replace(new RegExp(`\\n*_${ORIGIN}_\\s*$`), ""), 12000) }));
      return { perfil: `@${acc?.username}`, quantidade: analises.length, analises, aviso: analises.length ? undefined : "Nenhuma análise salva com esse filtro." };
    },
  },
  {
    name: "ligar_post",
    title: "Ligar post publicado ao card",
    description: "Liga o post publicado no Instagram ao card do Quadro: grava o link e acha o post entre os sincronizados do perfil, para que a função, o anel e o teste de gancho entrem na análise. Com gancho_tipo, grava o link como o Trial Reel daquele gancho do teste. Use os cards de cards_sem_post (ler_desempenho) e confirme com a pessoa qual post é de cada card antes de ligar.",
    inputSchema: { type: "object", required: ["conteudo_id", "link"], properties: { conteudo_id: { type: "string", description: "id do card (de listar_conteudos ou cards_sem_post)" }, link: { type: "string", description: "link do post no Instagram (instagram.com/p/… ou /reel/…)" }, gancho_tipo: { type: "string", enum: TODOS_GANCHOS.map((g) => g.k), description: "Só para Trial Reel do teste de gancho: o tipo do gancho que este post testou" } } },
    needs: "creator",
    run: async (ctx, a) => {
      const code = codigoPost(a.link);
      if (!code) fail("Link inválido. Mande o link do post, por exemplo instagram.com/reel/…");
      const { data: card } = await ctx.sb.from("content_ideas").select("id, title, account_id, ganchos_teste, ig_media_id").eq("id", a.conteudo_id).maybeSingle();
      if (!card) fail("Card não encontrado. Use listar_conteudos para ver os ids.");
      const link = String(a.link).trim().slice(0, 300);
      let q = ctx.sb.from("ig_posts").select("ig_media_id, account_id, permalink, posted_at, media_type").ilike("permalink", `%/${code}%`).limit(5);
      if (card!.account_id) q = q.eq("account_id", card!.account_id);
      const { data: achados } = await q;
      const post: any = (achados || []).find((p: any) => codigoPost(p.permalink) === code) || null;
      if (a.gancho_tipo) {
        const lista: any[] = Array.isArray(card!.ganchos_teste) ? card!.ganchos_teste : [];
        if (!lista.some((g) => g.tipo === a.gancho_tipo)) fail(`O card não tem o gancho "${a.gancho_tipo}" no teste. Ganchos do card: ${lista.map((g) => g.tipo).join(", ") || "nenhum"}.`);
        const { error } = await ctx.sb.from("content_ideas").update({ ganchos_teste: lista.map((g) => (g.tipo === a.gancho_tipo ? { ...g, post_url: link } : g)) }).eq("id", card!.id);
        if (error) fail(error.message);
        return { ok: true, card: card!.title, gancho: a.gancho_tipo, post_achado: !!post, aviso: post ? undefined : "Link gravado, mas o post ainda não está entre os sincronizados: os números entram depois da próxima sincronização (1x por dia ou pelo botão do Desempenho)." };
      }
      if (post) {
        // um post só pode estar ligado a um card: avisa se outro card já usa este post
        const { data: outro } = await ctx.sb.from("content_ideas").select("id, title").eq("ig_media_id", post.ig_media_id).neq("id", card!.id).maybeSingle();
        if (outro) fail(`Este post já está ligado ao card "${outro.title}" (${outro.id}). Confira qual card é o certo.`);
      }
      const { error } = await ctx.sb.from("content_ideas").update({ post_url: link, ig_media_id: post?.ig_media_id || null }).eq("id", card!.id);
      if (error) fail(error.message);
      return { ok: true, card: card!.title, post_ligado: !!post, post: post ? { data: post.posted_at?.slice(0, 10), tipo: post.media_type } : undefined, aviso: post ? undefined : "Link gravado, mas o post não está entre os sincronizados do perfil. Abra o card no HUB e salve (o HUB procura o post na Meta) ou sincronize no Desempenho." };
    },
  },
  {
    name: "pre_edicao",
    title: "Pré-edição do card",
    description: "Antes da gravação, confere se um card do Quadro está pronto para editar no padrão da marca: kit (área segura, animações, legenda, som), roteiro sem lacunas, referência e storyboard. Diz o que falta e onde completar. A referência pode ser gravada pelo enviar_roteiro (campo referencia).",
    inputSchema: { type: "object", required: ["conteudo_id"], properties: { conteudo_id: { type: "string", description: "id do card (de listar_conteudos)" }, kit_id: { type: "string", description: "kit de estilo a usar; sem ele, o kit mais recente do perfil do card" } } },
    readOnly: true,
    needs: "creator",
    run: async (ctx, a) => {
      const { data: ci } = await ctx.sb.from("content_ideas").select("id, title, account_id, body, tech_brief, format").eq("id", a.conteudo_id).maybeSingle();
      if (!ci) fail("Card não encontrado. Use listar_conteudos para ver os ids.");
      const kq = ctx.sb.from("av_style_kits").select("id, name, data, account_id").order("updated_at", { ascending: false }).limit(1);
      const kitQ = a.kit_id ? kq.eq("id", a.kit_id) : ci!.account_id ? kq.eq("account_id", ci!.account_id) : Promise.resolve({ data: [] as any[] });
      const [{ data: ks }, { data: shots }] = await Promise.all([kitQ, ctx.sb.from("av_shots").select("description").eq("content_id", ci!.id).order("position")]);
      const kit: any = ks?.[0] ? (await kitsComMarca(ctx.sb, [ks[0] as any]))[0] : null;
      const pe = preEdicao({ kit: kit?.data, kitId: kit?.id || null, conteudo: ci as any, decupagem: shots });
      return {
        card: ci!.title, formato: ci!.format, kit: kit ? { id: kit.id, nome: kit.name } : null, pronto: pe.ok,
        itens: pe.itens.map((i) => ({ item: i.nome, ok: i.ok, falta: i.ok ? undefined : i.falta, onde: i.ok ? undefined : HUB_URL + i.onde })),
        referencia: referenciaDe({ kit: kit?.data, conteudo: ci as any }),
        proximo_passo: pe.ok ? "Pronto para gravar e editar." : "Complete o que falta antes da gravação; a referência pode ir pelo enviar_roteiro (campo referencia).",
      };
    },
  },
  {
    name: "ler_comentarios",
    title: "Ler comentários do perfil",
    description: "Lê ao vivo, na Meta, os comentários dos posts mais recentes de um perfil (nada é guardado no HUB) e separa as perguntas que o perfil ainda não respondeu. Use para tirar pauta do que o público pergunta (Plano do mês) e para achar dúvidas de produto. Cite as perguntas como estão; não invente.",
    inputSchema: { type: "object", required: ["perfil_id"], properties: { perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" }, posts: { type: "integer", minimum: 1, maximum: 30, default: 15, description: "Quantos posts recentes com comentário ler" }, dias: { type: "integer", minimum: 7, maximum: 365, default: 90 } } },
    readOnly: true,
    needs: "creator",
    run: async (ctx, a) => {
      const acc: any = await account(ctx, a.perfil_id);
      const { data: full } = await ctx.sb.from("ig_accounts").select("ig_user_id").eq("id", a.perfil_id).maybeSingle();
      const token = full?.ig_user_id ? await igTokenForOwner(a.perfil_id, ctx.userId) : null;
      if (!token) fail("Este perfil não está conectado à Meta no HUB. Conecte o Instagram em Perfis & marca e tente de novo.");
      const dias = Math.min(365, Math.max(7, Number(a.dias) || 90));
      const { data: posts, error } = await ctx.sb.from("ig_posts").select("ig_media_id, permalink, caption, posted_at, comments_count")
        .eq("account_id", a.perfil_id).gt("comments_count", 0).gte("posted_at", new Date(Date.now() - dias * 864e5).toISOString())
        .order("posted_at", { ascending: false }).limit(Math.min(30, Math.max(1, Number(a.posts) || 15)));
      if (error) fail(error.message);
      const eu = String(acc?.username || "").toLowerCase();
      const pergunta = (t: string) => /\?/.test(t) || /^(como|qual|quais|quanto|quando|onde|tem |vocês|voces|serve|vende|entrega|aceita|posso|dá pra|da pra)/i.test(t.trim());
      const lidos = await Promise.all((posts || []).map(async (p: any) => {
        try {
          const j: any = await gget(`${p.ig_media_id}/comments`, { access_token: token as string, fields: "text,username,timestamp,like_count,replies{username}", limit: "50" });
          const cs = (j.data || []).filter((c: any) => String(c.username || "").toLowerCase() !== eu && String(c.text || "").trim());
          return {
            post: { permalink: p.permalink, data: p.posted_at?.slice(0, 10), legenda: clip(p.caption, 120) },
            comentarios: cs.map((c: any) => ({ texto: clip(c.text, 400), curtidas: c.like_count || 0, pergunta: pergunta(String(c.text)), respondido: (c.replies?.data || []).some((r: any) => String(r.username || "").toLowerCase() === eu) })),
          };
        } catch (e: any) { return { post: { permalink: p.permalink, data: p.posted_at?.slice(0, 10) }, comentarios: [], erro: String(e?.message || e).slice(0, 160) }; }
      }));
      const semResposta = lidos.flatMap((l: any) => l.comentarios.filter((c: any) => c.pergunta && !c.respondido).map((c: any) => ({ pergunta: c.texto, curtidas: c.curtidas, post: l.post.permalink })));
      return {
        perfil: `@${acc?.username}`, posts_lidos: lidos.length,
        perguntas_sem_resposta: semResposta.sort((x: any, y: any) => y.curtidas - x.curtidas).slice(0, 60),
        por_post: lidos.map((l: any) => ({ ...l, comentarios: l.comentarios.slice(0, 25) })),
        aviso: lidos.length ? undefined : "Nenhum post com comentário nesse período. Sincronize o perfil em Desempenho.",
      };
    },
  },
  {
    name: "registrar_aprendizado",
    title: "Registrar aprendizado",
    description: "Guarda no briefing do perfil (campo Aprendizados) uma regra que saiu de uma correção da pessoa ou dos números, para nunca repetir o erro. Toda IA do HUB e este conector passam a seguir. Uma regra por chamada, em 1 frase curta e acionável. Marque status: firme (correção da pessoa ou provada por 3+ posts) ou hipótese (padrão de 1 ou 2 posts, a reconferir). Quando vier dos números, mande prova com o post e o número real de ler_desempenho. Para subir uma hipótese a firme (ou trocar a prova), mande a mesma regra com o novo status: o registro antigo é substituído. Mostre a regra e confirme antes de chamar.",
    inputSchema: { type: "object", required: ["perfil_id", "regra"], properties: { perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" }, regra: { type: "string", description: "Ex.: Não reescrever um gancho que já foi aprovado." }, status: { type: "string", enum: ["firme", "hipotese"], default: "firme" }, prova: { type: "string", description: "Post e número real. Ex.: Reel de 12/11, 4,1% de envios por alcance (média 1,2%)" }, reconferir: { type: "string", description: "AAAA-MM-DD, só para hipótese (padrão: fim do mês seguinte)" } } },
    needs: "creator",
    run: async (ctx, a) => {
      const base = String(a.regra || "").replace(/\s+/g, " ").replace(/ · /g, ", ").trim().slice(0, 240);
      if (base.length < 5) fail("Escreva a regra numa frase.");
      const status = a.status === "hipotese" ? "hipotese" : "firme";
      const fimMesSeguinte = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 0)).toISOString().slice(0, 10); };
      const reconferir = /^\d{4}-\d{2}-\d{2}$/.test(String(a.reconferir || "")) ? String(a.reconferir) : fimMesSeguinte();
      const regra = escreverAprendizado({ regra: base, status, prova: String(a.prova || "").replace(/ · /g, ", ").slice(0, 160), reconferir });
      const { data: acc, error: e1 } = await ctx.sb.from("ig_accounts").select("id, username, briefing").eq("id", a.perfil_id).maybeSingle();
      if (e1) fail(e1.message);
      if (!acc) fail("Perfil não encontrado. Use listar_perfis para ver os ids dos seus perfis.");
      const b: any = acc!.briefing || {};
      const atuais: string[] = Array.isArray(b.aprendizados) ? b.aprendizados : [];
      const norm = (x: string) => x.split(" · ")[0].toLowerCase().replace(/[^\p{L}\d]+/gu, " ").trim();
      if (atuais.some((x) => x === regra)) return { ok: true, ja_existia: true, total: atuais.length };
      // mesma regra com outro status ou prova: substitui (hipótese que virou firme)
      const lista = [...atuais.filter((x) => norm(x) !== norm(base)), regra].slice(-80);
      const { error } = await ctx.sb.from("ig_accounts").update({ briefing: { ...b, aprendizados: lista }, briefing_updated_at: new Date().toISOString() }).eq("id", a.perfil_id);
      if (error) fail(error.message);
      return { ok: true, gravado: regra, total: lista.length, onde: "CREATOR › Perfis & marca › Briefing (Marca & estilo › Aprendizados)" };
    },
  },
  {
    name: "listar_pedidos_ia",
    title: "Pedidos de IA do HUB",
    description: "Lista os pedidos de IA que as telas do HUB deixaram para o Claude responder (diagnósticos, legendas, calendário, tendências, referências, propostas, decupagem…). Cada pedido traz as instruções (system) e o prompt completos. Responda cada um com responder_pedido_ia seguindo exatamente o formato pedido no prompt (muitos pedem só JSON). O resultado volta sozinho para a tela que pediu.",
    inputSchema: { type: "object", properties: { incluir_respondidos: { type: "boolean", default: false, description: "Inclui os já respondidos nas últimas 24 h" } } },
    readOnly: true,
    run: async (ctx, a) => {
      let q = ctx.sb.from("ai_requests").select("id, label, task, endpoint, status, system, prompt, web_search, max_tokens, created_at, account_id").order("created_at", { ascending: true }).limit(20);
      q = a.incluir_respondidos ? q.gte("created_at", new Date(Date.now() - 864e5).toISOString()) : q.in("status", ["pending", "running"]);
      const { data, error } = await q;
      if (error) fail(error.message);
      const pedidos = (data || []).map((r: any) => ({
        id: r.id, titulo: r.label || r.task || "Pedido de IA", tarefa: r.task, status: r.status, criado_em: r.created_at,
        precisa_pesquisa_web: !!r.web_search, max_tokens: r.max_tokens, instrucoes: r.system, prompt: r.prompt,
      }));
      return { quantidade: pedidos.length, pedidos, como_responder: "Escreva a resposta como se fosse a IA do HUB (instrucoes = system, prompt = mensagem do usuário) e envie o texto puro com responder_pedido_ia. Quando o prompt pede JSON, responda só o JSON." };
    },
  },
  {
    name: "responder_pedido_ia",
    title: "Responder pedido de IA",
    description: "Envia a resposta do Claude para um pedido de IA do HUB (id de listar_pedidos_ia). A tela que fez o pedido recebe o resultado e grava como antes.",
    inputSchema: { type: "object", required: ["id", "texto"], properties: { id: { type: "string" }, texto: { type: "string", description: "Resposta completa, no formato pedido pelo prompt" } } },
    run: async (ctx, a) => {
      const { error } = await ctx.sb.rpc("ai_request_answer", { p_id: a.id, p_text: String(a.texto || "") });
      if (error) fail(error.message);
      return { ok: true, id: a.id, aviso: "Respondido. A tela do HUB que fez o pedido mostra o resultado em alguns segundos (se ainda estiver aberta)." };
    },
  },
  {
    name: "recusar_pedido_ia",
    title: "Recusar pedido de IA",
    description: "Marca um pedido de IA do HUB como não atendido, com o motivo (ex.: faltam dados). A tela mostra o motivo como erro.",
    inputSchema: { type: "object", required: ["id", "motivo"], properties: { id: { type: "string" }, motivo: { type: "string" } } },
    run: async (ctx, a) => {
      const { error } = await ctx.sb.rpc("ai_request_fail", { p_id: a.id, p_error: String(a.motivo || "") });
      if (error) fail(error.message);
      return { ok: true, id: a.id };
    },
  },
  {
    name: "listar_edicoes_premiere",
    title: "Edições esperando plano (Premiere e Editor do HUB)",
    description: "Lista as edições que o plugin VINCIT HUB do Premiere ou o Editor do HUB (projeto \"Editor do HUB\") mandaram para o Claude: clipes da timeline, transcrição com tempos, o pedido do editor, o roteiro e a decupagem do conteúdo e o kit de estilo. Monte o plano de edição e envie com enviar_plano_edicao. Os tempos são em segundos da sequência.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "id de uma edição específica (opcional)" }, incluir_aplicadas: { type: "boolean", default: false } } },
    readOnly: true,
    needs: "audiovisual:premiere",
    run: async (ctx, a) => {
      let q = ctx.sb.from("av_edit_sessions").select("id, content_id, kit_id, project_name, sequence_name, fps, duration_sec, timeline, transcript, request, status, plan_note, created_at").order("created_at", { ascending: false }).limit(5);
      if (a.id) q = q.eq("id", a.id);
      else if (!a.incluir_aplicadas) q = q.eq("status", "aguardando_plano");
      const { data, error } = await q;
      if (error) fail(error.message);
      const out = [];
      for (const s of data || []) {
        const [{ data: ci }, { data: shots }, { data: kit }] = await Promise.all([
          s.content_id ? ctx.sb.from("content_ideas").select("id, title, hook, body, format, editor_brief, motion_brief, is_ad, ad_brief, tech_brief").eq("id", s.content_id).maybeSingle() : Promise.resolve({ data: null }),
          s.content_id ? ctx.sb.from("av_shots").select("position, description, framing, audio").eq("content_id", s.content_id).order("position") : Promise.resolve({ data: [] }),
          s.kit_id ? ctx.sb.from("av_style_kits").select("id, name, data").eq("id", s.kit_id).maybeSingle().then(async (r: any) => ({ data: r.data ? (await kitsComMarca(ctx.sb, [r.data]))[0] : null })) : Promise.resolve({ data: null }),
        ]);
        out.push({
          id: s.id, status: s.status, projeto: s.project_name, sequencia: s.sequence_name, fps: s.fps, duracao_s: s.duration_sec,
          pedido_do_editor: s.request, clipes: s.timeline, transcricao: s.transcript,
          conteudo: ci ? { titulo: ci.title, gancho: ci.hook, formato: ci.format, roteiro: clip(ci.body, 6000), direcao_editor: ci.editor_brief || null, direcao_motion: ci.motion_brief || null, anuncio: ci.is_ad ? { ...(ci.ad_brief || {}), regras: AD_RULES_TEXT } : null } : null,
          decupagem: shots || [], kit_de_estilo: kit,
          referencia: referenciaDe({ kit: kit?.data, conteudo: ci }),
          pre_edicao: (() => { const pe = preEdicao({ kit: kit?.data, kitId: s.kit_id, conteudo: ci, decupagem: shots }); return { ok: pe.ok, faltam: pe.faltam }; })(),
        });
      }
      return {
        quantidade: out.length, edicoes: out,
        formato_do_plano: {
          resumo: "1 a 3 frases sobre a edição proposta",
          brief: `obrigatório: o brief da edição (8 partes, tipo 'edicao'), escrito antes do plano. brief.cenas é o storyboard em blocos de até ${BLOCO_MAX_S} s cobrindo o vídeo inteiro (cada bloco com o_que, fala, texto, movimento); monte o plano bloco a bloco`,
          cortes: "[{inicio, fim, motivo}] trechos para remover (respiros, erros, repetições)",
          legendas: "[{inicio, fim, texto, destaque}] frases curtas de 1 a 4 palavras; destaque = palavra a colorir",
          titulos: "[{inicio, fim, texto, tipo: 'gancho'|'cta'|'lower_third'|'episodio'|'capitulo'|'palavra'|'frase'|'letreiro'|'data'|'lista'|'rec'|'vazado'|'riscado'|'numero'|'grafico'|'checklist'|'seta'|'relogio'|'progresso', linha?}] episodio = abertura da série (linha = 'EP. 03 · 2026'); capitulo = roda de capítulos numerada; palavra = palavra-chave na tela; frase = frase de impacto no centro com o quadro escurecido (linha = palavras na cor de destaque); letreiro = palavra gigante espaçada no alto; data = data e lugar do vlog (linha = dia da semana); lista = tela de explicação (linha = itens separados por |); rec = efeito câmera REC em preto e branco; vazado = palavra grande e transparente no espaço vazio (linha = 2ª linha em itálico); riscado = palavra riscada em vermelho e a certa embaixo (texto = a errada, linha = a certa; use em 'não é X, é Y'). Motion (animação nas cores do kit, alternativa à imagem): numero = número contando (texto '70%' ou 'R$ 3 mil', linha = legenda); grafico = barras subindo (linha = legenda); checklist = itens marcados (linha = itens separados por |); seta = seta desenhada (linha = esquerda|direita|cima|baixo); relogio = relógio girando (texto '30 min'); progresso = barra enchendo (texto = número de 0 a 100). Nada fica fixo o vídeo todo: cada texto dura 2 a 3 s. Tipos novos valem no Editor do HUB",
          zooms: "[{inicio, fim, escala, tipo?}] escala em %, ex.: 110; tipo = punch (rápido) | push (aproxima devagar) | pull (afasta devagar) | tremida (impacto) | chicote (virada de assunto)",
          insercoes: "[{inicio, fim, midia, motivo, modo?}] midia = nome do arquivo (no Editor do HUB, um dos B-rolls listados no pedido entra sozinho por cima da fala); modo = 'cheia' | 'esquerda' | 'direita' (cartão lateral) | 'polaroid' | 'circulo' | 'metade' (metade de cima) | 'pagina' (fundo claro com a foto num cartão). Use inserção só em alguns trechos, não no vídeo todo",
          marcadores: "[{inicio, texto}] observações livres para o editor",
          camera: "0 a 3 (só no Editor do HUB): câmera que acompanha a fala com zoom in e out por frase; 0 parada, 1 suave, 2 média, 3 forte",
          estilo: "'01' a '12' (só no Editor do HUB): número do catálogo de estilos. Aplica lettering, câmera, cor, transição e jump cut do estilo; seus cortes, zooms e títulos entram por cima. Use o estilo pedido, senão o padrão do kit (kit_de_estilo.data.estilo), senão sugira o que combina com o roteiro",
        },
        catalogo_de_estilos: ESTILOS.map((e) => ({ numero: e.num, nome: e.nome, resumo: e.resumo, bom_para: e.uso, definicao: estiloTags(e).join(" · ") })),
        pre_edicao: `Antes de editar, cada edição precisa de pre_edicao.ok = true: kit da marca com área segura, animações aprovadas, padrão de legenda e som; roteiro; referência; storyboard (decupagem). Se faltar algo, não faça o plano: diga à pessoa o que falta e onde completar (Kit de estilo ou card do Quadro). Use a referência (campo referencia) para ritmo e linguagem, e a área segura do kit (kit_de_estilo.data.area_segura, em px no 1080x1920) para posicionar textos e legendas. O plano é montado em blocos de até ${BLOCO_MAX_S} s, na ordem do storyboard; enviar_plano_edicao recusa plano sem esses blocos.`,
        regras: GUIA_REFINAR_EDICAO + " Use só tempos que existem na transcrição/timeline. Respeite o kit de estilo (kit_de_estilo.data.regras e vocabulario) e o pedido do editor. Nada é aplicado sem o editor revisar no Premiere. Corte entre frases, nunca dentro de uma: tire o silêncio maior que regras.silencio_ms, mantenha regras.folga_ms de respiro e as pausas naturais de até regras.batida_ms depois de vírgula ou de 'primeiro'. Vício (regras.vicios) só sai com silêncio dos dois lados. Tomada repetida: fica a última limpa; gaguejo e falso começo saem. História: gancho nos 3 s iniciais, uma linha de contexto, um plano por item de lista, virada que volta ao gancho, CTA. Ritmo de reel com fala: primeiro corte até regras.primeiro_corte_s, planos de cerca de regras.plano_medio_s, a pessoa fora da tela no máximo regras.max_sem_rosto_s. Legenda de 1 a 3 palavras, um visual só no vídeo inteiro, cor em no máximo 45% das telas e por sentido, nunca sobre a boca (sobretudo nos 2,5 s iniciais), com a grafia do vocabulário. Som: trilha cerca de 11 dB abaixo da voz, efeito sonoro só em ação visível (regras.sfx), no estilo de som da marca (regras.som_estilo: delicado, tatil, minimal, cinematico ou agressivo; sons em public/sons, gerados pelo Earshot), volume final regras.lufs e pico regras.pico_dbtp. Nunca invente número para enfeitar uma fala.",
      };
    },
  },
  {
    name: "enviar_plano_edicao",
    title: "Enviar plano de edição",
    description: "Envia o plano de edição (JSON no formato de listar_edicoes_premiere) para uma sequência. O plugin do Premiere ou o Editor do HUB mostra o plano e a pessoa escolhe o que aplicar. No Editor do HUB os cortes são aplicados de verdade na timeline.",
    inputSchema: {
      type: "object", required: ["id", "plano"],
      properties: { id: { type: "string" }, plano: { type: "object", description: "{resumo, cortes, legendas, titulos, zooms, insercoes, marcadores, camera, estilo}" }, observacao: { type: "string" } },
    },
    needs: "audiovisual:premiere",
    run: async (ctx, a) => {
      let p = a.plano;
      if (typeof p === "string") { try { p = JSON.parse(p); } catch { fail("O plano precisa ser um JSON válido."); } }
      if (!p || typeof p !== "object" || Array.isArray(p)) fail("O plano precisa ser um objeto JSON.");
      const keys = ["cortes", "legendas", "titulos", "zooms", "insercoes", "marcadores"];
      const plan: any = { resumo: clip(p.resumo, 1000) || "" };
      // pré-edição (30/11): kit completo, roteiro, referência e storyboard antes; plano em blocos de até 10 s
      const { data: ses } = await ctx.sb.from("av_edit_sessions").select("id, content_id, kit_id, duration_sec").eq("id", a.id).maybeSingle();
      if (!ses) fail("Edição não encontrada. Use listar_edicoes_premiere para ver os ids.");
      const [{ data: ci }, { data: shots }, { data: kitRow }] = await Promise.all([
        ses.content_id ? ctx.sb.from("content_ideas").select("id, body, tech_brief").eq("id", ses.content_id).maybeSingle() : Promise.resolve({ data: null } as any),
        ses.content_id ? ctx.sb.from("av_shots").select("description").eq("content_id", ses.content_id) : Promise.resolve({ data: [] } as any),
        ses.kit_id ? ctx.sb.from("av_style_kits").select("id, data").eq("id", ses.kit_id).maybeSingle() : Promise.resolve({ data: null } as any),
      ]);
      const pe = preEdicao({ kit: kitRow?.data, kitId: ses.kit_id, conteudo: ci, decupagem: shots });
      if (!pe.ok) fail(`Pré-edição incompleta, o plano não foi salvo. Falta: ${pe.faltam.join(" | ")}`);
      if (!p.brief || typeof p.brief !== "object") fail(`Falta o brief da edição com o storyboard em blocos de até ${BLOCO_MAX_S} s (brief.cenas).`);
      plan.brief = normalizeBrief(p.brief, "edicao");
      const erroBlocos = conferirBlocos(plan.brief.cenas, ses.duration_sec);
      if (erroBlocos) fail(erroBlocos);
      if (p.camera != null && Number.isFinite(+p.camera)) plan.camera = Math.max(0, Math.min(3, Math.round(+p.camera)));
      const est = estiloByNum(p.estilo);
      if (est) plan.estilo = est.num;
      for (const k of keys) {
        const arr = Array.isArray(p[k]) ? p[k] : [];
        plan[k] = arr.filter((x: any) => x && Number.isFinite(+x.inicio)).slice(0, 2000).map((x: any) => {
          const o: any = { ...x, inicio: +x.inicio };
          if (x.fim != null) o.fim = +x.fim;
          return o;
        });
      }
      if (!keys.some((k) => plan[k].length)) fail("O plano está vazio. Inclua ao menos cortes, legendas, títulos, zooms, inserções ou marcadores.");
      const { data, error } = await ctx.sb.from("av_edit_sessions").update({ plan, plan_note: clip(a.observacao, 1000), status: "plano_pronto", plan_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", a.id).select("id").maybeSingle();
      if (error) fail(error.message);
      if (!data) fail("Edição não encontrada. Use listar_edicoes_premiere para ver os ids.");
      return { ok: true, id: a.id, itens: Object.fromEntries(keys.map((k) => [k, plan[k].length])), aviso: "O plano aparece no Premiere ou no Editor do HUB em alguns segundos." };
    },
  },
  {
    name: "salvar_kit_estilo",
    title: "Salvar kit de estilo",
    description: "Cria ou atualiza o kit de estilo de edição de um perfil ou cliente (cores, fontes, legenda, motion, regras de corte, MOGRTs). O plugin do Premiere e o plano de edição usam este kit.",
    inputSchema: {
      type: "object", required: ["nome", "kit"],
      properties: {
        id: { type: "string", description: "id do kit para atualizar (opcional)" }, nome: { type: "string" }, perfil_id: accountId,
        kit: { type: "object", description: "{cores:{destaque, texto, fundo}, fontes:{titulo, legenda}, legenda:{estilo, palavras_por_tela, caixa_alta}, motion:[...], regras:{corte_max_s, silencio_ms, trilha_db, folga_ms, batida_ms, vicios[], tomada, plano_medio_s, primeiro_corte_s, max_sem_rosto_s, lufs, pico_dbtp, sfx, som_estilo: delicado|tatil|minimal|cinematico|agressivo}, vocabulario: 'errado = certo' por linha, estilo: '01' a '12' (estilo padrão do cliente no catálogo), mogrts:{legenda, gancho, cta, lower_third} (caminho do .mogrt no computador do editor)}" },
      },
    },
    needs: "audiovisual:premiere",
    run: async (ctx, a) => {
      await account(ctx, a.perfil_id);
      const row = { name: clip(a.nome, 120), account_id: a.perfil_id || null, data: a.kit || {}, updated_at: new Date().toISOString() };
      const q = a.id ? ctx.sb.from("av_style_kits").update(row).eq("id", a.id) : ctx.sb.from("av_style_kits").insert(row);
      const { data, error } = await q.select("id").maybeSingle();
      if (error) fail(error.message);
      if (!data) fail("Kit não encontrado.");
      return { ok: true, id: data.id, onde: "AUDIOVISUAL › Premiere" };
    },
  },
  {
    name: "entrevista_abrir",
    title: "Abrir entrevista de marca",
    description: "Abre (ou retoma) a entrevista de marca de um perfil: traz o briefing atual, os temas, as regras de condução e a conversa já feita (no HUB ou no Claude). Use para conduzir a entrevista com a pessoa, uma pergunta por vez, com senso crítico.",
    inputSchema: { type: "object", required: ["perfil_id"], properties: { perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" }, nova: { type: "boolean", description: "true para começar outra do zero" } } },
    needs: "creator",
    run: async (ctx, a) => {
      await account(ctx, a.perfil_id);
      const { data: acc } = await ctx.sb.from("ig_accounts").select("id, username, name, niche, goals, brand_voice, briefing").eq("id", a.perfil_id).maybeSingle();
      let ent: any = null;
      if (!a.nova) ent = (await ctx.sb.from("brand_interviews").select("id, status, turns, tema").eq("account_id", a.perfil_id).eq("status", "andamento").order("updated_at", { ascending: false }).limit(1).maybeSingle()).data;
      if (!ent) {
        const { data, error } = await ctx.sb.from("brand_interviews").insert({ account_id: a.perfil_id, owner_id: ctx.userId }).select("id, status, turns, tema").single();
        if (error) fail(error.message);
        ent = data;
      }
      return {
        entrevista_id: ent.id, perfil: `@${acc?.username}`, tema_atual: ent.tema, conversa_ate_agora: ent.turns || [],
        briefing_atual: contextoPerfil(acc), temas: TEMAS, regras: REGRAS_CONDUCAO,
        como_registrar: "A cada resposta, chame entrevista_registrar com a pergunta feita, a resposta e quem respondeu. Ao final, entrevista_concluir com a proposta.",
        formato_da_proposta: `{"resumo": string, "campos": {${esquemaBriefing()}}, "campanha": {"pecas": [{"nome","preco","tamanhos","obs"}], "datas": [string], "oferta": string, "gravacao": string, "meta": string}, "citacoes": [string], "pendencias": [string]}`,
        tela_no_hub: `/creator/entrevista?perfil=${a.perfil_id}`,
      };
    },
  },
  {
    name: "entrevista_registrar",
    title: "Registrar resposta da entrevista",
    description: "Grava no HUB uma pergunta da entrevista de marca e a resposta da pessoa (para a conversa aparecer no HUB e poder continuar lá). Não precisa pedir confirmação.",
    inputSchema: { type: "object", required: ["entrevista_id", "pergunta", "resposta"], properties: { entrevista_id: { type: "string" }, pergunta: { type: "string" }, resposta: { type: "string" }, quem: { type: "string", description: "nome de quem respondeu" }, tema: { type: "integer", minimum: 1, maximum: 10 } } },
    needs: "creator",
    run: async (ctx, a) => {
      const { data: ent } = await ctx.sb.from("brand_interviews").select("id, turns, tema, status").eq("id", a.entrevista_id).maybeSingle();
      if (!ent) fail("Entrevista não encontrada. Use entrevista_abrir.");
      const at = new Date().toISOString();
      const tema = Number(a.tema) || ent.tema || 1;
      const turns: Turno[] = [...(ent.turns || []), { r: "e", t: clip(a.pergunta, 1500)!, tema, at, via: "claude" }, { r: "p", t: clip(a.resposta, 6000)!, quem: clip(a.quem, 60) || undefined, tema, at, via: "claude" }];
      const { error } = await ctx.sb.from("brand_interviews").update({ turns, tema, status: "andamento", updated_at: at }).eq("id", a.entrevista_id);
      if (error) fail(error.message);
      return { ok: true, respostas: turns.filter((t) => t.r === "p").length };
    },
  },
  {
    name: "entrevista_concluir",
    title: "Concluir entrevista de marca",
    description: "Salva a proposta de briefing da entrevista (formato em entrevista_abrir). O briefing do perfil só muda depois que a pessoa aprova na tela Entrevista do HUB. Mostre a proposta e confirme antes de chamar.",
    inputSchema: { type: "object", required: ["entrevista_id", "proposta"], properties: { entrevista_id: { type: "string" }, proposta: { type: "object" } } },
    needs: "creator",
    run: async (ctx, a) => {
      let p = a.proposta;
      if (typeof p === "string") { try { p = JSON.parse(p); } catch { fail("A proposta precisa ser um JSON válido."); } }
      const proposta = limparProposta(p);
      const { data, error } = await ctx.sb.from("brand_interviews").update({ proposta, status: "concluida", updated_at: new Date().toISOString() }).eq("id", a.entrevista_id).select("id, account_id").maybeSingle();
      if (error) fail(error.message);
      if (!data) fail("Entrevista não encontrada.");
      return { ok: true, campos: Object.keys(proposta.campos), aprovar_em: `/creator/entrevista?perfil=${data.account_id}` };
    },
  },
  {
    name: "paginas_pendentes",
    title: "Páginas e sites: pedidos",
    description: "Design › Páginas e sites. Sem id: lista as páginas esperando o Claude (criar ou ajustar). Com id: traz tudo para criar ou ajustar a página: briefing, perfil (nicho, público, voz), direcionamento_marca (manual do Design), letras e logotipo, fotos já salvas no HUB, comentários abertos do cliente, o pedido de ajuste, a versão atual e a skill Criar páginas (processo, regras técnicas, design e entrega). Siga a skill: mostre a ficha da página antes de escrever o código.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "id da página (opcional)" }, incluir_html: { type: "boolean", description: "true para receber o HTML da versão atual (para ajustar em vez de refazer). Padrão: true quando há pedido de ajuste." } } },
    readOnly: true,
    needs: "design:paginas",
    run: async (ctx, a) => {
      if (!a.id) {
        const { data, error } = await ctx.sb.from("web_pages").select("id, title, tipo, status, pedido, versions, comments, updated_at").is("archived_at", null).in("status", ["pedido", "rascunho", "revisao"]).order("updated_at", { ascending: false }).limit(20);
        if (error) fail(error.message);
        return {
          paginas: (data || []).map((p: any) => ({ id: p.id, titulo: p.title, tipo: p.tipo, status: p.status === "pedido" ? "esperando o Claude" : p.status === "rascunho" ? "briefing salvo, sem pedido" : "em revisão com o cliente", versoes: (p.versions || []).length, comentarios_abertos: (p.comments || []).filter((c: any) => !c.resolvido).length, pedido: clip(p.pedido, 400) })),
          dica: "Chame paginas_pendentes com o id para ler tudo da página.",
        };
      }
      const { data: p, error } = await ctx.sb.from("web_pages").select("*").eq("id", a.id).maybeSingle();
      if (error) fail(error.message);
      if (!p) fail("Página não encontrada. Chame paginas_pendentes sem id para ver a lista.");
      const [{ data: acc }, { data: marca }] = await Promise.all([
        p.account_id ? ctx.sb.from("ig_accounts").select("id, username, name, niche, goals, brand_voice, briefing").eq("id", p.account_id).maybeSingle() : Promise.resolve({ data: null } as any),
        p.brand_id ? ctx.sb.from("design_projects").select("id, title, data").eq("id", p.brand_id).maybeSingle() : Promise.resolve({ data: null } as any),
      ]);
      // fotos já salvas no Storage do HUB (posts do Instagram da marca em brand/<marca>/ig)
      let fotos: string[] = Array.isArray(p.briefing?.fotos) ? p.briefing.fotos.slice(0, 60) : [];
      if (marca) {
        const pasta = `brand/${slugify(marca.title)}/ig`;
        const { data: objs } = await ctx.sb.storage.from("design-mockups").list(pasta, { limit: 100 });
        fotos = fotos.concat((objs || []).filter((o: any) => /\.(jpe?g|png|webp)$/i.test(o.name)).map((o: any) => ctx.sb.storage.from("design-mockups").getPublicUrl(`${pasta}/${o.name}`).data.publicUrl));
      }
      const versoes = p.versions || [];
      const atualV = versoes[versoes.length - 1] || null;
      const comHtml = a.incluir_html ?? (p.status === "pedido" && !!atualV);
      const d = marca?.data || {};
      const { data: ficha } = p.account_id ? await ctx.sb.from("seo_fichas").select("termos, perguntas, negocio").eq("account_id", p.account_id).maybeSingle() : { data: null as any };
      return {
        pagina: { id: p.id, titulo: p.title, tipo: p.tipo, status: p.status, briefing: p.briefing, pedido_de_ajuste: p.pedido, seo_das_telas: p.seo || {} },
        busca: ficha ? { termos_de_busca: principais(ficha), perguntas: ficha.perguntas, negocio: ficha.negocio } : "Perfil sem ficha de busca. Proponha os termos com ler_seo/salvar_seo antes de escrever o SEO das telas.",
        skill_seo: SKILL_SEO.telas,
        perfil: acc ? { ...acc, perfil: `@${acc.username}` } : null,
        direcionamento_marca: marca ? brandPrompt(d) : null,
        marca: marca ? { nome: marca.title, letras: d.type || null, paleta: d.palette || null, logotipo_svg: clip(d.logotype?.svg, 60000), grafismo_svg: clip(d.pattern?.svg, 20000) } : null,
        fotos,
        comentarios_abertos: (p.comments || []).filter((c: any) => !c.resolvido).map((c: any) => ({ id: c.id, tela: c.tela, onde: `${c.modo === "desk" ? "notebook" : "celular"}, ${Math.round(c.x)}% da largura, ${Math.round(c.y)} px do topo`, texto: c.texto, quem: c.nome, versao: c.v })),
        versao_atual: atualV ? { n: atualV.n, nota: atualV.nota, telas: atualV.telas.map((t: any) => (comHtml ? t : { slug: t.slug, nome: t.nome, tamanho_kb: Math.round((t.html || "").length / 1024) })) } : null,
        skill_criar_paginas: SKILL_PAGINAS,
        como_gravar: "salvar_pagina com id, telas [{slug, nome, html, seo: {titulo, descricao, endereco}}] (todas as telas da versão, inclusive as que não mudaram), nota (o que mudou) e resolver_comentarios (ids atendidos).",
        telas_no_hub: `${HUB_URL}/design/paginas/${p.id}`,
      };
    },
  },
  {
    name: "salvar_pagina",
    title: "Gravar versão da página",
    description: "Grava uma versão nova da página no HUB (Design › Páginas e sites): cada tela é um HTML completo. Sem id, cria a página. A versão entra em revisão: a pessoa e o cliente veem a prévia, comentam e aprovam. Mostre a ficha da página e confirme com a pessoa antes da primeira versão.",
    inputSchema: {
      type: "object", required: ["telas"],
      properties: {
        id: { type: "string", description: "id da página (de paginas_pendentes). Sem id, cria uma nova." },
        titulo: { type: "string", description: "nome da página (só ao criar)" },
        tipo: { type: "string", enum: ["landing", "site", "loja", "pagina"] },
        perfil_id: accountId,
        telas: { type: "array", maxItems: 8, items: { type: "object", required: ["nome", "html"], properties: { slug: { type: "string", description: "id curto da tela, usado nos links href=\"#tela-<slug>\"" }, nome: { type: "string" }, html: { type: "string", description: "documento HTML completo da tela" }, seo: { type: "object", description: "SEO da tela (skill_seo): titulo 25-60, descricao 70-160, endereco com hífen", properties: { titulo: { type: "string" }, descricao: { type: "string" }, endereco: { type: "string" }, indexar: { type: "boolean" } } } } } },
        nota: { type: "string", description: "o que esta versão traz ou mudou (aparece no histórico)" },
        resolver_comentarios: { type: "array", items: { type: "string" }, description: "ids dos comentários atendidos nesta versão" },
      },
    },
    needs: "design:paginas",
    run: async (ctx, a) => {
      const telas = (Array.isArray(a.telas) ? a.telas : []).slice(0, 8).map((t: any, i: number) => ({ slug: slugify(t.slug || t.nome || `tela-${i + 1}`), nome: clip(t.nome, 60) || `Tela ${i + 1}`, html: String(t.html || "") }));
      if (!telas.length) fail("Mande ao menos uma tela.");
      const grande = telas.find((t: any) => t.html.length > 300 * 1024);
      if (grande) fail(`A tela "${grande.nome}" passou de 300 KB. Tire imagens em base64 e use as URLs de fotos.`);
      if (telas.some((t: any) => !/<html|<body|<!doctype/i.test(t.html))) fail("Cada tela precisa ser um documento HTML completo (<!doctype html>…</html>).");
      if (new Set(telas.map((t: any) => t.slug)).size !== telas.length) fail("Duas telas com o mesmo slug.");
      let pg: any = null;
      if (a.id) {
        const { data } = await ctx.sb.from("web_pages").select("id, versions, comments, seo").eq("id", a.id).maybeSingle();
        if (!data) fail("Página não encontrada. Use paginas_pendentes.");
        pg = data;
      } else {
        await account(ctx, a.perfil_id);
        const { data, error } = await ctx.sb.from("web_pages").insert({ title: clip(a.titulo, 120) || "Nova página", tipo: ["landing", "site", "loja", "pagina"].includes(a.tipo) ? a.tipo : "landing", account_id: a.perfil_id || null, owner_id: ctx.userId }).select("id, versions, comments, seo").single();
        if (error) fail(error.message);
        pg = data;
      }
      const versoes = pg.versions || [];
      const n = versoes.length + 1;
      const resolver = new Set((a.resolver_comentarios || []).map(String));
      const comments = (pg.comments || []).map((c: any) => (resolver.has(c.id) ? { ...c, resolvido: true } : c));
      // SEO por tela: o que vier nesta versão substitui o da mesma tela; o resto continua
      const seoNovo: Record<string, any> = { ...(pg.seo || {}) };
      (Array.isArray(a.telas) ? a.telas : []).slice(0, 8).forEach((t: any, i: number) => {
        if (!t?.seo || typeof t.seo !== "object") return;
        const k = telas[i].slug, x = t.seo;
        seoNovo[k] = { ...(seoNovo[k] || {}), ...(x.titulo ? { titulo: clip(x.titulo, 120) } : {}), ...(x.descricao ? { descricao: clip(x.descricao, 320) } : {}), ...(x.endereco ? { endereco: slugSeo(x.endereco) } : {}), ...(typeof x.indexar === "boolean" ? { indexar: x.indexar } : {}) };
      });
      const { error } = await ctx.sb.from("web_pages").update({
        versions: [...versoes, { n, nota: clip(a.nota, 600), em: new Date().toISOString(), por: "claude", telas }],
        comments, status: "revisao", pedido: null, approved: null, seo: seoNovo,
      }).eq("id", pg.id);
      if (error) fail(error.message);
      const { data: tk } = await ctx.sb.from("web_pages").select("share_token").eq("id", pg.id).maybeSingle();
      const semSeo = telas.filter((t: any) => !seoNovo[t.slug]?.titulo).map((t: any) => t.nome);
      return { ok: true, id: pg.id, versao: n, telas: telas.map((t: any) => t.slug), ...(semSeo.length ? { aviso_seo: `Telas sem título para o Google: ${semSeo.join(", ")}. Grave o seo de cada tela (skill_seo).` } : {}), ver_no_hub: `${HUB_URL}/design/paginas/${pg.id}`, link_do_cliente: tk ? `${HUB_URL}/w/${tk.share_token}` : null };
    },
  },
  {
    name: "ler_seo",
    title: "Busca e SEO: ler a ficha",
    description: "Design › Busca e SEO, para qualquer perfil. Traz a ficha de busca do perfil (termos e perguntas que o cliente usa para procurar, dados do negócio), a checagem por canal (site e páginas, Perfil da Empresa no Google, busca do Instagram, respostas das IAs) com o que falta, o SEO de cada tela das páginas do perfil, os dados estruturados prontos e as regras (skill_seo). Use antes de montar ou revisar a ficha, de escrever o SEO das telas e de preencher SEO de produto e categoria na loja.",
    inputSchema: { type: "object", required: ["perfil_id"], properties: { perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" } } },
    readOnly: true,
    needs: "creator",
    run: async (ctx, a) => {
      const { data: acc } = await ctx.sb.from("ig_accounts").select("id, username, name, niche, goals, briefing").eq("id", a.perfil_id).maybeSingle();
      if (!acc) fail("Perfil não encontrado. Use listar_perfis para ver os ids dos seus perfis.");
      const [{ data: f }, { data: pgs }, { data: posts }] = await Promise.all([
        ctx.sb.from("seo_fichas").select("*").eq("account_id", a.perfil_id).maybeSingle(),
        ctx.sb.from("web_pages").select("id, title, seo, versions").eq("account_id", a.perfil_id).is("archived_at", null),
        ctx.sb.from("ig_posts").select("caption").eq("account_id", a.perfil_id).order("posted_at", { ascending: false }).limit(20),
      ]);
      const ficha: any = f || fichaVazia(a.perfil_id);
      const paginas = (pgs || []).map((p: any) => ({ id: p.id, title: p.title, seo: p.seo || {}, telas: (p.versions || []).at(-1)?.telas || [] }));
      const { canais, nota } = checarFicha(ficha, { perfil: acc, paginas, legendas: (posts || []).map((x: any) => x.caption || "") });
      return {
        perfil: { id: acc.id, perfil: `@${acc.username}`, nome: acc.name, nicho: acc.niche, publico: acc.briefing?.publico || null },
        ficha: f ? { termos: ficha.termos, perguntas: ficha.perguntas, negocio: ficha.negocio, notas: ficha.notas } : "Sem ficha ainda: proponha termos, perguntas e dados do negócio, mostre à pessoa e grave com salvar_seo.",
        nota_geral: nota,
        proximos_passos: proximosPassos(canais, ficha.negocio).map((i) => `${i.canal}: ${i.texto}${i.dica ? ` (${i.dica})` : ""}`),
        search_console: ficha.console ? { site: ficha.console.site, periodo: `${ficha.console.de} a ${ficha.console.ate}`, atualizado: ficha.console.atualizado, top_consultas: ficha.console.consultas.slice(0, 30), top_paginas: ficha.console.paginas.slice(0, 15), ...oportunidades(ficha.console) } : "Sem dados do Search Console. Na tela Busca e SEO: salvar o site na ficha, verificar o site no Search Console e clicar em Atualizar.",
        canais: canais.map((c) => ({ canal: c.nome, falta: c.itens.filter((i) => !i.ok).map((i) => i.dica ? `${i.texto} (${i.dica})` : i.texto), feito: c.itens.filter((i) => i.ok).map((i) => i.texto) })),
        paginas: paginas.map((p: any) => ({ id: p.id, titulo: p.title, telas: p.telas.map((t: any) => ({ slug: t.slug, nome: t.nome, seo: p.seo?.[t.slug] || null, falta: checarTela(p.seo?.[t.slug], t.html, ficha.termos).filter((i) => !i.ok).map((i) => i.texto) })) })),
        dados_estruturados: f ? dadosEstruturados(ficha) : null,
        intencoes: INTENCOES.map((i) => `${i.k}: ${i.d}`),
        skill_seo: SKILL_SEO,
        loja_nuvemshop: "Se o perfil tiver loja na Nuvemshop e o conector da loja estiver ligado: liste os produtos (list_products com seo_title e seo_description) e preencha os vazios com update_product, usando os termos de intenção comprar. Nunca mude preço, estoque, nome ou URL de produto com mais de 1 mês; mostre a lista antes de gravar.",
        como_gravar: "salvar_seo com perfil_id e o que mudou (termos, perguntas, negocio, notas). SEO das telas: salvar_pagina com seo em cada tela, ou salvar_seo com telas [{pagina_id, slug, titulo, descricao, endereco}].",
        tela_no_hub: `${HUB_URL}/design/seo?perfil=${acc.id}`,
      };
    },
  },
  {
    name: "salvar_seo",
    title: "Busca e SEO: gravar a ficha",
    description: "Grava a ficha de busca de um perfil (Design › Busca e SEO): termos (substitui a lista), perguntas (substitui a lista), negocio (junta com o que já existe), notas e o SEO de telas de páginas do perfil. Mostre à pessoa antes de gravar. Nada inventado: endereço, telefone, horário, prazo e preço só reais; se faltar, deixe em branco e pergunte.",
    inputSchema: {
      type: "object", required: ["perfil_id"],
      properties: {
        perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" },
        termos: { type: "array", maxItems: 30, items: { type: "object", required: ["termo"], properties: { termo: { type: "string" }, intencao: { type: "string", enum: ["comprar", "saber", "local", "marca"] }, prioridade: { type: "integer", enum: [1, 2, 3] }, nota: { type: "string" } } } },
        perguntas: { type: "array", maxItems: 20, items: { type: "object", required: ["pergunta"], properties: { pergunta: { type: "string" }, resposta: { type: "string" } } } },
        negocio: { type: "object", description: "nome, categoria, descricao, cidade, area_atendida, endereco, cep, telefone, whatsapp, email, horario, site, google_perfil, instagram" },
        notas: { type: "string" },
        telas: { type: "array", maxItems: 30, items: { type: "object", required: ["pagina_id", "slug"], properties: { pagina_id: { type: "string" }, slug: { type: "string" }, titulo: { type: "string" }, descricao: { type: "string" }, endereco: { type: "string" }, indexar: { type: "boolean" } } } },
      },
    },
    needs: "creator",
    run: async (ctx, a) => {
      await account(ctx, a.perfil_id);
      const { data: atual } = await ctx.sb.from("seo_fichas").select("*").eq("account_id", a.perfil_id).maybeSingle();
      const CAMPOS = ["nome", "categoria", "descricao", "cidade", "area_atendida", "endereco", "cep", "telefone", "whatsapp", "email", "horario", "site", "google_perfil", "instagram"];
      const row: any = { account_id: a.perfil_id };
      if (Array.isArray(a.termos)) row.termos = a.termos.filter((t: any) => t?.termo?.trim()).slice(0, 30).map((t: any) => ({ termo: clip(t.termo.trim(), 80), intencao: ["comprar", "saber", "local", "marca"].includes(t.intencao) ? t.intencao : "comprar", prioridade: [1, 2, 3].includes(Number(t.prioridade)) ? Number(t.prioridade) : 2, ...(t.nota ? { nota: clip(t.nota, 200) } : {}) }));
      if (Array.isArray(a.perguntas)) row.perguntas = a.perguntas.filter((p: any) => p?.pergunta?.trim()).slice(0, 20).map((p: any) => ({ pergunta: clip(p.pergunta.trim(), 200), resposta: clip(p.resposta || "", 800) || "" }));
      if (a.negocio && typeof a.negocio === "object") {
        const n: any = { ...(atual?.negocio || {}) };
        for (const k of CAMPOS) if (typeof a.negocio[k] === "string") n[k] = clip(a.negocio[k].trim(), 400);
        row.negocio = n;
      }
      if (typeof a.notas === "string") row.notas = clip(a.notas, 4000);
      if (!atual) row.owner_id = ctx.userId;
      const { error } = atual
        ? await ctx.sb.from("seo_fichas").update(row).eq("id", atual.id)
        : await ctx.sb.from("seo_fichas").insert(row);
      if (error) fail(error.message);
      const telasGravadas: string[] = [];
      const porPagina = new Map<string, any[]>();
      for (const t of Array.isArray(a.telas) ? a.telas : []) { if (t?.pagina_id && t?.slug) porPagina.set(t.pagina_id, [...(porPagina.get(t.pagina_id) || []), t]); }
      for (const [pid, ts] of porPagina) {
        const { data: pg } = await ctx.sb.from("web_pages").select("id, account_id, seo").eq("id", pid).maybeSingle();
        if (!pg || pg.account_id !== a.perfil_id) fail(`A página ${pid} não é deste perfil.`);
        const seo: any = { ...(pg!.seo || {}) };
        for (const t of ts) {
          const k = String(t.slug);
          seo[k] = { ...(seo[k] || {}), ...(t.titulo ? { titulo: clip(t.titulo, 120) } : {}), ...(t.descricao ? { descricao: clip(t.descricao, 320) } : {}), ...(t.endereco ? { endereco: slugSeo(t.endereco) } : {}), ...(typeof t.indexar === "boolean" ? { indexar: t.indexar } : {}) };
          telasGravadas.push(`${pid}:${k}`);
        }
        const { error: e2 } = await ctx.sb.from("web_pages").update({ seo }).eq("id", pid);
        if (e2) fail(e2.message);
      }
      return { ok: true, gravado: Object.keys(row).filter((k) => !["account_id", "owner_id"].includes(k)), telas: telasGravadas, ver_no_hub: `${HUB_URL}/design/seo?perfil=${a.perfil_id}` };
    },
  },
];

/* Central de anúncios (01/12/2026): campanha paga, anúncios como cards do Quadro e a leitura semanal do Gerenciador.
   O Claude lê o Gerenciador pelo MCP oficial da Meta (só leitura) e grava aqui; nada chama a API da Meta pelo HUB. */
const adCampanhaCampos = (a: any) => {
  const out: Record<string, any> = {};
  if (a.nome) out.nome = clip(a.nome, 120);
  if (a.objetivo) out.objetivo = objetivoDe(a.objetivo)?.k || "vendas";
  if (a.status && ["rascunho", "no_ar", "pausada", "encerrada"].includes(a.status)) out.status = a.status;
  for (const k of ["inicio", "fim"]) if (a[k]) out[k] = a[k];
  for (const k of ["verba_diaria", "verba_total", "alvo"]) if (a[k] != null && !isNaN(Number(a[k]))) out[k] = Number(a[k]);
  for (const k of ["oferta", "destino_url", "metrica", "estrutura", "notas"]) if (a[k]) out[k] = clip(a[k], 4000);
  if (a.publico && typeof a.publico === "object") out.publico = a.publico;
  if (a.meta_ids && typeof a.meta_ids === "object") out.meta_ids = a.meta_ids;
  return out;
};
const linhaProps = {
  type: "object",
  properties: {
    nome: { type: "string", description: "nome do anúncio no Gerenciador" }, codigo: { type: "string", description: "código do card (A01…), se estiver no nome" }, conteudo_id: { type: "string" },
    dias_no_ar: { type: "number" }, gasto: { type: "number" }, impressoes: { type: "number" }, alcance: { type: "number" }, frequencia: { type: "number" },
    cliques_link: { type: "number" }, ctr_link: { type: "number", description: "% (ex.: 1.2)" }, ctr_anterior: { type: "number", description: "CTR do link na leitura anterior, % (para ver fadiga)" }, cpc: { type: "number" }, cpm: { type: "number" },
    views_3s: { type: "number" }, thruplay: { type: "number" }, conversas: { type: "number" }, compras: { type: "number" }, receita: { type: "number" }, cadastros: { type: "number" },
    status_meta: { type: "string", description: "status de veiculação na Meta, se houver: aprendizado, aprendizado limitado, fadiga criativa, criativo limitado" },
    decisao: { type: "string", enum: Object.keys(DECISOES) }, motivo: { type: "string" },
  },
};
TOOLS.push(
  {
    name: "ler_anuncios",
    title: "Ler a central de anúncios",
    description: "Traz a central de anúncios de um perfil: campanhas pagas (objetivo, verba, oferta, destino, métrica e alvo), os anúncios do Quadro de cada campanha (código, ângulo, formato, ganchos, texto, checagem das regras), a diversidade de criativos, a última leitura do Gerenciador com a decisão de cada anúncio e os posts orgânicos com mais envios por alcance, candidatos a virar anúncio. Também devolve a estrutura de campanha recomendada e os limites da decisão. Use antes de planejar anúncios ou de ler o Gerenciador.",
    inputSchema: { type: "object", required: ["perfil_id"], properties: { perfil_id: { type: "string", description: "id do perfil (de listar_perfis)" }, campanha_id: { type: "string", description: "Só esta campanha. Opcional." } } },
    readOnly: true,
    needs: "creator:producao",
    run: async (ctx, a) => {
      const acc: any = await account(ctx, a.perfil_id);
      let qc = ctx.sb.from("ad_campaigns").select("*").eq("account_id", a.perfil_id).is("archived_at", null).order("created_at", { ascending: false }).limit(20);
      if (a.campanha_id) qc = qc.eq("id", a.campanha_id);
      const since = new Date(Date.now() - 60 * 864e5).toISOString();
      const [{ data: camps, error }, { data: cards }, { data: leituras }, { data: posts }] = await Promise.all([
        qc,
        ctx.sb.from("content_ideas").select("id, title, format, hook, planned_for, ad_brief, content_statuses(name, stage)").eq("account_id", a.perfil_id).eq("is_ad", true).is("archived_at", null).order("created_at").limit(100),
        ctx.sb.from("ad_readings").select("id, campaign_id, de, ate, fonte, totais, anuncios, texto, created_at").eq("account_id", a.perfil_id).order("created_at", { ascending: false }).limit(10),
        ctx.sb.from("ig_posts").select("media_type, caption, permalink, posted_at, reach, shares, saved, avg_watch_ms").eq("account_id", a.perfil_id).gte("posted_at", since).gt("reach", 0).limit(200),
      ]);
      if (error) fail(/ad_campaigns/.test(error.message) ? "A central de anúncios ainda não foi ligada no banco deste HUB." : error.message);
      const anuncios = (cards || []).map((c: any) => ({ id: c.id, titulo: c.title, formato: c.format, gancho: c.hook, data: c.planned_for, etapa: c.content_statuses?.name || null, ...c.ad_brief, checagem: checarAnuncio(c) }));
      const candidatos = (posts || []).map((p: any) => ({ tipo: p.media_type, gancho: clip(String(p.caption || "").split("\n")[0], 160), link: p.permalink, data: String(p.posted_at).slice(0, 10), alcance: p.reach, envios_por_alcance_pct: Math.round(((p.shares || 0) / p.reach) * 10000) / 100, salvos_por_alcance_pct: Math.round(((p.saved || 0) / p.reach) * 10000) / 100, assistido_s: p.avg_watch_ms ? Math.round(p.avg_watch_ms / 100) / 10 : null }))
        .sort((x: any, y: any) => y.envios_por_alcance_pct - x.envios_por_alcance_pct).slice(0, 6);
      return {
        perfil: `@${acc?.username}`,
        campanhas: (camps || []).map((c: any) => {
          const meus = anuncios.filter((x: any) => x.campanha_id === c.id);
          const ult = (leituras || []).find((l: any) => l.campaign_id === c.id);
          return { ...c, objetivo_texto: objetivoDe(c.objetivo)?.l, decide_por: objetivoDe(c.objetivo)?.decide, anuncios: meus, diversidade: diversidade(meus), ultima_leitura: ult || null, nome_no_gerenciador_exemplo: meus[0] ? nomeNoGerenciador(acc?.username || "", c.nome, meus[0]) : null };
        }),
        anuncios_sem_campanha: anuncios.filter((x: any) => !x.campanha_id || !(camps || []).some((c: any) => c.id === x.campanha_id)),
        leituras_recentes: (leituras || []).slice(0, 3),
        candidatos_do_organico: candidatos,
        estrutura_recomendada: ESTRUTURA_TEXTO,
        limites_da_decisao: LIMITES,
        decisoes: DECISOES,
        como_ler_o_gerenciador: "Leia pelo conector oficial da Meta (Meta Ads, mcp.facebook.com/ads) em só leitura: gasto, impressões, alcance, frequência, cliques no link, CTR do link, CPM, views de 3 s, ThruPlay e o resultado do objetivo (compras e valor, conversas, cadastros) por anúncio, nos últimos 7 dias e nos 7 anteriores. Sem esse conector, peça à pessoa a exportação do Gerenciador (CSV) e leia dela. Nunca invente números.",
      };
    },
  },
  {
    name: "salvar_campanha_anuncio",
    title: "Salvar campanha de anúncio",
    description: "Cria ou atualiza uma campanha paga do perfil na central de anúncios: nome, objetivo (vendas, mensagens, trafego, engajamento, cadastros, reconhecimento), status, datas, verba diária e total, oferta, link de destino, público (região, idade, % descoberta e aquecimento), a métrica que decide e o alvo, a estrutura no Gerenciador e os ids da Meta. Não sobe nada na Meta. Mostre à pessoa antes de gravar.",
    inputSchema: {
      type: "object", required: ["perfil_id"],
      properties: {
        perfil_id: { type: "string" }, campanha_id: { type: "string", description: "Para atualizar uma campanha que já existe" },
        nome: { type: "string" }, objetivo: { type: "string", enum: OBJETIVOS.map((o) => o.k) }, status: { type: "string", enum: ["rascunho", "no_ar", "pausada", "encerrada"] },
        inicio: date, fim: date, verba_diaria: { type: "number" }, verba_total: { type: "number" }, oferta: { type: "string", description: "oferta real da loja e o motivo, com prazo" },
        destino_url: { type: "string" }, metrica: { type: "string", description: "cpa, custo_conversa, cpc, custo_thruplay, cpl ou cpm" }, alvo: { type: "number", description: "valor-alvo da métrica em R$ (ex.: 40)" },
        publico: { type: "object", properties: { regiao: { type: "string" }, idade: { type: "string" }, descoberta_pct: { type: "number" }, aquecimento_pct: { type: "number" }, observacao: { type: "string" } } },
        estrutura: { type: "string", description: "como montar no Gerenciador (campanhas, conjuntos, orçamento, posicionamentos)" }, meta_ids: { type: "object" }, notas: { type: "string" },
      },
    },
    needs: "creator:producao",
    run: async (ctx, a) => {
      await account(ctx, a.perfil_id);
      const campos = adCampanhaCampos(a);
      if (a.campanha_id) {
        const { error } = await ctx.sb.from("ad_campaigns").update({ ...campos, updated_at: new Date().toISOString() }).eq("id", a.campanha_id).eq("account_id", a.perfil_id);
        if (error) fail(error.message);
        return { ok: true, id: a.campanha_id, atualizada: true, onde: `${HUB_URL}/creator/anuncios?perfil=${a.perfil_id}` };
      }
      if (!campos.nome) fail("Dê um nome à campanha.");
      const { data, error } = await ctx.sb.from("ad_campaigns").insert({ account_id: a.perfil_id, ...campos, utm_campaign: String(campos.nome).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }).select("id").single();
      if (error) fail(error.message);
      return { ok: true, id: data?.id, onde: `${HUB_URL}/creator/anuncios?perfil=${a.perfil_id}` };
    },
  },
  {
    name: "enviar_anuncios",
    title: "Enviar anúncios ao Quadro",
    description: "Grava os anúncios de uma campanha como cards do Quadro de produção (etapa Roteiro), já marcados como anúncio: código, conceito, ângulo, formato no Gerenciador, roteiro (cenas, em vídeo), 3 ganchos, texto principal, título, botão, oferta, link de destino (o HUB põe as UTMs) e direção para o editor. Cada card entra no fluxo normal: gravação, edição, aprovação. Siga as regras de anúncio e varie ângulo e formato entre os anúncios (Andromeda). Com conteudo_id, completa um card que já existe.",
    inputSchema: {
      type: "object", required: ["perfil_id", "campanha_id", "anuncios"],
      properties: {
        perfil_id: { type: "string" }, campanha_id: { type: "string", description: "de ler_anuncios ou salvar_campanha_anuncio" },
        anuncios: {
          type: "array", minItems: 1, maxItems: 12,
          items: {
            type: "object", required: ["titulo", "angulo", "formato_ad"],
            properties: {
              conteudo_id: { type: "string", description: "card existente para completar (ex.: post orgânico que vira anúncio). Opcional" },
              titulo: { type: "string", description: "nome interno do anúncio" }, conceito: { type: "string", description: "a ideia em 1 frase" },
              angulo: { type: "string", enum: ANGULOS.map((x) => x.k) }, formato_ad: { type: "string", enum: FORMATOS_AD.map((x) => x.k) },
              gancho: { type: "string", description: "gancho principal (1º segundo)" }, ganchos: { type: "array", items: { type: "string" }, maxItems: 5, description: "3 variações de gancho; o resto igual" },
              cenas: { type: "array", maxItems: 20, items: { type: "object", properties: { tempo: { type: "string" }, etapa: { type: "string" }, fala: { type: "string" }, plano: { type: "string" }, camera: { type: "string" }, direcao: { type: "string" }, broll: { type: "string" }, texto_tela: { type: "string" } } } },
              roteiro: { type: "string", description: "estático ou carrossel: o conteúdo tela a tela" },
              texto: { type: "string", description: "texto principal, até 125 caracteres" }, titulo_anuncio: { type: "string", description: "título, até 40 caracteres" }, botao: { type: "string" },
              oferta: { type: "string" }, publico: { type: "string" }, url_destino: { type: "string" }, direcao_editor: { type: "string" }, data: date, origem_post: { type: "string", description: "link do post orgânico de origem, se for o caso" },
              hipotese: { type: "string", description: "o que este anúncio testa, em 1 frase" }, persona: { type: "string", description: "para quem fala" }, referencia: { type: "string", description: "link do anúncio ou post que inspirou" },
              imagem_cliente: { type: "string", enum: ["nao_usa", "autorizada", "falta"], description: "se usa foto ou vídeo de cliente, e se a autorização existe" },
            },
          },
        },
      },
    },
    needs: "creator:producao",
    run: async (ctx, a) => {
      const acc: any = await account(ctx, a.perfil_id);
      const { data: camp, error: ce } = await ctx.sb.from("ad_campaigns").select("id, nome, objetivo, oferta, destino_url").eq("id", a.campanha_id).eq("account_id", a.perfil_id).maybeSingle();
      if (ce || !camp) fail("Campanha não encontrada. Crie com salvar_campanha_anuncio ou veja os ids em ler_anuncios.");
      const { data: existentes } = await ctx.sb.from("content_ideas").select("ad_brief").eq("account_id", a.perfil_id).eq("is_ad", true);
      const ja = (existentes || []).filter((x: any) => x.ad_brief?.campanha_id === camp!.id);
      const status_id = await statusFor(ctx, "roteiro");
      const out: any[] = [];
      for (const ad of (a.anuncios || []).slice(0, 12)) {
        const codigo = proximoCodigo([...ja, ...out.map((o) => ({ ad_brief: { codigo: o.codigo } }))]);
        const ganchos = (Array.isArray(ad.ganchos) ? ad.ganchos : []).map((g: any) => String(g).trim()).filter(Boolean).slice(0, 5);
        const brief: AdBrief = {
          campanha_id: camp!.id, codigo, conceito: clip(ad.conceito, 300) || undefined, angulo: ad.angulo, formato_ad: ad.formato_ad,
          objetivo: objetivoDe(camp!.objetivo)?.l, oferta: clip(ad.oferta || camp!.oferta, 500) || undefined, publico: clip(ad.publico, 300) || undefined,
          botao: clip(ad.botao || objetivoDe(camp!.objetivo)?.botao, 60) || undefined, ganchos: ganchos.join("\n") || undefined,
          texto: clip(ad.texto, 500) || undefined, titulo: clip(ad.titulo_anuncio, 80) || undefined, origem_post: clip(ad.origem_post, 300) || undefined,
          hipotese: clip(ad.hipotese, 300) || undefined, persona: clip(ad.persona, 200) || undefined, referencia: clip(ad.referencia, 400) || undefined,
          imagem_cliente: ["nao_usa", "autorizada", "falta"].includes(ad.imagem_cliente) ? ad.imagem_cliente : undefined,
        };
        const destino = ad.url_destino || camp!.destino_url;
        if (destino) brief.url_destino = comUtm(destino, camp!.nome, codigo);
        Object.keys(brief).forEach((k) => (brief as any)[k] === undefined && delete (brief as any)[k]);
        const cenas: any[] = Array.isArray(ad.cenas) ? ad.cenas.slice(0, 20) : [];
        const roteiro = cenas.length ? tabelaRoteiro(cenas) : ad.roteiro || "";
        const formato = ad.formato_ad === "video_9x16" ? "Reels" : ad.formato_ad === "carrossel" ? "Carrossel" : "Foto";
        const body = `**Anúncio ${codigo}** · **Campanha:** ${camp!.nome} · **Ângulo:** ${ANGULOS.find((x) => x.k === ad.angulo)?.l || ad.angulo} · **Formato:** ${FORMATOS_AD.find((x) => x.k === ad.formato_ad)?.l || ad.formato_ad}${ad.conceito ? `\n\n**Conceito:** ${ad.conceito}` : ""}\n\n**Gancho:** ${ad.gancho || ganchos[0] || "-"}\n\n**Roteiro:**\n${roteiro || "-"}\n\n_${ORIGIN}_`;
        const row: Record<string, any> = { account_id: a.perfil_id, is_ad: true, ad_brief: brief, title: clip(`${codigo} · ${ad.titulo}`, 120), format: formato, hook: clip(ad.gancho || ganchos[0], 300), body, kind: "copy", pillar: clip(camp!.nome, 80), funcao: ["engajamento", "reconhecimento"].includes(camp!.objetivo) ? "alcancar" : "proximo_passo" };
        if (ad.data) row.planned_for = ad.data;
        if (ad.direcao_editor) row.editor_brief = clip(ad.direcao_editor, 4000);
        if (status_id) row.status_id = status_id;
        let id = ad.conteudo_id as string | undefined;
        if (id) {
          const { error } = await ctx.sb.from("content_ideas").update(row).eq("id", id);
          if (error) fail(error.message);
        } else {
          const { data, error } = await ctx.sb.from("content_ideas").insert(row).select("id").single();
          if (error) fail(error.message);
          id = data?.id;
        }
        const planos = id && cenas.length ? await refazerFolha(ctx, id, roteiro) : 0;
        out.push({ id, codigo, nome_no_gerenciador: nomeNoGerenciador(acc?.username || "", camp!.nome, brief), url_destino: brief.url_destino || null, checagem: checarAnuncio({ ad_brief: brief }), planos });
      }
      const novos = (a.anuncios || []).slice(0, 12).map((x: any) => ({ ad_brief: { angulo: x.angulo, formato_ad: x.formato_ad } }));
      return { ok: true, anuncios: out, diversidade_da_campanha: diversidade([...ja, ...novos]), onde: `${HUB_URL}/creator/anuncios?perfil=${a.perfil_id}` };
    },
  },
  {
    name: "salvar_leitura_anuncios",
    title: "Salvar leitura do Gerenciador",
    description: "Grava a leitura semanal do Gerenciador de Anúncios de um perfil: o período, os totais e uma linha por anúncio com os números reais (gasto, impressões, alcance, frequência, cliques e CTR do link, CPM, views de 3 s, ThruPlay, conversas, compras, receita, cadastros). O HUB acha o card de cada anúncio pelo código no nome e sugere a decisão (aprendendo, escalar, manter, trocar gancho, repor criativo, pausar) com o motivo; mande decisao/motivo só se a sua leitura for diferente. Mande também o texto da leitura (o que fazer na semana). Números só do Gerenciador ou da exportação; nunca invente.",
    inputSchema: {
      type: "object", required: ["perfil_id", "anuncios"],
      properties: {
        perfil_id: { type: "string" }, campanha_id: { type: "string" }, de: date, ate: date,
        fonte: { type: "string", enum: ["meta_mcp", "exportacao", "manual"], default: "meta_mcp" },
        totais: { type: "object", properties: { gasto: { type: "number" }, impressoes: { type: "number" }, alcance: { type: "number" }, frequencia: { type: "number" }, cliques_link: { type: "number" }, conversas: { type: "number" }, compras: { type: "number" }, receita: { type: "number" }, cadastros: { type: "number" } } },
        anuncios: { type: "array", minItems: 1, maxItems: 60, items: linhaProps },
        texto: { type: "string", description: "Leitura em Markdown: o que escalar, pausar, repor e qual gancho testar" },
      },
    },
    needs: "creator:producao",
    run: async (ctx, a) => {
      await account(ctx, a.perfil_id);
      let camp: any = null;
      if (a.campanha_id) {
        const { data } = await ctx.sb.from("ad_campaigns").select("id, objetivo, alvo, nome").eq("id", a.campanha_id).eq("account_id", a.perfil_id).maybeSingle();
        if (!data) fail("Campanha não encontrada. Veja os ids em ler_anuncios.");
        camp = data;
      }
      const { data: cards } = await ctx.sb.from("content_ideas").select("id, ad_brief").eq("account_id", a.perfil_id).eq("is_ad", true);
      const porCodigo = new Map<string, string>();
      (cards || []).forEach((c: any) => { if (c.ad_brief?.codigo && (!camp || c.ad_brief?.campanha_id === camp.id)) porCodigo.set(String(c.ad_brief.codigo).toUpperCase(), c.id); });
      const linhas = (a.anuncios || []).slice(0, 60).map((l: LinhaLeitura) => {
        const cod = (l.codigo || /\bA\d{2,3}\b/i.exec(l.nome || "")?.[0] || "").toUpperCase();
        const sugerida = decidir(l, { objetivo: camp?.objetivo, alvo: camp?.alvo });
        return { ...l, codigo: cod || undefined, conteudo_id: l.conteudo_id || porCodigo.get(cod) || null, decisao: l.decisao || sugerida.decisao, motivo: l.motivo || sugerida.motivo, decisao_sugerida: sugerida.decisao };
      });
      const { data, error } = await ctx.sb.from("ad_readings").insert({ account_id: a.perfil_id, campaign_id: camp?.id || null, de: a.de || null, ate: a.ate || null, fonte: a.fonte || "meta_mcp", totais: a.totais || {}, anuncios: linhas, texto: clip(a.texto, 12000) }).select("id").single();
      if (error) fail(error.message);
      const resumo: Record<string, number> = {};
      linhas.forEach((l: any) => (resumo[l.decisao] = (resumo[l.decisao] || 0) + 1));
      return { ok: true, id: data?.id, decisoes: resumo, sem_card: linhas.filter((l: any) => !l.conteudo_id).map((l: any) => l.nome || l.codigo), onde: `${HUB_URL}/creator/anuncios?perfil=${a.perfil_id}` };
    },
  },
);

export function allowed(t: Tool, acc: Access) {
  if (!t.needs || acc.role === "superadmin") return true;
  if (t.needs === "creator") return hubAllowed(acc.tools, "creator");
  return can(acc.tools, t.needs);
}

export function listTools(acc: Access) {
  return TOOLS.filter((t) => allowed(t, acc)).map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: t.inputSchema,
    annotations: { title: t.title, readOnlyHint: !!t.readOnly, destructiveHint: false, idempotentHint: !!t.readOnly, openWorldHint: false },
    ...(t.meta ? { _meta: t.meta } : {}),
  }));
}

/** campos novos do card (28/11): publicação, direção de edição e Motion, anúncio */
/** referência do vídeo (pré-edição) vai em tech_brief.referencia, sem apagar o resto da direção técnica */
async function comReferencia(ctx: Ctx, id: string | null, referencia: any): Promise<Record<string, any>> {
  const r = String(referencia || "").trim().slice(0, 600);
  if (r.length < 4) return {};
  const { data } = id ? await ctx.sb.from("content_ideas").select("tech_brief").eq("id", id).maybeSingle() : { data: null as any };
  return { tech_brief: { ...((data as any)?.tech_brief || {}), referencia: r } };
}

function camposDoCard(a: any) {
  const out: Record<string, any> = {};
  const hhmm = String(a.horario || "").match(/^(\d{1,2})[:h](\d{2})?/);
  if (hhmm && Number(hhmm[1]) < 24) out.publish_time = `${hhmm[1].padStart(2, "0")}:${hhmm[2] || "00"}`;
  const tags = String(a.hashtags || "").match(/#?[\p{L}\d_]+/gu)?.map((t) => (t.startsWith("#") ? t : "#" + t)).slice(0, 5);
  if (tags?.length) out.hashtags = tags.join(" ");
  if (a.direcao_editor) out.editor_brief = clip(a.direcao_editor, 4000);
  if (a.direcao_motion) out.motion_brief = clip(a.direcao_motion, 2000);
  if (a.anuncio && typeof a.anuncio === "object") {
    const keys = ["objetivo", "publico", "oferta", "botao", "ganchos", "texto", "titulo"];
    const ad: Record<string, string> = {};
    for (const k of keys) if (a.anuncio[k]) ad[k] = clip(String(a.anuncio[k]), 1000) as string;
    out.is_ad = true; out.ad_brief = ad;
  }
  return out;
}
