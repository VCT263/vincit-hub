/**
 * Busca e SEO: ferramenta geral do HUB, para qualquer perfil. Uma ficha de busca por perfil
 * (termos e perguntas que o cliente usa para procurar, dados do negócio) alimenta todos os canais:
 * site e páginas, Perfil da Empresa no Google, busca do Instagram e respostas das IAs.
 * Tudo aqui é conta local (sem IA): quem escreve termos, textos e respostas é o Claude, pelo conector.
 */

export type Intencao = "comprar" | "saber" | "local" | "marca";
export type Termo = { termo: string; intencao?: Intencao; prioridade?: 1 | 2 | 3; nota?: string };
export type Pergunta = { pergunta: string; resposta?: string };
export type Negocio = {
  nome?: string; categoria?: string; descricao?: string; cidade?: string; area_atendida?: string; endereco?: string; cep?: string;
  telefone?: string; whatsapp?: string; email?: string; horario?: string; site?: string; google_perfil?: string; instagram?: string;
};
export type Ficha = {
  id?: string; account_id: string; negocio: Negocio; termos: Termo[]; perguntas: Pergunta[];
  canais: Record<string, Record<string, boolean>>; notas?: string | null; updated_at?: string; console?: Console | null;
};
export const SC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
export type Consulta = { termo: string; cliques: number; impressoes: number; ctr: number; posicao: number };
export type Console = { site: string; de: string; ate: string; atualizado: string; consultas: Consulta[]; paginas: (Omit<Consulta, "termo"> & { pagina: string })[] };
/** consultas que valem trabalho: posição 4 a 15 com impressão (subir para o topo) e CTR baixo no topo (título e descrição) */
export function oportunidades(c?: Console | null) {
  const xs = c?.consultas || [];
  return {
    quase_no_topo: xs.filter((x) => x.posicao >= 4 && x.posicao <= 15 && x.impressoes >= 10).sort((a, b) => b.impressoes - a.impressoes).slice(0, 10),
    ctr_baixo: xs.filter((x) => x.posicao <= 5 && x.impressoes >= 20 && x.ctr < 0.03).sort((a, b) => b.impressoes - a.impressoes).slice(0, 10),
  };
}
export type SeoTela = { titulo?: string; descricao?: string; endereco?: string; imagem?: string; indexar?: boolean };

export const INTENCOES: { k: Intencao; l: string; d: string }[] = [
  { k: "comprar", l: "Comprar", d: "quer achar o produto ou serviço" },
  { k: "local", l: "Perto de mim", d: "busca com cidade, bairro ou 'perto de mim'" },
  { k: "saber", l: "Dúvida", d: "pergunta antes de comprar" },
  { k: "marca", l: "Marca", d: "já conhece e procura pelo nome" },
];

export const fichaVazia = (account_id: string): Ficha => ({ account_id, negocio: {}, termos: [], perguntas: [], canais: {} });

/** endereço de página: minúsculo, sem acento, com hífen */
export const slugSeo = (s: string) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 60);

const norm = (s: any) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const tem = (texto: any, termo: string) => !!termo && norm(texto).includes(norm(termo));
export const principais = (f: Pick<Ficha, "termos">) => [...(f.termos || [])].filter((t) => t.termo?.trim()).sort((a, b) => (a.prioridade || 2) - (b.prioridade || 2));

export type Item = { id: string; texto: string; ok: boolean; manual?: boolean; dica?: string };
export type Canal = { k: "site" | "google" | "instagram" | "ia"; nome: string; desc: string; itens: Item[] };

/** dados que o HUB já tem do perfil, para conferir sem perguntar de novo */
export type Contexto = {
  perfil?: { username?: string; name?: string | null } | null;
  paginas?: { id: string; title: string; seo: Record<string, SeoTela>; telas: { slug: string; nome: string; html: string }[] }[];
  legendas?: string[]; // legendas dos posts recentes
};

