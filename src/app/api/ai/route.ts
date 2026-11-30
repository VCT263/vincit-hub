import { NextResponse } from "next/server";
import { callClaude, extractJson, aiQuotaExceeded, QUOTA_MSG, withAIQueue } from "@/lib/ai";
import { AGENTS } from "@/lib/agents";
import { FORMATS, CATS, MIDIAS, FORMAT_MIDIA, formatBrief } from "@/lib/formats";
import { EXAMPLES } from "@/lib/formats-examples";
import { BRIEFING, briefingText } from "@/lib/briefing";
import { createClient } from "@/lib/supabase/server";
import { brandPrompt } from "@/lib/brandPrompt";
import { BRIEF_IA } from "@/lib/design";
import { knowledgeText, TYPE_SYSTEMS } from "@/lib/brand-knowledge";
import { LOGO_VETADAS } from "@/lib/brand-coerencia";
import { promptTurno, promptBriefing, limparProposta } from "@/lib/entrevista";
import { FORMATO_ROTEIRO } from "@/lib/roteiro";
import { regrasTexto, modeloClienteDe } from "@/lib/regrasMarketing";

export const maxDuration = 300;

function postsTable(posts: any[]) {
  return (posts || []).slice(0, 40).map((p) =>
    `- ${p.posted_at?.slice(0, 10) || "?"} | ${p.media_type || "?"} | curtidas ${p.like_count ?? "-"} | coment. ${p.comments_count ?? "-"} | alcance ${p.reach ?? "-"} | salvos ${p.saved ?? "-"} | compart. ${p.shares ?? "-"} | views ${p.plays ?? "-"} | "${(p.caption || "").replace(/\s+/g, " ").slice(0, 160)}"`
  ).join("\n");
}

