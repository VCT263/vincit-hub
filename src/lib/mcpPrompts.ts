/**
 * Prompts prontos do conector VINCIT HUB. Aparecem no Claude de quem liga o conector e são
 * servidos pelo HUB a cada pedido: quando o texto muda aqui, todo cliente recebe a versão nova
 * sem reinstalar. Tudo roda na assinatura do Claude de quem usa.
 */
import { promptConector } from "@/lib/entrevista";

type Arg = { name: string; description: string; required?: boolean };
export type McpPrompt = { name: string; title: string; description: string; arguments: Arg[]; text: (a: Record<string, string>) => string };

const perfilArg: Arg = { name: "perfil", description: "@ do perfil (opcional)", required: false };
const s = (v: any, n = 80) => (v ? String(v).slice(0, n) : "");

export const PROMPTS: McpPrompt[] = [
  {
    name: "criar_pagina", title: "Criar página",
    description: "Cria ou ajusta uma página, landing ou site no Design › Páginas e sites, com prévia e aprovação do cliente no HUB.",
    arguments: [{ name: "pagina", description: "nome ou id da página (opcional)", required: false }],
    text: (a) => `Vamos trabalhar em Páginas e sites do VINCIT HUB${a.pagina ? ` (${s(a.pagina, 80)})` : ""}. Chame paginas_pendentes (sem id para ver a lista e depois com o id da página certa). Siga a skill_criar_paginas que vem no resultado: se for a primeira versão, me mostre a ficha da página (objetivo, público, oferta e prova, seções em ordem, tom, destino) e espere meu ok; se for ajuste, leia os comentários abertos e o pedido e mexa só no que foi pedido. Escreva cada tela como HTML completo, celular primeiro, com a marca do manual e as fotos que vierem. Revise o texto contra os vícios de IA e grave com salvar_pagina, marcando os comentários atendidos. No fim, me mande o link do HUB e o link do cliente.`,
  },
  {
    name: "comecar_no_hub", title: "Começar no HUB",
    description: "Carrega sua conta, perfis, manual da marca, pendências e as novidades de IA do VINCIT HUB.",
    arguments: [],
    text: () => `Vamos trabalhar no VINCIT HUB. Chame comecar_no_hub (o resultado aparece como o painel da VINCIT aqui na conversa, com o botão Atualizar; se o painel não aparecer, me passe o link painel.hub) e me mostre, em poucas linhas: quem sou eu no HUB, meus perfis (com o quanto do briefing está pronto e se há manual da marca), o que está pendente e as novidades de IA desde a última vez. Depois sugira o próximo passo mais útil para esta semana e pergunte o que eu quero fazer.`,
  },
  {
    name: "dossie_do_perfil", title: "Dossiê do perfil",
    description: "Lê os posts e os comentários reais do perfil e devolve o que funcionou (ganchos, palavras, temas) e uma proposta de briefing para aprovar no HUB.",
    arguments: [perfilArg],
    text: (a) => `Monte o Dossiê do perfil${a.perfil ? ` ${s(a.perfil, 60)}` : ""}. Chame listar_perfis, ler_desempenho com 90 dias e ler_comentarios (se o perfil estiver conectado). Só com números e textos reais, escreva:
1. Os 5 posts que mais seguraram (envios por alcance, tempo assistido, curtidas e salvamentos por alcance), com o gancho de cada (a primeira linha da legenda) e o número que justifica.
2. Os padrões de abertura que funcionaram e os que morreram.
3. As palavras e expressões que o perfil e o público mais usam.
4. Os temas mais salvos e compartilhados e as perguntas que o público repete.
5. O que repetir e o que parar.
6. Manifesto contra os posts: se o briefing tiver manifesto (frase-mãe, problema, método/framework, o que não é, regras de ouro, indicadores), passe por cada elo da corrente (crença, problema, método, fronteira, voz, visual, rotina, prova) e diga se os posts sustentam, contradizem ou ignoram, citando um post. Aponte os 2 elos mais fracos e o que publicar para fortalecer cada um. Não peça de novo o que o briefing já tem.
Mostre e, com o meu ok, grave com salvar_analise (título "Dossiê do perfil"). Depois proponha só os campos do briefing que os posts sustentam (linguagem, pilares, formatos, provas, historias, padrao, oportunidades e, se ficar claro, dores, desejos e objecoes): chame entrevista_abrir com nova=true e entrevista_concluir com resumo começando por "Dossiê do perfil:" e citacoes com os ganchos que funcionaram. O briefing só muda quando eu aprovar na tela Entrevista do HUB.`,
  },
  {
    name: "plano_do_mes", title: "Plano do mês",
    description: "Monta o mês de conteúdo a partir da constelação de pauta do perfil, dos posts que funcionaram e das perguntas sem resposta nos comentários, e manda para o Quadro.",
    arguments: [perfilArg, { name: "mes", description: "Ex.: dezembro (opcional)", required: false }],
    text: (a) => `Monte o plano${a.mes ? ` de ${s(a.mes, 30)}` : " do próximo mês"}${a.perfil ? ` do perfil ${s(a.perfil, 60)}` : ""}. Chame listar_perfis (siga briefing, aprendizados e manual da marca), ler_desempenho com 90 dias, ler_comentarios e listar_conteudos do período para não repetir o que já está no Quadro. Antes da tabela, desenhe a constelação de pauta do perfil a partir do briefing (público, dores, desejos) e do que já funcionou: o cliente ideal no centro e 3 anéis, 1) pessoas que vivem com ele (fale com elas ou sobre elas), 2) assuntos maiores que o produto e 3) fontes diárias desses assuntos (notícias, famosos, datas e acontecimentos, produtos novos, o que está em alta na cidade e no nicho). Se já houver uma análise "Constelação de pauta" do perfil (leia com ler_analises, busca "Constelação"), parta dela. Cada peça leva data, tipo/pilar (em marca de moda, o mix de 4 tipos e 1 peça fora do padrão por semana), anel (nucleo, pessoas, temas ou fontes), uma função só (alcancar, provar, conectar, salvar ou proximo_passo; cada semana cobre as 5), formato, gancho falado e CTA. Na ideia mais forte de Reels de cada semana, proponha o teste de gancho: 5 ganchos (curiosidade, autoridade, erro, história, contraste) com roteiro e CTA iguais, para Trial Reels, em ganchos_teste. Cerca de 1 em cada 3 peças sai dos anéis, cruzando pontos de anéis diferentes (ex.: um tema do anel 2 puxado por uma fonte do anel 3), e volta ao produto pelo gancho, pela peça mostrada ou pelo CTA; nada de assunto solto que não leve à marca. Cada gancho responde uma pergunta real do público (cite qual) ou repete um padrão que funcionou (cite o post e o número). Mostre a constelação e o mês em tabela (com a coluna anel) e, com o meu ok, envie com enviar_campanha (campo anel em cada post) e grave a constelação com salvar_analise, título "Constelação de pauta", para os próximos meses partirem dela. Busca: use os termos_de_busca do perfil (ficha de Busca e SEO). Cerca de 1 em cada 4 peças responde uma pergunta da ficha ou um termo de intenção comprar ou local, com o termo no campo termo_busca, falado no gancho e na 1ª linha da legenda.`,
  },
  {
    name: "pacote_da_semana", title: "Pacote da semana",
    description: "Monta a semana de conteúdo de um perfil (roteiro, legenda, CTA e estilo de edição) completando os cards do Quadro.",
    arguments: [perfilArg, { name: "semana", description: "Ex.: Natal, semana 1 (opcional)", required: false }],
    text: (a) => `Monte o pacote da semana${a.semana ? ` "${s(a.semana)}"` : ""}${a.perfil ? ` do perfil ${s(a.perfil, 60)}` : ""} seguindo as regras do conector VINCIT HUB: listar_perfis, listar_conteudos da semana, completar os cards que já existem e criar só o que faltar. Cada peça com uma função só (funcao) e a semana cobrindo as 5; no Reel mais forte, os 5 ganchos de teste para Trial Reels (ganchos_teste). Use listar_conteudos com completo = true para revisar o que já está escrito. Em cada vídeo, mande a referencia (link real ou descrição do ritmo) no enviar_roteiro e, depois de gravar, chame pre_edicao para dizer o que ainda falta antes da gravação. Mostre tudo junto com a checklist de revisão e grave só depois do meu ok. Quando a peça tiver termo_busca, ele entra falado no gancho, no texto da capa e na 1ª linha da legenda, do jeito que as pessoas digitam.`,
  },
  {
    name: "analise_do_perfil", title: "Análise do perfil",
    description: "Lê o desempenho real do perfil e entrega uma análise com o que fazer nas próximas 2 semanas.",
    arguments: [perfilArg, { name: "dias", description: "Período em dias (padrão 30)", required: false }],
    text: (a) => `Analise o desempenho${a.perfil ? ` do perfil ${s(a.perfil, 60)}` : ""} nos últimos ${Number(a.dias) > 0 ? Number(a.dias) : 30} dias com ler_desempenho. Se vier cards_sem_post, mostre a lista com os posts do dia sugeridos e, com o meu ok, ligue cada um com ligar_post antes de analisar (sem isso função, gancho e constelação ficam fora da conta). Leia a análise anterior com ler_analises para comparar. Comece pelas 2 metas do perfil (campo metas: atual × alvo), depois siga os pesos: envios por alcance, tempo assistido, views, curtidas e salvamentos por alcance; cite só números reais. Reconfira os aprendizados em hipótese (sobe para firme, fica ou cai, com o número). Leia também por_funcao (cada função pela própria métrica, em metrica_principal e metrica_apoio, contra a média do perfil; próximo passo pelos cliques no link da conta) e teste_de_gancho (qual dos 5 ganchos teve mais envios por alcance; o vencedor vira aprendizado em hipótese). Feche com o que repetir, o que parar e 3 ideias para as próximas 2 semanas. Me mostre e, com o meu ok, grave com salvar_analise. Leia também o bloco busca de ler_desempenho (posts com termo da ficha na legenda contra os sem termo) e, se o perfil tiver dados do Search Console em ler_seo, as consultas com mais impressões e as de posição 4 a 15.`,
  },
  {
    name: "refazer_aberturas", title: "Refazer aberturas",
    description: "Acha os Reels que seguraram menos que a mediana e propõe 3 ganchos novos e como reeditar só os primeiros segundos.",
    arguments: [perfilArg],
    text: (a) => `Revise os Reels${a.perfil ? ` do perfil ${s(a.perfil, 60)}` : ""} com ler_desempenho de 30 dias. Pegue os publicados há 7 dias ou mais que ficaram abaixo da mediana do período em envios por alcance ou em tempo assistido (no máximo 5). Para cada um: por que a abertura não segurou, com os números; 3 ganchos novos falados em até 1,5 s, seguindo briefing, aprendizados e manual da marca; e como reeditar só os 3 primeiros segundos com o que já foi gravado (corte, texto na tela, B-roll). Mostre e, com o meu ok, envie com enviar_ideias, uma ideia por Reel com o título "Nova abertura: <título do Reel>" e formato Reel.`,
  },
  {
    name: "plano_de_anuncios", title: "Plano de anúncios",
    description: "Estrategista de anúncios: monta a campanha paga do perfil (objetivo, verba, oferta, público, estrutura no Gerenciador) e o pacote de anúncios com roteiro, edição, ganchos, texto e título, e manda para o Quadro.",
    arguments: [perfilArg, { name: "campanha", description: "Ex.: Natal 2026 (opcional)", required: false }, { name: "verba", description: "Verba total ou diária em R$ (opcional)", required: false }],
    text: (a) => `Seja o estrategista de anúncios${a.perfil ? ` do perfil ${s(a.perfil, 60)}` : ""}${a.campanha ? ` para a campanha "${s(a.campanha, 80)}"` : ""}${a.verba ? `, com verba de ${s(a.verba, 40)}` : ""}. Chame listar_perfis (briefing, manual da marca, regras duras, grafia, aprendizados), ler_anuncios (campanhas, anúncios que já existem, última leitura, candidatos do orgânico) e ler_desempenho com 60 dias. Se o conector oficial da Meta (Meta Ads) estiver ligado, leia só a leitura: o histórico da conta de anúncio, o que já rodou e o custo por resultado; nunca crie, edite nem mude verba por ele.
1. Reescreva o pedido em 1 frase: objetivo (vendas no site, mensagens, cadastros, tráfego, engajamento ou reconhecimento), a métrica que decide e o alvo. Se não houver verba real, diga e proponha distribuir o orgânico que já funciona.
2. Campanha: siga a estrutura_recomendada de ler_anuncios (para loja pequena: 1 campanha de Vendas Advantage+ com 1 conjunto, público e posicionamentos Advantage+, catálogo como um dos anúncios, sem remarketing separado; 20 a 30% da verba em teste de criativo). Diga como montar no Gerenciador, campo a campo, a verba de teste (5 a 7 dias, R$ 30 a 50 por peça), o período (data forte: pelo menos 14 dias) e o link de destino. Se a verba não chega a uns 50 resultados por semana, avise que o aprendizado vai ficar limitado e que a leitura será em janelas de 7 dias.
3. Anúncios: 3 a 5 conceitos de verdade diferentes. Trocar só o texto, ou usar imagens parecidas, conta como um anúncio só para a Meta. Cada conceito leva ângulo (dor, desejo, prova, oferta, objeção, novidade, bastidor, ocasião), formato (vídeo 9:16, estático 4:5, carrossel, catálogo, post impulsionado), persona e uma hipótese em 1 frase. Comece pelos candidatos_do_organico com mais envios por alcance: conteúdo provado vira anúncio primeiro (origem_post). Em vídeo, o roteiro segue gancho (2 a 3 s) → problema → solução → valor → prova → chamada, com menos de 20 s. Para cada um: 3 variações do gancho, cenas (fala, direção e B-roll), direção para o editor, texto principal até 125 caracteres, título até 40, botão igual ao CTA e a oferta real. Siga as regras de anúncio e a política da Meta; preço, frete e estoque só como estão na loja; imagem de cliente só com autorização (imagem_cliente).
4. Mostre a campanha e os anúncios em tabela, com a checklist de cada um e o que só a pessoa pode dar (verba, oferta, peças, prazos). Com o meu ok, grave com salvar_campanha_anuncio e enviar_anuncios. No fim, diga o nome de cada anúncio no Gerenciador (com o código A01, A02…) para a leitura achar o card.`,
  },
  {
    name: "leitura_de_anuncios", title: "Leitura de anúncios",
    description: "Lê o Gerenciador de Anúncios da semana, compara com a semana anterior e com o alvo da campanha, e grava no HUB o que escalar, manter, trocar gancho, repor ou pausar.",
    arguments: [perfilArg, { name: "dias", description: "Período em dias (padrão 7)", required: false }],
    text: (a) => `Faça a leitura de anúncios${a.perfil ? ` do perfil ${s(a.perfil, 60)}` : ""} dos últimos ${Number(a.dias) > 0 ? Number(a.dias) : 7} dias. Chame ler_anuncios para ver as campanhas, o objetivo, o alvo, os códigos dos anúncios e a última leitura. Leia os números pelo conector oficial da Meta (Meta Ads), só leitura: por anúncio, gasto, impressões, alcance, frequência, cliques no link, CTR do link, CPM, views de 3 s, ThruPlay e o resultado do objetivo (compras e valor, conversas, cadastros), no período e no período anterior. Sem o conector da Meta, peça a exportação do Gerenciador (CSV) e leia dela. Nunca invente números.
Comece pela métrica que decide cada campanha contra o alvo. Depois, por anúncio, as que explicam: CPM, CTR do link, taxa de gancho (views de 3 s ÷ impressões), retenção (ThruPlay ÷ views de 3 s), frequência e o status de veiculação que a Meta mostra (aprendizado, aprendizado limitado, fadiga criativa, criativo limitado, em status_meta). Siga limites_da_decisao de ler_anuncios: antes de 3 dias ou de 2.000 impressões não se decide; escalar só com 7 dias, custo até 85% do alvo e no máximo 20% de verba a mais por vez; pausar acima de 120% do alvo ou gancho abaixo de 15%; trocar só o gancho abaixo de 25%. Diga que esses limites são referência de mercado, não regra da Meta. Atribuição padrão: 7 dias após clique, 1 dia após engajamento e 1 dia após visualização. Compare com o orgânico (envios por alcance) quando o anúncio veio de um post. Proponha a reposição da semana: pelo menos 1 conceito novo, com ângulo ou formato que ainda falta. Registre 1 aprendizado da semana. Uma vez por mês, faça a retrospectiva dos criativos: quais ângulos e formatos ganharam.
Mostre a leitura e, com o meu ok, grave com salvar_leitura_anuncios (uma linha por anúncio, com codigo) e, se houver reposição, com enviar_anuncios. Se um padrão se repetir em 3 anúncios ou mais, proponha um aprendizado com registrar_aprendizado.`,
  },
  {
    name: "revisao_de_busca", title: "Revisão de busca (SEO)",
    description: "Revisa a ficha de Busca e SEO do perfil, o Search Console e os canais (site, Google, Instagram, IAs) e deixa os 3 próximos passos.",
    arguments: [perfilArg],
    text: (a) => `Revise a busca${a.perfil ? ` do perfil ${s(a.perfil, 60)}` : ""} com ler_seo e ler_desempenho de 30 dias. 1) Se não houver ficha, monte termos, perguntas e dados do negócio seguindo skill_seo, mostre e grave com salvar_seo. 2) Com dados do Search Console: aponte as consultas de posição 4 a 15 com mais impressões (ajustar título e descrição da página certa) e as com CTR baixo; consultas novas que valem virar termo da ficha ou post. 3) Confira os canais na ordem do que mais pesa: Perfil da Empresa no Google (categoria, avaliações respondidas, fotos), site e produtos (título, descrição, endereço, texto alternativo), busca do Instagram (nome, bio, legendas com termo) e IAs (perguntas respondidas, mesmos dados em todo lugar). 4) Termine com os 3 próximos passos, cada um com onde fazer e quanto tempo leva. Nada inventado: endereço, horário, prazo e preço só reais.`,
  },
  {
    name: "responder_pedidos_ia", title: "Responder pedidos de IA",
    description: "Responde os pedidos que os botões de IA do HUB deixaram na fila; o resultado volta para a tela que pediu.",
    arguments: [],
    text: () => `Chame listar_pedidos_ia e responda cada pedido pendente com responder_pedido_ia, seguindo as instruções e o formato de cada prompt (só JSON quando pedido). No fim, diga quantos respondeu.`,
  },
  {
    name: "entrevista_de_marca", title: "Entrevista de marca",
    description: "Conversa (por voz ou texto) que entrevista o dono da marca, questiona respostas vagas e propõe o briefing do perfil no HUB.",
    arguments: [perfilArg],
    text: (a) => promptConector(a.perfil ? s(a.perfil, 60) : undefined),
  },
];