/** checklist manual por canal (marcado à mão na ficha) */
export const MANUAIS: Record<Canal["k"], { id: string; texto: string; dica?: string }[]> = {
  site: [
    { id: "search_console", texto: "Site verificado no Google Search Console e sitemap enviado", dica: "Grátis. Na Nuvemshop há tutorial de verificação e de envio do sitemap. Pode levar até 4 semanas para indexar." },
    { id: "produtos_seo", texto: "Produtos e categorias com título e descrição para o Google", dica: "Na Nuvemshop: cada produto e categoria tem o bloco SEO. Use os termos de 'Comprar'." },
    { id: "fotos_alt", texto: "Fotos com nome e texto alternativo que descrevem a peça" },
  ],
  google: [
    { id: "perfil_criado", texto: "Perfil da Empresa no Google criado e verificado", dica: "business.google.com, grátis. Loja física ou área de atendimento." },
    { id: "categoria", texto: "Categoria principal certa e 2 a 4 secundárias" },
    { id: "fotos", texto: "Fotos reais (fachada, dentro, produtos, equipe), novas todo mês" },
    { id: "posts", texto: "Uma postagem por semana no perfil (novidade, oferta, evento)" },
    { id: "avaliacoes", texto: "Pedir avaliação a cliente real e responder todas", dica: "Nunca avaliação comprada ou de conhecido fingindo cliente." },
    { id: "perguntas", texto: "Perguntas e respostas do perfil preenchidas com as perguntas da ficha" },
  ],
  instagram: [
    { id: "bio", texto: "Bio diz o que vende e onde, com o termo principal" },
    { id: "alt", texto: "Texto alternativo nas fotos dos posts (Configurações avançadas)" },
    { id: "gancho", texto: "Reels respondem uma pergunta clara já no gancho, falada em voz alta" },
  ],
  ia: [
    { id: "mesmos_dados", texto: "Nome, endereço e telefone iguais no site, no Google e no Instagram" },
    { id: "citada", texto: "Marca citada fora do próprio site (imprensa, guias da cidade, parceiros)" },
    { id: "teste", texto: "Teste feito: perguntar ao ChatGPT, Gemini e Claude pelo termo principal e anotar quem aparece" },
  ],
};

/** checagem de uma tela: título, descrição, endereço, H1, fotos com alt, termo principal */
export function checarTela(seo: SeoTela | undefined, html: string, termos: Termo[]): Item[] {
  const s = seo || {}, h = String(html || ""), tp = principais({ termos })[0]?.termo || "";
  const t = (s.titulo || "").trim(), d = (s.descricao || "").trim();
  const h1 = (h.match(/<h1[\s>]/gi) || []).length;
  const imgs = h.match(/<img\b[^>]*>/gi) || [];
  const semAlt = imgs.filter((i) => !/\balt\s*=\s*["'][^"']+["']/i.test(i)).length;
  const textoH1 = (/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(h)?.[1] || "").replace(/<[^>]+>/g, " ");
  const itens: Item[] = [
    { id: "titulo", texto: t ? `Título com ${t.length} caracteres` : "Falta o título para o Google", ok: t.length >= 25 && t.length <= 60, dica: "Entre 25 e 60 caracteres: termo principal + marca." },
    { id: "descricao", texto: d ? `Descrição com ${d.length} caracteres` : "Falta a descrição", ok: d.length >= 70 && d.length <= 160, dica: "Entre 70 e 160 caracteres, com o que a pessoa ganha e uma chamada." },
    { id: "endereco", texto: s.endereco ? `Endereço /${s.endereco}` : "Falta o endereço da página", ok: !!s.endereco && /^[a-z0-9-]+$/.test(s.endereco) && s.endereco.length <= 60, dica: "Curto, minúsculo, com hífen e o termo: /vestido-de-festa." },
    { id: "h1", texto: h1 === 1 ? "Um título principal (H1) na tela" : h1 ? `${h1} títulos H1 na tela` : "Tela sem título principal (H1)", ok: h1 === 1, dica: "Um H1 só por tela, com o assunto da página." },
    { id: "alt", texto: imgs.length ? (semAlt ? `${semAlt} de ${imgs.length} fotos sem texto alternativo` : `${imgs.length} fotos com texto alternativo`) : "Tela sem fotos", ok: semAlt === 0, dica: "O texto alternativo descreve a foto: 'vestido midi vinho de alça'." },
  ];
  if (tp) itens.push({ id: "termo", texto: `Termo principal "${tp}" no título ou no H1`, ok: tem(t, tp) || tem(textoH1, tp), dica: "Use a forma que as pessoas digitam, sem forçar." });
  return itens;
}

