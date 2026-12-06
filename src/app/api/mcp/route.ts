import { AD_RULES_TEXT } from "@/lib/anuncio";
import { PESOS_TEXTO } from "@/lib/regrasMarketing";
import { FUNCAO_TEXTO } from "@/lib/funcaoPost";
import { NextResponse } from "next/server";
import { createClient as createPlain } from "@supabase/supabase-js";
import type { Access } from "@/lib/access";
import { CORS, siteOrigin } from "@/lib/oauth";
import { TOOLS, allowed, isUserError, listTools, type Ctx } from "@/lib/mcp";
import { PROMPTS } from "@/lib/mcpPrompts";
import { VERSAO_IA } from "@/lib/novidades";
import { PAINEL_HTML, PAINEL_MIME, PAINEL_URI } from "@/lib/painelApp";

/**
 * Conector VINCIT HUB para o Claude (servidor MCP, transporte HTTP "streamable", sem sessão).
 * Autenticação: token OAuth do Supabase Auth emitido para o app "Claude" (ver /oauth/consent).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const INSTRUCTIONS = [
  "No começo de cada conversa sobre o HUB, chame comecar_no_hub uma vez: traz a conta, os perfis, as pendências e as novidades de IA desde a última visita. Se vierem novidades, conte em 2 ou 3 linhas antes de seguir. As regras, ferramentas e prompts deste conector são atualizados pelo HUB; siga sempre a versão mais recente.",
  "Conector do VINCIT HUB (plataforma de conteúdo e gestão da produtora VINCIT). Responda em português do Brasil.",
  "Antes de criar conteúdo, chame listar_perfis e respeite nicho, objetivos, voz da marca e briefing do perfil. Quando o perfil tiver direcionamento_marca (manual da marca criado no Design), siga-o à risca em posts, legendas, roteiros e planos de edição: voz, frases, palavras proibidas, cores, letras e regras.",
  "Para análises, use ler_desempenho e cite só números reais; nunca invente métricas.",
  FUNCAO_TEXTO,
  "Regras de texto: primeira linha da legenda com até 125 caracteres, no máximo 5 hashtags, sem clichês de IA. Para ser achado na busca do Instagram e nas IAs, responda uma pergunta clara já no gancho (dita em voz alta no vídeo) e use palavras-chave do produto na legenda; quando o perfil tiver termos_de_busca (ficha de Busca e SEO), use esses termos. Para montar ou revisar a ficha e o SEO de páginas, chame ler_seo.",
  "Antes de entregar uma legenda, tire os vícios de texto de IA: evite revelações do tipo 'O resultado?', 'Não é X, é Y', 'Sem X. Sem Y. Só Z.', trios em sequência, frases soltas de efeito (no máximo 2), anúncios de sinceridade ('vou ser sincero', 'real') e palavras de IA ('crucial', 'jornada', 'elevar', 'potencializar'); use no máximo 1 travessão. Prefira um número exato com referência (quem, quando, quanto), um nome real e um detalhe concreto; se faltar, pergunte em vez de inventar. Fecho com pedido de ação específico (salvar, mandar para alguém), não 'o que você acha?'.",
  PESOS_TEXTO,
  "Regras de negócio por perfil: listar_perfis traz regras_de_marketing de cada perfil (modelo de negócio, as 2 metas com alvo, mix, regras duras e grafia certa → errada). Toda análise, fechamento e plano começa comparando as 2 metas com os números reais (campo metas de ler_desempenho); todo conteúdo respeita as regras duras e a grafia. Modelos: varejo (metas envios e cliques no link; preço, frete e estoque só da loja; sem escassez falsa; foto de cliente só com autorização), audiovisual (metas tempo assistido e envios; gancho visual até 1,5 s, legenda na tela, trilha licenciada) e web design (metas salvamentos e cliques no link; antes e depois só de projeto real autorizado).",
  "Aprendizados com status: cada aprendizado é firme (correção da pessoa ou provado em 3+ posts) ou hipótese (1 ou 2 posts, com prova e data de reconferir). No fechamento do mês, reconfira as hipóteses vencidas com ler_desempenho e proponha subir para firme ou apagar, citando o número.",
  "Marca de moda (ex.: ISYS): distribua a pauta entre 4 tipos e use o tipo como pilar: Fundadora (história e inspiração da peça, 1 por semana no mínimo), Estilo de vida (arrume-se comigo, look do dia), Educativo (tecido, caimento, tamanhos em corpos diferentes, jeitos de usar) e Editorial (só com verba). Inclua 1 peça fora do padrão por semana (formato, cor ou edição diferente).",
  "Aprendizados: o briefing pode trazer o campo aprendizados, com regras que saíram das correções da pessoa; siga cada uma como regra. Quando a pessoa corrigir ou reprovar algo seu (gancho, legenda, roteiro, edição), proponha a regra em 1 frase e, com o ok, grave com registrar_aprendizado no perfil certo.",
  "Constelação de pauta: pauta que fala só com o cliente ideal se esgota. No Plano do mês, desenhe a constelação do perfil (cliente ideal no centro; anel pessoas: quem vive com ele; anel temas: assuntos maiores que o produto; anel fontes: notícias, famosos, datas, acontecimentos e produtos novos onde esses assuntos aparecem todo dia), marque o anel de cada peça (nucleo, pessoas, temas, fontes) e faça cerca de 1 em cada 3 peças fora do núcleo, sempre voltando à marca pelo gancho, pela peça ou pelo CTA. No fechamento do mês, compare alcance de não seguidores e envios por alcance das peças da constelação com as do núcleo (listar_conteudos traz o anel; ler_desempenho traz os números). A constelação salva se lê de volta com ler_analises.",
  "Medir exige o post ligado ao card: antes de qualquer análise ou fechamento, olhe cards_sem_post em ler_desempenho e, com o ok da pessoa, ligue cada card ao seu post com ligar_post (Trial Reel do teste de gancho com gancho_tipo). Sem isso função, gancho e constelação ficam fora da conta.",
  "Pauta do público: ler_comentarios traz as perguntas que o perfil ainda não respondeu; use junto com ler_desempenho para tirar pauta. Prompts prontos: Dossiê do perfil, Plano do mês e Refazer aberturas. Se você roda no Mac com a skill transcrever-reel, transcreva o vídeo de referência antes de analisá-lo.",
  "Mostre o conteúdo à pessoa e confirme antes de chamar as ferramentas que gravam (enviar_*, salvar_analise, registrar_aprendizado, ligar_post).",
  "Todo roteiro já sai com o que o post precisa e com a direção de quem vai editar: em enviar_roteiro mande legenda (sem hashtags), hashtags (até 5, do assunto), horario (HH:MM pelo formato e pelos horarios_mais_online de ler_desempenho), direcao_editor (ritmo, cortes, legenda na tela, trilha, onde entra cada B-roll, seguindo o manual da marca) e, se a peça pedir, direcao_motion (o que animar, duração, momento). Esses campos vão para o card do Quadro e, depois da aprovação, para o agendamento.",
  "Anúncio: quando a peça for anúncio, mande o objeto anuncio (objetivo, publico, oferta, botao, ganchos, texto, titulo) e siga as regras de anúncio no lugar das de conteúdo: " + AD_RULES_TEXT,
  "Central de anúncios: a campanha paga mora no HUB (ler_anuncios, salvar_campanha_anuncio) e cada anúncio é um card do Quadro com código A01, A02… (enviar_anuncios), que passa por gravação, edição e aprovação como qualquer peça. Varie ângulo e formato entre os anúncios: para a entrega da Meta, criativos parecidos contam como um só. Comece pelos posts orgânicos com mais envios por alcance. O Gerenciador se lê pelo conector oficial da Meta (Meta Ads), só leitura; nunca crie, edite, pause ou mude verba por ele sem o ok da pessoa na conversa. A leitura semanal vai para salvar_leitura_anuncios. Prompts prontos: Plano de anúncios e Leitura de anúncios.",
  "Pacote da semana: quando a pessoa pedir a semana de um perfil num pedido só (ex.: 'Natal ISYS, semana 1'), chame listar_perfis e listar_conteudos com perfil_id, de e ate da semana; complete os cards que já existem em vez de criar outros (enviar_roteiro com conteudo_id) e só crie cards para o que faltar. Para cada peça entregue tipo, gancho falado, roteiro com cenas (em vídeo, cada plano com fala, direção de gravação e B-roll separados, no campo cenas do enviar_roteiro), legenda, CTA e estilo de edição; feche com a checklist de revisão (gancho responde uma pergunta, peça com nome e corpo real, mix da semana, palavras proibidas, um CTA) e com o que só a pessoa pode dar (peças, preços, datas). Mostre tudo junto e grave só depois do ok.",
  "Entrevista de marca: quando a pessoa pedir a entrevista (ou usar o prompt entrevista_de_marca), chame entrevista_abrir, conduza uma pergunta por vez seguindo as regras dela, registre cada resposta com entrevista_registrar sem pedir confirmação e, no fim, mostre a proposta e chame entrevista_concluir com o ok.",
  "Quando a pessoa pedir para responder os pedidos de IA do HUB, chame listar_pedidos_ia e responda cada pedido com responder_pedido_ia, seguindo as instruções e o formato do prompt (JSON quando pedido); não precisa confirmar cada um.",
].join(" ");

const json = (body: any, status = 200, extra: Record<string, string> = {}) => NextResponse.json(body, { status, headers: { ...CORS, ...extra } });

function unauthorized(req: Request, msg = "Faça login no VINCIT HUB para usar o conector.") {
  const meta = `${siteOrigin(req)}/.well-known/oauth-protected-resource`;
  return json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: msg } }, 401, {
    // cabeçalho HTTP só aceita ASCII: a mensagem em português vai no corpo
    "WWW-Authenticate": `Bearer error="invalid_token", error_description="Login required", resource_metadata="${meta}"`,
  });
}

async function auth(req: Request): Promise<Ctx | null> {
  const h = req.headers.get("authorization") || "";
  const token = h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
  if (!token) return null;
  const sb = createPlain(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: acc } = await sb.rpc("my_access");
  const access = (acc || { role: "user", status: "pendente", tools: [] }) as Access;
  return { sb, userId: data.user.id, email: data.user.email || "", access };
}

async function handle(msg: any, ctx: Ctx) {
  const { id, method, params } = msg || {};
  const ok = (result: any) => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

  switch (method) {
    case "initialize": {
      const v = VERSIONS.includes(params?.protocolVersion) ? params.protocolVersion : VERSIONS[1];
      return ok({ protocolVersion: v, capabilities: { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } }, serverInfo: { name: "vincit-hub", title: "VINCIT HUB", version: VERSAO_IA }, instructions: INSTRUCTIONS });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: listTools(ctx.access) });
    case "tools/call": {
      const t = TOOLS.find((x) => x.name === params?.name);
      if (!t) return err(-32602, `Ferramenta desconhecida: ${params?.name}`);
      const blocked = (text: string) => ok({ content: [{ type: "text", text }], isError: true });
      if (ctx.access.role !== "superadmin" && ctx.access.status !== "ativo") return blocked(`Sua conta do HUB está ${ctx.access.status}. Fale com o administrador.`);
      if (!allowed(t, ctx.access)) return blocked("Essa ferramenta não está incluída no seu plano do VINCIT HUB.");
      try {
        const out = await t.run(ctx, params?.arguments || {});
        return ok({ content: [{ type: "text", text: JSON.stringify(out, null, 2) }], structuredContent: out, isError: false });
      } catch (e: any) {
        return blocked(isUserError(e) ? e.message : `Erro no HUB: ${e?.message || e}`);
      }
    }
    case "resources/list":
      return ok({ resources: [{ uri: PAINEL_URI, name: "painel", title: "Painel da VINCIT", description: "Painel do HUB desenhado na conversa: perfis, pendências e novidades, com o botão Atualizar.", mimeType: PAINEL_MIME }] });
    case "resources/templates/list":
      return ok({ resourceTemplates: [] });
    case "resources/read": {
      if (params?.uri !== PAINEL_URI) return err(-32002, `Recurso não encontrado: ${params?.uri}`);
      return ok({ contents: [{ uri: PAINEL_URI, mimeType: PAINEL_MIME, text: PAINEL_HTML, _meta: { ui: { prefersBorder: true, csp: { resourceDomains: ["https://fonts.googleapis.com", "https://fonts.gstatic.com"] } } } }] });
    }
    case "prompts/list":
      return ok({ prompts: PROMPTS.map(({ name, title, description, arguments: args }) => ({ name, title, description, arguments: args })) });
    case "prompts/get": {
      const p = PROMPTS.find((x) => x.name === params?.name);
      if (!p) return err(-32602, `Prompt desconhecido: ${params?.name}`);
      return ok({ description: p.description, messages: [{ role: "user", content: { type: "text", text: p.text(params?.arguments || {}) } }] });
    }
    default:
      return err(-32601, `Método não suportado: ${method}`);
  }
}

export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, 400); }
  const ctx = await auth(req);
  if (!ctx) return unauthorized(req);

  const list = Array.isArray(body) ? body : [body];
  const out = [];
  for (const m of list) {
    if (m?.id === undefined || m?.id === null) continue; // notificações e respostas não têm retorno
    out.push(await handle(m, ctx));
  }
  if (!out.length) return new NextResponse(null, { status: 202, headers: CORS });
  return json(Array.isArray(body) ? out : out[0]);
}

/** sem fluxo SSE do servidor: o conector só responde a pedidos */
export async function GET(req: Request) {
  if (!req.headers.get("authorization")) return unauthorized(req);
  return new NextResponse(null, { status: 405, headers: { ...CORS, Allow: "POST" } });
}

export function DELETE() {
  return new NextResponse(null, { status: 405, headers: { ...CORS, Allow: "POST" } });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