async function handle(req: Request) {
  try {
    const { task, data } = await req.json();
    if (await aiQuotaExceeded(await createClient())) return NextResponse.json({ error: QUOTA_MSG }, { status: 429 });
    // marca do Design ligada ao perfil: o direcionamento vai junto de todo pedido (27/11)
    const marca = data?.account?.id ? (await (await createClient()).from("design_projects").select("data").eq("kind", "marca").is("archived_at", null).eq("data->>perfil_id", data.account.id).limit(1).maybeSingle()).data : null;
    const ctxMarca = marca?.data ? `\n\n${brandPrompt(marca.data)}\n` : "";
    // pesos de marketing, modelo de negócio, metas e regras duras do perfil (29/11)
    const ctxRegras = data?.account ? `\n\nREGRAS DE MARKETING DO PERFIL:\n${regrasTexto(data.account.briefing, await modeloClienteDe(await createClient(), data.account.id))}\n` : "";
    const ctx = (data?.account ? `Perfil: @${data.account.username}${data.account.niche ? ` | Nicho: ${data.account.niche}` : ""}${data.account.goals ? ` | Objetivos: ${data.account.goals}` : ""}${data.account.followers_count ? ` | Seguidores: ${data.account.followers_count}` : ""}${data.account.brand_voice ? `\nVoz da marca: ${data.account.brand_voice}` : ""}${data.account.briefing ? `\n${briefingText(data.account.briefing)}` : ""}` : "") + ctxMarca + ctxRegras;

    if (task === "profile_diagnosis") {
      const text = await callClaude({
        maxTokens: 5000,
        prompt: `${ctx}\n\nÚltimos posts e métricas:\n${postsTable(data.posts) || "(sem posts sincronizados)"}\n\nFaça um diagnóstico estratégico do perfil em markdown com as seções:\n## Resumo\n## O que está funcionando (com evidências dos números)\n## O que não está funcionando\n## Padrões de formato, tema e gancho\n## Leitura de funil (views altas e poucos seguidores = problema de perfil; poucas views = problema de gancho/conteúdo; compartilhamentos e seguidores por alcance)\n## Outliers (posts acima de 2x a mediana de views/alcance e o que têm em comum)\n## Melhores dias/horários (se der para inferir)\n## Plano de ação para as próximas 2 semanas (lista numerada, concreta)\n## 5 ideias de posts com gancho\nSiga os pesos das regras de marketing (envios por alcance primeiro, depois tempo assistido, views, curtidas e salvamentos por alcance) e abra o Resumo com as 2 metas do perfil: valor atual pelos números e o alvo. Seja específico e use os números.`,
      });
      return NextResponse.json({ text });
    }

    if (task === "trends") {
      const text = await callClaude({
        webSearch: true,
        maxTokens: 6000,
        prompt: `${ctx}\nNicho/tema: ${data.niche}\nPúblico: ${data.audience || "não informado"}\nFoco: ${data.focus || "geral"}\nData de hoje: ${new Date().toISOString().slice(0, 10)}\n\nPesquise na web as tendências ATUAIS de conteúdo no Instagram para esse nicho no Brasil (formatos em alta, áudios/trends de Reels, temas em discussão, datas próximas relevantes). Depois responda SOMENTE com um JSON:\n{"resumo":"2-3 frases sobre o cenário","tendencias":[{"titulo":"...","por_que":"por que está em alta e evidência","formato":"Reels|Carrossel|Stories|Foto|Live","gancho":"gancho pronto","ideia":"como a VINCIT/perfil pode aplicar, em 2-3 frases","urgencia":"alta|media|baixa"}]}\nTraga de 6 a 10 tendências.`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "reference") {
      const text = await callClaude({
        maxTokens: 4000,
        prompt: `${ctx}\nAnalise esta referência de conteúdo:\nTítulo: ${data.title}\nPerfil: ${data.handle || "-"}\nURL: ${data.url || "-"}\nFormato: ${data.format || "-"}\n${data.views ? `Views: ${data.views}` : ""}${data.followers ? ` | Seguidores do perfil: ${data.followers}` : ""}${data.median_views ? ` | Mediana de views do perfil: ${data.median_views}` : ""}\nConteúdo (legenda/transcrição/descrição):\n"""${data.content || ""}"""\n\nResponda SOMENTE com JSON:\n{"gancho":"qual é o gancho e por que prende","estrutura":["passo 1","passo 2"],"por_que_funciona":"...","gatilhos":["curiosidade","..."],"modelo_de_copy":"template reutilizável com [colchetes] nas partes variáveis","adaptacoes":["ideia adaptada 1","ideia 2","ideia 3"],"formula_gancho":"nome da fórmula do gancho (ex.: contradição, número específico, mistério, POV)","formatos_criativos":["cartas das 32 que a referência usa"],"sinais_de_tendencia":["..."],"nota":0-10}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "copy") {
      const text = await callClaude({
        maxTokens: data.format === "YouTube" ? 7000 : 4000,
        prompt: `${ctx}\nCrie o conteúdo:\nTema: ${data.topic}\nFormato: ${data.format}\nObjetivo: ${data.goal}\nTom: ${data.tone}\n${data.keyword ? `CTA de automação: pedir para comentar a palavra "${data.keyword}" para receber no direct.` : ""}\n${data.reference ? `Use como referência de estrutura:\n${data.reference}` : ""}\n\nMétodo:\n- Ganchos de até 12 palavras, cada um com uma fórmula diferente (contradição, número específico, erro comum, segredo/bastidor, mistério, POV, pergunta que dói, antes × depois…). Indique a fórmula entre parênteses.\n- ${data.format === "YouTube" ? "Vídeo longo para YouTube: 3 títulos de até 60 caracteres (régua 4U), 3 ideias de thumbnail (texto de até 4 palavras + descrição da imagem), gancho dos primeiros 30 segundos (promessa + prova do que vem), roteiro em capítulos com minutagem, um re-gancho a cada ~2 minutos, CTA no meio e no fim, descrição com palavras-chave e capítulos." : data.format === "Carrossel" ? "Carrossel de 7 a 10 slides: slide 1 título-gancho com promessa concreta, uma ideia por slide, um slide de virada (efeito A-há), penúltimo com resumo em checklist, último com um único CTA; sugestão visual entre colchetes." : data.format === "Reels" ? `${FORMATO_ROTEIRO}\n- Gancho nos 2 primeiros segundos; ~2,5 palavras por segundo de fala.` : "Conteúdo direto, uma ideia central."}\n- Legenda: 1ª linha funciona sozinha (até 125 caracteres), diga se o trabalho da legenda é complementar o vídeo ou converter, um único CTA.\n- SEO: 3 palavras-chave para usar na 1ª linha, no texto na tela e no texto alternativo + até 5 hashtags específicas.\n\nEntregue em markdown:\n## 5 opções de gancho\n${data.format === "YouTube" ? "## 3 títulos\n## 3 thumbnails\n## Gancho (0–30s)\n## Roteiro por capítulos (minutagem · cena/visual · fala · re-ganchos)\n## CTA\n## Descrição com capítulos e palavras-chave" : `## ${data.format === "Carrossel" ? "Texto slide a slide" : data.format === "Reels" || data.format === "Stories" ? "Roteiro (tabela: tempo · etapa · fala · direção · B-roll · texto na tela)" : "Conteúdo"}\n## Legenda pronta\n## CTA\n## Palavras-chave e hashtags (até 5)`}${data.format_card ? `\n\nUse o formato criativo \"${data.format_card}\" na construção do roteiro e explique em 1 linha como ele foi aplicado.` : ""}`,
      });
      return NextResponse.json({ text });
    }

    if (task === "automation_copy") {
      const text = await callClaude({
        maxTokens: 1200,
        prompt: `${ctx}\nCrie as mensagens de uma automação de Instagram. Quando alguém comentar "${data.keyword}" no post, o perfil responde publicamente e envia uma DM.\nO que será entregue: ${data.offer}\n${data.link ? `Link: ${data.link}` : ""}\nResponda SOMENTE com JSON: {"public_reply":"resposta curta e variada para o comentário, até 80 caracteres, sem link, avisando que mandou no direct","dm_message":"mensagem de direct calorosa, até 500 caracteres, que ENTREGA o prometido logo na primeira frase (sem exigir seguir ou responder antes)${data.link ? " e menciona que o link segue abaixo" : ""}, e termina com uma pergunta leve que abre conversa"}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "agent") {
      const ag = AGENTS.find((a) => a.id === data.agent);
      if (!ag) return NextResponse.json({ error: "Agente desconhecido" }, { status: 400 });
      const text = await callClaude({
        webSearch: !!ag.web,
        maxTokens: 5000,
        prompt: `${ag.prompt}\n\n${ctx}\nData de hoje: ${new Date().toISOString().slice(0, 10)}\n\nPedido:\n"""${data.input || ""}"""\n\nResponda em markdown, pronto para usar.`,
      });
      return NextResponse.json({ text });
    }

    if (task === "format_apply") {
      const f = FORMATS.find((x) => x.id === data.card);
      const f2 = data.card2 ? FORMATS.find((x) => x.id === data.card2) : null;
      if (!f) return NextResponse.json({ error: "Carta desconhecida" }, { status: 400 });
      const desc = (x: typeof f) => `Carta ${x.n} · ${x.name} (${CATS[x.cat].l}${x.source ? ` · ${x.source}` : ""})\nEssência: ${x.essence}\nPor que funciona: ${x.why}\nComo aplicar: ${x.how.join(" ")}\nExemplo de estrutura: ${(EXAMPLES[x.id] || []).map(([a, b]) => `${a}: ${b}`).join(" | ")}`;
      const text = await callClaude({
        maxTokens: data.format === "YouTube" ? 7000 : 3500,
        prompt: `${ctx}\nAplique o formato criativo abaixo${f2 ? " combinado com o segundo" : ""} ao tema.\n\n${desc(f)}${f2 ? `\n\n${desc(f2)}` : ""}\n\nTema: ${data.topic}\nFormato de entrega: ${data.format || "Reels"}\nObjetivo: ${data.goal || "alcance e conexão"}\n\nEntregue em markdown:\n## Ideia em 1 frase\n## 3 opções de gancho\n${data.format === "YouTube" ? "## Título e thumbnail (3 opções)\n## Roteiro por capítulos (minutagem · cena/visual · fala · re-ganchos a cada ~2 min)\n## Dicas de gravação e edição para essa carta\n## Descrição com capítulos" : data.format === "Carrossel" || data.format === "Foto" ? "## Texto slide a slide (com sugestão visual)\n## Dicas de design para essa carta\n## Legenda (1ª linha forte, 1 CTA, até 5 hashtags)" : `## Roteiro (tabela: tempo · etapa · fala · direção · B-roll · texto na tela)\n${FORMATO_ROTEIRO}\n## Dicas de gravação e edição para essa carta\n## Legenda (1ª linha forte, 1 CTA, até 5 hashtags)`}\n## Por que essa carta funciona aqui (2 linhas)`,
      });
      return NextResponse.json({ text });
    }

    if (task === "format_suggest") {
      const text = await callClaude({
        maxTokens: 2500,
        prompt: `${ctx}\nTema: ${data.topic}\nFormato de entrega: ${data.format || "qualquer"}\n\nBiblioteca de cartas (número. nome (categoria) [mídias]: essência):\n${formatBrief(data.format ? FORMAT_MIDIA[data.format] : undefined)}\n\nEscolha 3 combinações diferentes de 2 ou 3 cartas que deixariam esse tema original e fora do padrão. Misture categorias (ex.: um gancho + uma estrutura + um recurso visual). Responda em markdown, para cada combinação:\n### Combinação N: nome curto\n**Cartas:** número e nome de cada\n**Ideia:** 2-3 frases descrevendo o vídeo/post\n**Gancho:** frase pronta\nNo fim, 1 linha dizendo qual das 3 você gravaria primeiro e por quê.`,
      });
      return NextResponse.json({ text });
    }

    if (task === "growth_plan") {
      const sb = await createClient();
      const { data: diag } = data.account?.id ? await sb.from("profile_diagnoses").select("result,created_at").eq("account_id", data.account.id).order("created_at", { ascending: false }).limit(1) : { data: null as any };
      const dg = diag?.[0]?.result;
      const diagText = dg ? `\nÚltimo Raio-X do perfil (${diag[0].created_at.slice(0, 10)}): ${dg.resumo || ""}\nNotas por eixo: ${(dg.eixos || []).map((e: any) => `${e.key} ${e.nota ?? "sem informação"}${e.lacunas?.length ? ` (lacunas: ${e.lacunas.join("; ")})` : ""}`).join(" | ")}\nPrioridades: ${(dg.prioridades || []).join("; ")}${dg.nicho?.lacuna ? `\nEspaço livre no nicho: ${dg.nicho.lacuna}` : ""}\nA estratégia deve atacar as lacunas e prioridades do Raio-X.` : "";
      const { data: posts } = data.account?.id ? await sb.from("ig_posts").select("posted_at,media_type,like_count,comments_count,reach,saved,shares,plays,caption").eq("account_id", data.account.id).order("posted_at", { ascending: false }).limit(40) : { data: [] as any[] };
      const text = await callClaude({
        maxTokens: 8000,
        prompt: `${ctx}\nSeguidores atuais: ${data.account?.followers_count ?? "não informado"}\nMeta definida pelo usuário: ${data.goal || "não informada (proponha uma meta realista)"}\nHorizonte: ${data.horizon || 90} dias\nTempo/recursos disponíveis: ${data.resources || "ver briefing"}\nÚltimos posts:\n${postsTable(posts || []) || "(sem métricas sincronizadas)"}${diagText}\n\nMonte uma ESTRATÉGIA DE CRESCIMENTO para este perfil do Instagram. Seja específico ao briefing; não invente números de resultados (estimativas devem ser marcadas como estimativa). Os 2 primeiros KPIs são as 2 metas do perfil (regras de marketing), com o atual calculado dos posts; as ações seguem o mix e nunca quebram as regras duras do modelo. Responda SOMENTE com JSON:\n{\n "diagnostico": "situação atual em 3-4 frases, citando dados quando houver",\n "posicionamento": "frase de posicionamento recomendada",\n "meta": {"principal": "meta SMART", "kpis": [{"nome": "...", "atual": "... ou ?", "alvo": "...", "como_medir": "..."}]},\n "alavancas": [{"nome": "Conteúdo|Perfil|Comunidade|Collabs|Automação|Anúncios|Outra", "acao": "...", "impacto": "alto|medio|baixo", "esforco": "alto|medio|baixo"}],\n "fases": [{"titulo": "Dias 1-30: ...", "foco": "...", "acoes": [{"id": "a1", "texto": "ação concreta e verificável"}]}],\n "cadencia": {"semana": "ex.: 3 Reels + 2 carrosséis + stories diários", "mix": "prova/ensino/opinião/história/oferta em %", "melhores_formatos": ["..."]},\n "series": [{"nome": "quadro recorrente", "ideia": "...", "frequencia": "..."}],\n "rotina_diaria": ["checklist de 15-20 min/dia"],\n "riscos": ["..."]\n}\nUse 3 fases (30/60/90 ou proporcional ao horizonte), 5-8 ações por fase, ids únicos.`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "content_calendar") {
      const days = data.period === "mes" ? 30 : 7;
      const start = data.start || new Date().toISOString().slice(0, 10);
      const cards = FORMATS.filter((f) => !data.formats?.includes("YouTube") || f.fmt.includes("longo")).map((f) => `${f.id}: ${f.name}`).join(", ");
      const text = await callClaude({
        maxTokens: data.period === "mes" ? 12000 : 6000,
        prompt: `${ctx}\nCrie o calendário de conteúdo de ${days} dias começando em ${start} (datas no formato AAAA-MM-DD).\nFrequência desejada: ${data.frequency || "ver briefing"}\nFormatos prioritários: ${(data.formats || []).join(", ") || "ver briefing"}\nFoco do período: ${data.focus || "crescimento e autoridade"}\n${data.strategy ? `Estratégia vigente:\n${data.strategy}\n` : ""}Equilibre o mix (prova, ensino, opinião, história, oferta — no máximo 1 oferta a cada 5), use os pilares do briefing, varie as cartas de formatos criativos e considere datas sazonais do período.\nCartas disponíveis (id: nome): ${cards}\n\nResponda SOMENTE com JSON: {"logica": "2 frases sobre a lógica do período", "posts": [{"data": "AAAA-MM-DD", "formato": "Reels|Carrossel|Stories|YouTube|Foto", "pilar": "...", "tipo": "prova|ensino|opiniao|historia|oferta", "titulo": "tema em até 80 caracteres", "gancho": "frase de abertura", "carta": "id da carta", "roteiro": "3-5 linhas com a estrutura do conteúdo", "cta": "um único CTA"}]}`,
      });
      return NextResponse.json(extractJson(text));
    }

    // entrevista de marca (/creator/entrevista): a próxima fala da entrevistadora e a proposta de briefing
    if (task === "entrevista_turno" || task === "entrevista_briefing") {
      const sb = await createClient();
      const { data: ent } = await sb.from("brand_interviews").select("id, account_id, turns").eq("id", data?.id).maybeSingle();
      if (!ent) return NextResponse.json({ error: "Entrevista não encontrada." }, { status: 404 });
      const { data: acc } = await sb.from("ig_accounts").select("id, username, name, niche, goals, brand_voice, briefing").eq("id", ent.account_id).maybeSingle();
      if (task === "entrevista_turno") {
        const text = await callClaude({ maxTokens: 600, prompt: promptTurno(acc, ent.turns || []) });
        const r = extractJson(text);
        return NextResponse.json({ fala: String(r?.fala || "Pode me contar um pouco mais?").slice(0, 800), tema: Number(r?.tema) || null, nota: String(r?.nota || "").slice(0, 400), fim: !!r?.fim });
      }
      const text = await callClaude({ maxTokens: 4000, prompt: promptBriefing(acc, ent.turns || []) });
      return NextResponse.json(limparProposta(extractJson(text)));
    }

    if (task === "briefing_draft") {
      const schema = BRIEFING.flatMap((sec) => sec.fields).map((f) => `"${f.k}": ${f.type === "chips" || f.type === "multi" ? "string[]" : "string"} // ${f.l}${f.options ? ` (uma de: ${f.options.join(" / ")})` : ""}`).join("\n");
      const text = await callClaude({
        maxTokens: 3000,
        prompt: `A partir do material abaixo, preencha o briefing estratégico de um perfil de Instagram. Use SOMENTE o que está no material ou é inferência direta e segura dele; deixe "" ou [] quando não houver informação. Nunca invente números, clientes ou resultados. Para campos com opções, use exatamente uma das opções.\n\nMaterial:\n"""${(data.text || "").slice(0, 12000)}"""\n\nResponda SOMENTE com JSON neste formato:\n{\n${schema}\n}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "brand_voice") {
      const text = await callClaude({
        maxTokens: 1200,
        prompt: `${ctx}\nAnalise os textos abaixo, escritos pela própria marca, e descreva a VOZ DA MARCA em no máximo 900 caracteres, como instruções para um redator: tom, pessoa (eu/nós/você), tamanho de frase, vocabulário e gírias usadas, palavras proibidas, uso de emoji, como abre e como fecha um texto. Não invente; baseie-se só nos textos.\n\nTextos:\n"""${data.samples || ""}"""\n\nResponda só com o texto da voz da marca, sem título.`,
      });
      return NextResponse.json({ text });
    }

    if (task === "proposal_text") {
      const c = data.client || {};
      const text = await callClaude({
        maxTokens: 3000,
        prompt: `Você escreve propostas comerciais para a VINCIT, produtora audiovisual brasileira. Tom: profissional, próximo e confiante, sem exageros.\nProjeto: ${data.title}\nCliente: ${c.name || "-"}${c.company ? ` (${c.company})` : ""}${c.segment ? ` · segmento ${c.segment}` : ""}\nItens orçados: ${data.items || "-"}\nInvestimento total: ${data.total}\nContexto adicional: ${data.brief || "-"}\n\nResponda SOMENTE com JSON: {"intro":"abertura pessoal de 2-3 frases para o cliente","scope":"escopo em parágrafos curtos ou tópicos com hífen","deliverables":"lista de entregáveis com hífen, específica (duração, formatos, resolução, quantidade de revisões)","timeline":"cronograma por etapas com prazos estimados","payment_terms":"condições de pagamento sugeridas (ex.: 50% na aprovação e 50% na entrega) e forma de pagamento"}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "ecommerce_campaign") {
      const a = data.action || {};
      const phases = (k: string) => (a[k] || []).map((x: any) => x.t).join("; ") || "-";
      const text = await callClaude({
        maxTokens: 6000,
        prompt: `Você é estrategista de marketing de varejo de moda (loja física e online) no Brasil. Monte a campanha de uma ação comercial da loja ${data.store}.
Método da loja (Plano de 90 dias): toda ação tem antes (aquecimento, começando pelo menos 5 dias antes), durante e depois (pós-venda); chame primeiro quem já conhece a loja (clientes VIP e inativas); em datas de desconto, só peças selecionadas e desconto "até", nunca a coleção nova; presente por faixa de compra em vez de desconto quando possível; nada de antecipar liquidação.
${data.profile ? `Perfil da loja:\n${data.profile}\n` : ""}Ação: ${a.title} (${data.kind})
Data: ${a.date}${a.end_date ? ` até ${a.end_date}` : ""} · aquecimento a partir de ${a.warmup_date || "5 dias antes"}
Meta: ${a.goal ? `R$ ${a.goal}` : "não definida"}${a.goal_max ? ` (máxima R$ ${a.goal_max})` : ""}
Frase da ação: vou fazer ${a.do_what || "{{o quê}}"}, porque ${a.because || "{{motivo}}"}, oferecendo ${a.offering || "{{oferta}}"}, para ${a.audience || "{{público}}"}, mirando ${a.aiming || "{{resultado}}"}.
Fases já planejadas: antes: ${phases("before_items")} | durante: ${phases("during_items")} | depois: ${phases("after_items")}
Vitrine: ${a.vm_window || "não definida"}
Hoje: ${data.today}. Não sugira datas no passado.

Responda SOMENTE com JSON:
{"conceito":"nome curto da campanha","mensagem":"mensagem central em 1-2 frases","fases":[{"fase":"Antes|Durante|Depois","periodo":"datas","objetivo":"o que a fase precisa conseguir"}],"pauta":[{"data":"AAAA-MM-DD","fase":"Antes|Durante|Depois","canal":"Instagram|WhatsApp|E-mail|Loja","formato":"Reels|Carrossel|Stories|Foto|Live","titulo":"tema em até 80 caracteres","gancho":"frase de abertura","roteiro":"3-5 linhas com a estrutura ou as cenas","legenda":"legenda pronta para postar, no tom da loja","cta":"um único CTA"}],"whatsapp":[{"para":"VIP|Inativas|Todas","quando":"data ou momento","mensagem":"texto pronto, curto, com {{nome}}"}],"oferta":{"mecanica":"como funciona a oferta em 1-2 frases","faixas":[{"acima":500,"brinde":"o que ganha"}]},"equipe":{"briefing":"o que a equipe de vendas precisa saber e falar, 2-3 frases","objecoes":[{"objecao":"o que a cliente diz","resposta":"como responder"}]},"vitrine":"sugestão de vitrine e VM em 1-2 frases","cuidados":["o que evitar nessa ação"]}
Pauta de 6 a 12 itens cobrindo as três fases, com no máximo 1 oferta direta a cada 3 conteúdos. Não invente números de resultado.`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "shot_list") {
      const media = (data.media || []).slice(0, 150).map((m: any) => `- ${m.name} (${m.kind}${m.tags?.length ? `; ${m.tags.join(", ")}` : ""})`).join("\n");
      const text = await callClaude({
        maxTokens: 3500,
        prompt: `Você é assistente de direção de uma produtora audiovisual. Faça a decupagem (lista de planos para gravar) do roteiro abaixo.\nFormato: ${data.format || "Reels 9:16"}\nTítulo: ${data.title || "-"}\nRoteiro:\n"""${(data.script || "").slice(0, 8000)}"""\n${media ? `\nArquivos disponíveis no banco de mídia da produtora (use o nome EXATO só quando servir de verdade):\n${media}\n` : ""}\nRegras:\n- Na ordem da montagem. Fala para a câmera e inserções (b-roll) separadas.\n- Enquadramento curto (ex.: Médio · olho, Close, Detalhe, Top shot, Plano aberto, POV).\n- Áudio: voz, som ambiente ou o efeito sonoro sugerido.\n- Não invente produto, local ou pessoa que o roteiro não cita; quando precisar, use {{marcador}}.\n- Entre 4 e 20 planos.\n\nResponda SOMENTE com JSON: {"planos":[{"descricao":"o que gravar","enquadramento":"...","audio":"...","midia":"nome exato do arquivo do banco ou vazio","notas":"dica curta de set ou vazio"}]}`,
      });
      return NextResponse.json(extractJson(text));
    }

    // leitura do mês para o relatório do cliente (Gestor › Clientes › Relatório); o prompt já vem montado com os números do mês
    if (task === "relatorio_mensal") {
      const text = await callClaude({ maxTokens: 1500, prompt: `${ctx}\n${String(data.prompt || "").slice(0, 12000)}` });
      return NextResponse.json({ text });
    }

    if (task === "ecommerce_closing") {
      const text = await callClaude({
        maxTokens: 3000,
        prompt: `Você é consultor de gestão de loja de moda. Escreva o fechamento do ${data.quarter} da loja ${data.store}, pelo método do Plano de 90 dias (meta mínima paga contas e pró-labore; meta = mínima + lucro; super meta vale prêmio).
Meses (metas e vendido informado no fechamento): ${JSON.stringify(data.months)}
Dados do trimestre (estoque, pró-labore, prioridades): ${JSON.stringify(data.quarter_data)}
Ações do calendário (meta e resultado): ${JSON.stringify(data.actions)}
Use só esses números; quando faltar um dado, diga que falta. Responda em markdown com:
## Resultado (vendido x meta mínima, meta e super meta, por mês e no total)
## Ações que funcionaram e as que não
## O que repetir e o que mudar
## Para o próximo trimestre (3 prioridades concretas)`,
      });
      return NextResponse.json({ text });
    }

    // Plataforma da marca: o Claude lê o briefing do cliente, pesquisa o nicho e propõe todos os campos; a equipe revisa
    if (task === "brand_platform") {
      const schema = BRIEF_IA().map((f) => `"${f.k}": ${f.type === "chips" || f.type === "multi" ? "string[]" : "string"} // ${f.l}${f.options ? ` (escolha entre: ${f.options.join(" / ")})` : ""}`).join("\n");
      const text = await callClaude({
        maxTokens: 9000,
        webSearch: true,
        prompt: `Você é estrategista-chefe de um estúdio de branding. Monte a PLATAFORMA da marca abaixo para a equipe só revisar e refinar.
Marca: ${data.nome || "(sem nome)"}
Respostas do cliente no briefing:
${String(data.respostas || "").slice(0, 12000) || "(o cliente ainda não respondeu; use o que a equipe já preencheu)"}
O que a equipe já preencheu na plataforma:
${String(data.brief || "").slice(0, 5000) || "(nada)"}
Estratégia (nicho, arquétipos, posição):
${String(data.estrategia || "").slice(0, 2000) || "(nada)"}

Como fazer:
1. Se você tiver a base de conhecimento da produtora (ferramenta cerebro_buscar), consulte antes o nicho e o tipo de marca.
2. Pesquise na internet o nicho e os concorrentes citados (até 5 buscas): como se apresentam, que cores e letras usam, o que prometem, e o espaço que sobra. Resuma em "pesquisa" (6 a 10 linhas, cite nomes reais; nada inventado).
3. Preencha todos os campos com base nas respostas do cliente. Escreva com a voz da marca, concreta, curta, sem jargão de agência. Onde a resposta do cliente já for boa, refine sem mudar o sentido.
4. Nunca invente números, clientes, prêmios ou resultados. Sem informação para um campo: "" ou [].
5. Nada de clichê de IA ('O resultado?', 'Não é X, é Y', 'jornada', 'elevar', 'potencializar', trios em sequência); no máximo 1 travessão no total.
6. resumo: 1 parágrafo de 4 a 6 frases (quem é, para quem, o que defende, como quer ser lembrada). narrativa: o processo criativo em 4 blocos curtos separados por linha em branco, começando com "O que ouvimos:", "O que a pesquisa mostrou:", "A tensão:" e "A direção:"; cite as respostas do cliente e termine na direção visual e verbal que a marca deve seguir.
7. chips: 3 a 6 itens curtos. manifesto: 8 a 14 linhas curtas. frase_mae: até 12 palavras. pilares: exatamente 3. fala: 5 frases que a marca diria; nunca: 5 que nunca diria.
8. Estratégia profunda (como um estrategista de marca, não só designer): atributo = UMA palavra que guia tudo, seguida de ":" e do que ela significa para o cliente; vilao = uma ideia, costume ou mentira do mercado (nunca um concorrente); dor_cultural = a dor que o produto não resolve e a marca resolve (pertencimento, status, ser visto); posicionamento = frase de unicidade com "a única" ou "o único"; jornada = jornada do herói com o CLIENTE como herói e a marca como guia, uma linha por parte (Herói:, Mundo comum:, Vilão:, Guia:, Plano:, Chamado à ação:, Sucesso:, Fracasso evitado:); personagem = a marca como pessoa (idade, rotina, roupa, lugar); universo_valoriza e universo_rejeita = 4 a 6 itens; universo_estranho = o que seria estranho e o que é natural vindo da marca; flywheel = o ciclo em passos separados por "→" que volta ao primeiro; arquitetura = marca-mãe, filhas e onde cada uma aparece (se for marca única, diga isso). Use a história do fundador e a vantagem que o cliente contou; sem informação, deixe "".

Responda SOMENTE com JSON, com estas chaves:
{
${schema}
}`,
      });
      const r = extractJson(text) || {};
      const out: Record<string, any> = {};
      for (const f of BRIEF_IA()) {
        const v = r[f.k];
        if (f.type === "chips" || f.type === "multi") { if (Array.isArray(v)) out[f.k] = v.map((x: any) => String(x).trim()).filter(Boolean).slice(0, 12); }
        else if (typeof v === "string" && v.trim()) out[f.k] = v.trim().slice(0, 4000);
      }
      return NextResponse.json(out);
    }

    if (task === "brand_verbal") {
      const text = await callClaude({
        maxTokens: 5000,
        prompt: `Você é redator-chefe de um estúdio de branding. Escreva a expressão verbal completa da marca abaixo para o manual de marca, em português do Brasil, com a voz dela (não a sua).
Marca: ${data.nome}
Estratégia:
${(data.estrategia || "").slice(0, 3000)}
Briefing:
${(data.brief || "").slice(0, 5000)}
Regras:
- posicionamento no modelo "Para [público] que [necessidade], [marca] é [categoria] que [diferencial], porque [prova]"; cada parte curta e concreta.
- valores: 3 a 5, cada um com como a marca vive, comunica e influencia (uma frase cada, com ação concreta).
- arquetipos: para cada arquétipo da estratégia (use a chave: ${(data.arquetipos || []).join(", ") || "inocente, sabio, explorador, rebelde, mago, heroi, amante, bobo, cara_comum, cuidador, governante, criador"}), 1 a 2 frases de como ele aparece nesta marca na prática.
- manifesto: 8 a 16 linhas curtas, parágrafos separados por linha em branco, fecha com o lema; só se o briefing não trouxer manifesto.
- tom: 0 a 100 em formal(0)↔casual(100), serio(0)↔divertido(100), respeito: respeitoso(0)↔irreverente(100), energia: entusiasmado(0)↔objetivo(100); tom_porque com uma frase por eixo.
- somos: 5 pares "somos X, mas não Y" (Y é o exagero do traço, não o oposto).
- usamos: 12 palavras da marca; evitamos: 8 palavras ou expressões; trocas: 5 (em vez de / dizemos).
- situacoes: 4 (ex.: lançamento, atendimento, oferta, erro), com o tom e um exemplo real de frase.
- canais: 4 (Instagram, WhatsApp e mais 2 que a marca usa), com como falar ali e um exemplo de texto.
- reescritas: 3 textos genéricos de mercado reescritos do jeito da marca.
- Nada de clichê de IA ('O resultado?', 'Não é X, é Y', 'jornada', 'elevar', 'potencializar'), nada de exclamação em excesso, nenhum número inventado; use o que o briefing dá.
Responda SOMENTE com JSON: {"posicionamento":{"publico":"","necessidade":"","categoria":"","diferencial":"","prova":""},"valores":[{"valor":"","vive":"","comunica":"","influencia":""}],"arquetipos":{"chave":""},"manifesto":"","tom":{"formal":50,"serio":50,"respeito":50,"energia":50},"tom_porque":{"formal":"","serio":"","respeito":"","energia":""},"somos":[{"somos":"","nao":""}],"usamos":[],"evitamos":[],"trocas":[{"em_vez":"","dizemos":""}],"situacoes":[{"quando":"","tom":"","exemplo":""}],"canais":[{"canal":"","como":"","exemplo":""}],"reescritas":[{"generico":"","marca":""}]}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "brand_territories") {
      const text = await callClaude({
        maxTokens: 3000,
        prompt: `Você é diretor de criação de um estúdio de branding de nível Behance. Proponha 3 territórios criativos MUITO diferentes entre si para a marca abaixo. Território é a grande ideia: uma metáfora que vira forma, cor e tipografia, ligada à estratégia.
Marca: ${data.nome}
Estratégia:
${(data.estrategia || "").slice(0, 3000)}
Briefing:
${(data.brief || "").slice(0, 3000)}
Regras:
- Um território segue o código do nicho de propósito (ganho: reconhecível em 1 segundo; risco: virar mais uma), outro quebra o código (Zag; ganho: memorável; risco: estranhamento, pede constância), outro vem de fora do nicho (uma referência cultural, de material ou de ofício). Diga em "ideia" qual é qual e o risco.${data.codigo ? ` A equipe decidiu ${data.codigo === "quebrar" ? "QUEBRAR" : "SEGUIR"} o código: dois dos três territórios vão nessa direção.` : ""}
- Cores que o cliente não quer (campo "Cores e elementos a evitar") são proibidas na paleta, nem em tom parecido.
- Tipografia: respeite os tipos de letra que o cliente marcou${data.letras?.length ? ` (${String(data.letras.join(", ")).slice(0, 200)})` : ""}. Nunca proponha para logotipo: ${LOGO_VETADAS.join(", ")}.
- Cada território precisa conversar com o atributo único, o vilão e a narrativa da marca, quando houver.
- Cada um precisa ser desenhável: diga a direção de forma do símbolo (geometria, traço, peso), a direção de cor e a de tipografia (serifa, grotesca, script, mono) de modo concreto.
- Nada de clichê do nicho nem de frases genéricas de IA.
- busca: 3 buscas curtas em inglês para achar referências no Behance (ex.: "minimal fashion branding serif").
- paleta: 5 hex nesta ordem: primária, apoio, destaque, escuro (quase preto), claro (quase branco). Dê nome próprio às cores na ideia quando couber.
- tipo: escolha um sistema de 3 vozes (estrutura, editorial, gesto). Sistemas de referência: ${TYPE_SYSTEMS.map((t) => `${t.l} (${t.estrutura} + ${t.editorial}${t.gesto ? " + " + t.gesto : ""})`).join("; ")}.
${knowledgeText()}
Responda SOMENTE com JSON: {"territorios":[{"nome":"nome curto","ideia":"1-2 frases","metafora":"","palavras":["4 palavras visuais"],"forma":"","cor":"","tipo":"","busca":["","",""],"paleta":["#hex","#hex","#hex","#hex","#hex"]}]}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "brand_monograms") {
      const gostou = (data.gostou || []).slice(0, 4) as any[];
      const fonte = String(data.fonte || "").slice(0, 60), peso = Number(data.peso) || 400;
      const text = await callClaude({
        maxTokens: 12000,
        prompt: `Você é diretor de arte de um estúdio de branding de nível Behance. Desenhe 6 monogramas com as letras "${String(data.letras || "").slice(0, 3)}" da marca ${data.nome}, usando a tipografia escolhida: ${fonte}, peso ${peso}.
O briefing e a estratégia mandam.
${data.estrategia ? `Estratégia e território:\n${String(data.estrategia).slice(0, 3000)}\n` : ""}Briefing:
${(data.brief || "").slice(0, 3000)}
${data.refs?.length ? `Notas do moodboard:\n${data.refs.join("\n")}\n` : ""}${data.logotipo ? `Fonte do logotipo: ${data.logotipo}.\n` : ""}${gostou.length ? `Monogramas de que a pessoa gostou (pista de gosto, NÃO molde: não refaça nem varie estes):\n${gostou.map((g, i) => `${i + 1}. ${g.nome}${g.ideia ? ` (${String(g.ideia).slice(0, 300)})` : ""}\n${String(g.svg || "").slice(0, 3000)}`).join("\n")}\n` : ""}${data.nao?.length ? `Recusados (fuja do que têm em comum):\n${data.nao.slice(0, 8).map((x: string) => `- ${String(x).slice(0, 200)}`).join("\n")}\n` : ""}${data.nota ? `Pedido: ${String(data.nota).slice(0, 600)}\n` : ""}
Como desenhar:
- Todas as letras em <text> com font-family="${fonte}" e font-weight="${peso}". Nenhuma outra fonte.
- Cada monograma é uma ideia diferente tirada do briefing: letras que dividem um traço, encaixe por contraforma, corte que revela a segunda letra, uma letra dentro da outra, escala contrastante, alinhamento incomum, recorte por máscara feita com formas (path/rect na cor do fundo não; use clipPath só se necessário, sem filtros). Nada de só pôr as letras lado a lado ou sobrepostas.
- Moldura (círculo, selo) só quando a ideia pedir; no máximo 2 das 6.
- O monograma precisa ler as letras e funcionar a 16 px e em uma cor só.
${data.nao?.length || gostou.length ? `- Em "leitura" diga, em 1-2 frases, o gosto que você leu nos marcados.\n` : ""}Regras do SVG: um <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"> por monograma, sem width/height, só path, rect, circle, ellipse, polygon, line, g, text, clipPath, defs. No máximo 2 cores, sobre fundo claro (não desenhe o fundo).
${knowledgeText()}
Responda SOMENTE com JSON: {"leitura":"","conceitos":[{"nome":"nome curto","ideia":"a ideia e de onde vem no briefing, 1-2 frases","svg":"<svg ...>...</svg>"}]}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "brand_concepts" && data.leva) {
      const fonts = (data.fonts || []).join(", ");
      const L = data.leva;
      const n = Math.max(3, Math.min(8, Number(L.n) || 6));
      const gostou = (L.gostou || []).slice(0, 6) as any[];
      const text = await callClaude({
        maxTokens: 12000,
        prompt: `Você é diretor de arte de um estúdio de branding de nível Behance. Esta é a leva ${Number(L.numero) || 2} de símbolos da marca. A pessoa marcou as opções de que gostou e as que recusou: aprenda o gosto dela e proponha ${n} ideias de símbolo inéditas, mais alinhadas ao que ela quer.
Marca: ${data.nome}
O briefing e a estratégia mandam: nenhuma opção pode sair deles, mesmo que o gosto puxe para outro lado.
${data.estrategia ? `Estratégia e território:\n${String(data.estrategia).slice(0, 3000)}\n` : ""}Briefing:
${(data.brief || "").slice(0, 3000)}
${data.refs?.length ? `Notas do moodboard:\n${data.refs.join("\n")}\n` : ""}
Escolhidas (gostou):
${gostou.map((g, i) => `${i + 1}. ${g.nome}${g.ideia ? ` (${String(g.ideia).slice(0, 300)})` : ""}${g.imagem ? " [imagem enviada, sem vetor: use o nome e a ideia]" : `\n${String(g.svg || "").slice(0, 3500)}`}`).join("\n")}
${L.nao?.length ? `Recusadas (fuja do que elas têm em comum):\n${L.nao.slice(0, 10).map((x: string) => `- ${String(x).slice(0, 200)}`).join("\n")}\n` : ""}${L.nota ? `Pedido para esta leva: ${String(L.nota).slice(0, 600)}\n` : ""}${L.historico?.length ? `Levas anteriores (o gosto que já apareceu):\n${L.historico.slice(-4).map((x: string) => `- ${String(x).slice(0, 600)}`).join("\n")}\n` : ""}
Como montar a leva:
- As escolhidas são pista de gosto, NÃO molde. Não redesenhe, não refine e não faça variações delas: nenhuma opção nova pode ter a mesma ideia, a mesma construção ou a mesma metáfora de uma escolhida ou recusada.
- Primeiro leia o que as escolhidas têm em comum em termos de qualidade (sensação, grau de abstração, peso, ritmo, tipo de raciocínio) e o que as recusadas têm que a pessoa não quer. Escreva isso em "leitura", em 1-2 frases simples.
- Depois volte ao briefing e ao direcionamento e crie ${n} ideias NOVAS, de caminhos diferentes entre si, que tenham essas qualidades. Cada uma parte de outra ideia do briefing (outra metáfora, outro gesto, outra palavra).
- Siga o pedido da leva quando houver.
- Em "base" diga qual qualidade das escolhidas a opção carrega (ex.: "o corte seco do Balanço"), nunca "versão de".
Regras do SVG:
- Um <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"> por símbolo, sem width/height, SÓ o símbolo. Letras em <text> só com font-family de UMA destas fontes do Google: ${fonts}.
- Só path, rect, circle, ellipse, polygon, line, g e text. Sem imagem, script, filtro, link ou fonte externa.
- Construção intencional, funciona em 16 px e em uma cor só. No máximo 2 cores, sobre fundo claro (não desenhe o fundo).
${knowledgeText()}
Responda SOMENTE com JSON: {"leitura":"o gosto que você leu, 1-2 frases","conceitos":[{"nome":"nome curto","base":"a qualidade das escolhidas que ela carrega","ideia":"a ideia nova e de onde vem no briefing, 1-2 frases","svg":"<svg ...>...</svg>"}]}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "brand_concepts") {
      const fonts = (data.fonts || []).join(", ");
      const text = await callClaude({
        maxTokens: 7000,
        prompt: `Você é diretor de arte de um estúdio de branding de nível Behance. A partir da estratégia e do território, proponha 4 símbolos bem diferentes entre si: 1) abstrato geométrico, 2) figurativo simplificado (ligado à metáfora), 3) um gesto ou forma que nasce de uma palavra do briefing, 4) selo ou emblema. Não faça monograma (letras): ele tem etapa própria.
Marca: ${data.nome}
${data.estrategia ? `Estratégia e território:\n${String(data.estrategia).slice(0, 3000)}\n` : ""}Briefing:
${(data.brief || "").slice(0, 3000)}
${data.refs?.length ? `Notas do moodboard:\n${data.refs.join("\n")}\n` : ""}Regras do SVG:
- Um <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"> por símbolo, sem width/height, SÓ o símbolo (o nome é desenhado em outra etapa). Se usar letra, só em <text> com font-family de UMA destas fontes do Google: ${fonts}.
- Só path, rect, circle, ellipse, polygon, line, g e text. Sem imagem, script, filtro, link ou fonte externa.
- Construção intencional: use uma grade (múltiplos de 20), formas que se repetem, ângulos e raios coerentes. Deve funcionar em 16 px e em uma cor só. No máximo 2 cores, sobre fundo claro (não desenhe o fundo).
- Nada de clichê do nicho (lâmpada, globo, engrenagem, folha genérica) a não ser que o território peça.
- O símbolo nasce da ideia, do nome ou de um gesto. Prefira um traço com intenção (corte, assimetria controlada, forma orgânica quando o conceito pede) a um ícone geométrico genérico.
${knowledgeText()}
Para cada símbolo dê uma paleta de 5 cores em hex (primária, apoio, destaque, escuro, claro) e um par de fontes da lista.
Responda SOMENTE com JSON: {"conceitos":[{"nome":"nome curto do caminho","ideia":"o conceito em 1-2 frases, ligando à estratégia","svg":"<svg ...>...</svg>","paleta":["#hex","#hex","#hex","#hex","#hex"],"fontes":{"titulo":"fonte","texto":"fonte"}}]}`,
      });
      return NextResponse.json(extractJson(text));
    }

    if (task === "carousel_copy") {
      const n = data.kind === "peca" ? 1 : Math.max(3, Math.min(10, Number(data.pages) || 6));
      const text = await callClaude({
        maxTokens: 2500,
        prompt: `Escreva ${n === 1 ? "o texto de uma peça estática" : `um carrossel de Instagram com ${n} páginas`} sobre: ${(data.tema || "").slice(0, 600)}
${data.brand ? `Marca e briefing:\n${String(data.brand).slice(0, 9000)}\n` : ""}Regras:
- ${n === 1 ? "Uma página só, com chamada forte." : "Página 1 é a capa com gancho de até 10 palavras; a última é a chamada (um único CTA); as do meio entregam o conteúdo, uma ideia por página."}
- Título com no máximo 60 caracteres, texto com no máximo 160. Kicker curto em caixa alta (ex.: 01, DICA, ERRO COMUM) ou vazio.
- layout: capa, texto, lista (itens separados por \n no body), citacao ou cta. bg: primaria, escuro, claro ou destaque, alternando para dar ritmo.
- Nada de números, depoimentos ou resultados inventados; use {{marcador}} quando faltar dado. Sem clichês de IA.
Responda SOMENTE com JSON: {"slides":[{"layout":"capa","kicker":"","title":"","body":"","bg":"primaria"}],"legenda":"legenda pronta, primeira linha até 125 caracteres, até 5 hashtags"}`,
      });
      return NextResponse.json(extractJson(text));
    }

    return NextResponse.json({ error: "Tarefa desconhecida" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Erro" }, { status: 500 });
  }
}

/** sem API paga: o pedido vai para a fila do Claude (conector VINCIT HUB) e volta para esta rota */
export const POST = withAIQueue("ai", handle);