const pct = (itens: Item[]) => (itens.length ? Math.round((itens.filter((i) => i.ok).length / itens.length) * 100) : 0);

/** checagem da ficha inteira, canal por canal */
export function checarFicha(f: Ficha, ctx: Contexto = {}): { canais: Canal[]; nota: number } {
  const n = f.negocio || {}, marc = f.canais || {};
  const termos = principais(f), tp = termos[0]?.termo || "";
  const manual = (k: Canal["k"]): Item[] => MANUAIS[k].map((m) => ({ ...m, ok: !!marc[k]?.[m.id], manual: true }));
  const paginas = ctx.paginas || [];
  const telas = paginas.flatMap((p) => p.telas.map((t) => ({ p, t, itens: checarTela(p.seo?.[t.slug], t.html, f.termos) })));
  const telasOk = telas.filter((x) => pct(x.itens) >= 80).length;
  const legendas = ctx.legendas || [];
  const comTermo = legendas.filter((l) => termos.some((t) => tem(l, t.termo))).length;
  const respondidas = (f.perguntas || []).filter((p) => p.pergunta?.trim() && (p.resposta || "").trim().length >= 40).length;

  const canais: Canal[] = [
    {
      k: "site", nome: "Site e páginas", desc: "Título, descrição e endereço de cada tela, e o que a loja já oferece.",
      itens: [
        { id: "termos", texto: `${termos.length} termos de busca na ficha`, ok: termos.length >= 5, dica: "Pelo menos 5, com 2 de 'Comprar' e 1 de 'Perto de mim' se houver loja física." },
        { id: "site", texto: n.site ? `Site: ${n.site}` : "Endereço do site não informado", ok: !!n.site },
        { id: "console", texto: f.console?.consultas?.length ? `Search Console ligado: ${f.console.consultas.length} consultas em 28 dias` : "Search Console sem dados no HUB", ok: !!f.console?.consultas?.length, dica: "Ligue o Search Console do site e clique em Atualizar na ficha. É grátis e mostra por quais buscas o site aparece." },
        { id: "telas", texto: telas.length ? `${telasOk} de ${telas.length} telas com SEO em dia` : "Nenhuma página do perfil no HUB", ok: telas.length > 0 && telasOk === telas.length },
        ...manual("site"),
      ],
    },
    {
      k: "google", nome: "Google (Perfil da Empresa)", desc: "Aparecer no mapa e na busca local. Grátis.",
      itens: [
        { id: "nap", texto: n.endereco || n.area_atendida ? "Endereço ou área de atendimento na ficha" : "Falta endereço ou área de atendimento", ok: !!(n.endereco || n.area_atendida) },
        { id: "contato", texto: n.telefone || n.whatsapp ? "Telefone na ficha" : "Falta telefone", ok: !!(n.telefone || n.whatsapp) },
        { id: "horario", texto: n.horario ? "Horário na ficha" : "Falta o horário", ok: !!n.horario },
        { id: "link", texto: n.google_perfil ? "Link do Perfil da Empresa salvo" : "Link do Perfil da Empresa não salvo", ok: !!n.google_perfil },
        ...manual("google"),
      ],
    },
    {
      k: "instagram", nome: "Busca do Instagram", desc: "Nome do perfil, bio e legendas com as palavras que as pessoas buscam.",
      itens: [
        { id: "nome", texto: tp ? `Nome do perfil com um termo de busca` : "Defina o termo principal", ok: !!ctx.perfil && termos.some((t) => tem(ctx.perfil?.name, t.termo) || norm(ctx.perfil?.name).split(/[^a-z0-9]+/).some((w) => w.length > 3 && norm(t.termo).includes(w))), dica: "O campo Nome entra na busca do Instagram: 'ISYS Moda Feminina' acha quem digita 'moda feminina'." },
        { id: "legendas", texto: legendas.length ? `${comTermo} de ${legendas.length} legendas recentes com um termo da ficha` : "Sem posts sincronizados para conferir", ok: legendas.length > 0 && comTermo / legendas.length >= 0.5, dica: "Palavra-chave do produto na primeira linha da legenda, sem lista de hashtags." },
        ...manual("instagram"),
      ],
    },
    {
      k: "ia", nome: "Respostas das IAs", desc: "ChatGPT, Gemini, Claude e a visão geral do Google citam quem responde as perguntas com clareza.",
      itens: [
        { id: "perguntas", texto: `${respondidas} perguntas respondidas`, ok: respondidas >= 5, dica: "Pelo menos 5 perguntas reais de cliente, com resposta de 2 a 4 frases e dados concretos." },
        { id: "descricao", texto: n.descricao ? "Descrição do negócio em uma frase" : "Falta a descrição do negócio", ok: !!n.descricao && n.descricao.length >= 60, dica: "Quem é, o que vende, para quem e onde. A IA repete essa frase." },
        { id: "dados", texto: "Dados estruturados prontos (copie e cole no site)", ok: !!(n.nome && (n.cidade || n.endereco) && respondidas >= 3) },
        ...manual("ia"),
      ],
    },
  ];
  const todos = canais.flatMap((c) => c.itens);
  return { canais, nota: pct(todos) };
}
export const notaCanal = (c: Canal) => pct(c.itens);

/**
 * Ordem do que mais pesa (estudo de 01/12/2026): base da ficha, depois Google local (categoria e avaliações
 * lideram a pesquisa Whitespark 2026), base técnica do site (Search Console, títulos), Instagram e IAs.
 * Negócio sem endereço nem área atendida pula o Google local.
 */
const PESO: Record<string, number> = {
  "site:termos": 100, "google:perfil_criado": 95, "google:categoria": 90, "google:nap": 88, "google:avaliacoes": 85,
  "site:search_console": 80, "site:console": 78, "site:telas": 75, "site:produtos_seo": 74, "instagram:nome": 70, "instagram:bio": 68,
  "ia:descricao": 66, "ia:perguntas": 64, "instagram:legendas": 62, "google:horario": 60, "google:contato": 60, "google:fotos": 58,
  "ia:mesmos_dados": 56, "site:site": 55, "instagram:gancho": 54, "google:link": 50, "site:fotos_alt": 48, "ia:dados": 46,
  "google:perguntas": 44, "google:posts": 40, "instagram:alt": 38, "ia:citada": 36, "ia:teste": 34,
};
export function proximosPassos(canais: Canal[], n: Negocio = {}, max = 3) {
  const local = !!(n.endereco || n.area_atendida || n.cidade);
  return canais.flatMap((c) => c.itens.filter((i) => !i.ok && (local || c.k !== "google")).map((i) => ({ ...i, canal: c.nome, peso: PESO[`${c.k}:${i.id}`] ?? 30 })))
    .sort((a, b) => b.peso - a.peso).slice(0, max);
}

/** dados estruturados (schema.org) do negócio e das perguntas, para colar no site */
export function dadosEstruturados(f: Ficha): string {
  const n = f.negocio || {};
  const negocio: any = {
    "@context": "https://schema.org", "@type": n.endereco ? "LocalBusiness" : "Organization", name: n.nome || undefined,
    description: n.descricao || undefined, url: n.site || undefined, telephone: n.telefone || n.whatsapp || undefined, email: n.email || undefined,
    address: n.endereco ? { "@type": "PostalAddress", streetAddress: n.endereco, addressLocality: n.cidade || undefined, postalCode: n.cep || undefined, addressCountry: "BR" } : undefined,
    areaServed: n.area_atendida || n.cidade || undefined, openingHours: n.horario || undefined,
    sameAs: [n.instagram, n.google_perfil].filter(Boolean),
  };
  const faq = (f.perguntas || []).filter((p) => p.pergunta && p.resposta);
  const blocos = [negocio];
  if (faq.length) blocos.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((p) => ({ "@type": "Question", name: p.pergunta, acceptedAnswer: { "@type": "Answer", text: p.resposta } })) });
  return blocos.map((b) => `<script type="application/ld+json">${JSON.stringify(b, null, 2).replace(/<\//g, "<\\/")}</script>`).join("\n");
}

const escA = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** põe título, descrição, Open Graph e noindex (se pedido) no <head> do HTML de uma tela */
export function comSeo(html: string, s?: SeoTela): string {
  if (!s || (!s.titulo && !s.descricao && s.indexar !== false)) return html;
  let h = String(html || "");
  const tags: string[] = [];
  if (s.titulo) { h = h.replace(/<title>[\s\S]*?<\/title>/i, ""); tags.push(`<title>${escA(s.titulo)}</title>`, `<meta property="og:title" content="${escA(s.titulo)}">`); }
  if (s.descricao) { h = h.replace(/<meta\s+name=["']description["'][^>]*>/i, ""); tags.push(`<meta name="description" content="${escA(s.descricao)}">`, `<meta property="og:description" content="${escA(s.descricao)}">`); }
  if (s.imagem) tags.push(`<meta property="og:image" content="${escA(s.imagem)}">`);
  if (s.indexar === false) tags.push(`<meta name="robots" content="noindex">`);
  const bloco = tags.join("\n");
  return /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, (m) => `${m}\n${bloco}`) : `${bloco}\n${h}`;
}

/** regras que o Claude segue ao montar a ficha e o SEO das telas (vão no resultado de ler_seo e paginas_pendentes) */
export const SKILL_SEO = {
  ficha: [
    "Termos: 8 a 15, do jeito que a pessoa digita (sem acento forçado, com cidade quando a busca é local). Marque a intenção (comprar, local, saber, marca) e a prioridade (1 = principal). Nada de termo que o negócio não atende.",
    "Tire os termos do que já existe: nicho e público do perfil, produtos e categorias da loja, perguntas que chegam no direct e no WhatsApp, comentários. Se puder, confira volume no Google (autocompletar e 'as pessoas também perguntam').",
    "Perguntas: 5 a 10 perguntas reais de cliente (tamanho, entrega, troca, preço, onde fica, como escolher). Resposta de 2 a 4 frases, com dado concreto. Se faltar o dado, pergunte; nunca invente prazo, preço ou endereço.",
    "Negócio: nome, categoria, descrição em uma frase (quem é, o que vende, para quem, onde), cidade, endereço ou área atendida, telefone, horário, site, link do Perfil da Empresa no Google e do Instagram. Iguais em todo lugar.",
  ],
  telas: [
    "Título: 25 a 60 caracteres, termo principal da tela + marca. Cada tela com o seu, sem repetir.",
    "Descrição: 70 a 160 caracteres, o que a pessoa encontra e uma chamada. Sem vício de IA.",
    "Endereço: minúsculo, com hífen, curto, com o termo (/vestido-de-festa).",
    "No HTML: um H1 por tela com o assunto; H2 por seção; texto alternativo em toda foto descrevendo a peça; FAQ da ficha na tela de ajuda ou no fim da página.",
  ],
  canais: [
    "Loja na Nuvemshop: o SEO de produto, categoria e página é feito na própria Nuvemshop (bloco SEO de cada item). O HUB guarda os termos e os textos e o Claude preenche lá, sem publicar o tema.",
    "Google: Perfil da Empresa (business.google.com) é o canal local mais forte e grátis. Postagem semanal, fotos reais, avaliações de clientes reais respondidas.",
    "Instagram: termo no campo Nome e na bio; palavra-chave do produto na primeira linha da legenda; pergunta clara respondida no gancho falado; até 5 hashtags do assunto.",
    "IAs: elas citam quem responde com clareza e aparece igual em vários lugares. Ficha de perguntas no site com dados estruturados, mesmos dados em todo canal, marca citada fora do próprio site.",
  ],
};

export function pedidoSeo(perfil: { id: string; username?: string | null }) {
  return `Monte a ficha de busca do perfil @${perfil.username || ""} no VINCIT HUB (perfil ${perfil.id}). Chame ler_seo com esse perfil, siga as regras que vêm no resultado, me mostre os termos, as perguntas e os dados do negócio antes de gravar e grave com salvar_seo. Depois preencha o SEO das telas das páginas desse perfil.`;
}
