/** Modelos por tipo de negócio (28/11/2026). O HUB é genérico: cada cliente novo escolhe um modelo e o cadastro
 *  já sai com onboarding, escopo do contrato, pilares de conteúdo, ferramentas que o cliente vê e o que o relatório mede.
 *  Foco atual: varejo (e-commerce + loja física), audiovisual e web design, as frentes da VINCIT. */

/** tipo de entrega: é o que o Gestor conta no Quadro e nas páginas para dizer entregue × combinado */
export type TipoEntrega = "reels" | "carrossel" | "stories" | "foto" | "video" | "gravacao" | "pagina" | "outro";
export const TIPOS_ENTREGA: { k: TipoEntrega; l: string; formatos?: string[] }[] = [
  { k: "reels", l: "Reels", formatos: ["Reels"] },
  { k: "carrossel", l: "Carrossel", formatos: ["Carrossel"] },
  { k: "stories", l: "Stories", formatos: ["Stories"] },
  { k: "foto", l: "Post de foto", formatos: ["Foto"] },
  { k: "video", l: "Vídeo (YouTube, institucional, aula)", formatos: ["YouTube", "Live"] },
  { k: "gravacao", l: "Diária de gravação" },
  { k: "pagina", l: "Página ou site" },
  { k: "outro", l: "Outro (marca manualmente)" },
];
export const tipoDoFormato = (f?: string | null): TipoEntrega | null => (TIPOS_ENTREGA.find((t) => t.formatos?.includes(f || ""))?.k) || null;

/** adivinha o tipo pelo texto do item (contratos antigos sem tipo) */
export function tipoDoItem(item: string): TipoEntrega {
  const s = (item || "").toLowerCase();
  if (/reel/.test(s)) return "reels";
  if (/carross/.test(s)) return "carrossel";
  if (/stor/.test(s)) return "stories";
  if (/grava|di[aá]ria|capta/.test(s)) return "gravacao";
  if (/p[aá]gina|site|landing/.test(s)) return "pagina";
  if (/v[ií]deo|youtube|aula|institucional/.test(s)) return "video";
  if (/foto|post|est[aá]tic/.test(s)) return "foto";
  return "outro";
}

export type EscopoItem = { item: string; qtd: number; tipo?: TipoEntrega };

export type Modelo = {
  k: "varejo" | "audiovisual" | "webdesign";
  nome: string;
  curto: string;
  desc: string;
  exemplo: string;
  segmento: string;
  nicho: string;
  objetivos: string;
  onboarding: string[];
  escopo: EscopoItem[];
  valorSugerido: number;
  pilares: string[];
  /** o que o relatório do mês mostra primeiro */
  relatorio: string[];
  /** ferramentas do HUB que a conta do cliente recebe (papel cliente) */
  toolsCliente: string[];
  /** cria a loja no hub E-commerce */
  loja?: boolean;
  /** cria a página no Design › Páginas e sites */
  site?: boolean;
};

const CLIENTE_BASE = ["creator:perfis", "creator:desempenho", "creator:producao", "creator:planejador", "audiovisual:midia", "ia"];

export const MODELOS: Modelo[] = [
  {
    k: "varejo",
    nome: "Marketing para varejo (e-commerce + loja física)",
    curto: "Varejo",
    desc: "Loja que vende online (Nuvemshop ou parecido) e no balcão. Conteúdo mensal, campanhas por data forte, plano do trimestre e fechamento com o total de vendas.",
    exemplo: "Base: ISYS (moda feminina).",
    segmento: "Varejo",
    nicho: "Loja de varejo com e-commerce e loja física",
    objetivos: "Vender mais nas datas fortes, trazer gente para a loja física e fazer a cliente voltar a comprar.",
    onboarding: ["Contrato assinado", "Acesso do cliente liberado no HUB", "Claude do cliente conectado (VINCIT HUB)", "Google Drive conectado e pasta da marca criada", "Instagram conectado", "Entrevista de marca feita", "Plano do trimestre preenchido", "Primeira campanha no calendário", "Pagamento de entrada recebido"],
    escopo: [{ item: "Reels", qtd: 8, tipo: "reels" }, { item: "Carrosséis", qtd: 4, tipo: "carrossel" }, { item: "Stories de campanha", qtd: 12, tipo: "stories" }, { item: "Diária de gravação", qtd: 1, tipo: "gravacao" }],
    valorSugerido: 2500,
    pilares: ["Fundadora", "Estilo de vida", "Educativo", "Editorial"],
    relatorio: ["Compartilhamentos e salvamentos por alcance", "Conteúdos publicados × combinados", "Ações da campanha no prazo", "Total de vendas do mês (digitado no fechamento)"],
    toolsCliente: [...CLIENTE_BASE, "ecommerce:plano", "ecommerce:acoes", "ecommerce:lancamento", "ecommerce:inteligencia", "design:pecas"],
    loja: true,
  },
  {
    k: "audiovisual",
    nome: "Audiovisual: gravação e edição",
    curto: "Audiovisual",
    desc: "Empresa ou criador que contrata gravação e edição: vídeos mensais para redes, institucionais, aulas e eventos. Roteiro, gravação, edição e entrega no Drive.",
    exemplo: "Ex.: clínica, escola, produtora parceira.",
    segmento: "Audiovisual",
    nicho: "Produção de vídeo para redes e institucional",
    objetivos: "Ter vídeos com constância e qualidade de produtora, sem depender de equipe interna.",
    onboarding: ["Contrato assinado", "Acesso do cliente liberado no HUB", "Claude do cliente conectado (VINCIT HUB)", "Google Drive conectado e pasta da marca criada", "Kit de estilo (cores, letras, legenda) pronto", "Entrevista de marca feita", "Primeira diária de gravação agendada", "Pagamento de entrada recebido"],
    escopo: [{ item: "Reels editados", qtd: 6, tipo: "reels" }, { item: "Vídeo institucional ou aula", qtd: 1, tipo: "video" }, { item: "Diárias de gravação", qtd: 2, tipo: "gravacao" }],
    valorSugerido: 3500,
    pilares: ["Bastidor", "Educativo", "Prova (caso real)", "Institucional"],
    relatorio: ["Vídeos entregues × combinados", "Tempo assistido e retenção", "Compartilhamentos e salvamentos por alcance", "Diárias de gravação feitas"],
    toolsCliente: [...CLIENTE_BASE, "audiovisual:teleprompter", "audiovisual:ordem"],
  },
  {
    k: "webdesign",
    nome: "Web design: páginas e sites",
    curto: "Web design",
    desc: "Site, loja ou página de vendas. O Claude cria as telas, o cliente aprova pelo link do HUB e o código vai para onde for hospedado. Pode ter manutenção mensal.",
    exemplo: "Ex.: site institucional, landing de lançamento, tema da Nuvemshop.",
    segmento: "Web design",
    nicho: "Páginas e sites",
    objetivos: "Ter um site que explica a oferta em segundos e leva a pessoa para o WhatsApp ou para a compra.",
    onboarding: ["Contrato assinado", "Acesso do cliente liberado no HUB", "Claude do cliente conectado (VINCIT HUB)", "Google Drive conectado e pasta da marca criada", "Entrevista de marca feita", "Mapa de telas aprovado", "Primeira versão enviada para aprovação", "Domínio e hospedagem definidos", "Pagamento de entrada recebido"],
    escopo: [{ item: "Páginas do site", qtd: 5, tipo: "pagina" }, { item: "Rodadas de ajuste", qtd: 2, tipo: "outro" }],
    valorSugerido: 4000,
    pilares: ["Oferta", "Prova", "Dúvidas", "Contato"],
    relatorio: ["Páginas aprovadas × combinadas", "Comentários do cliente resolvidos", "Versões enviadas", "Visitas e cliques (quando o site estiver no ar)"],
    toolsCliente: ["creator:perfis", "design:paginas", "audiovisual:midia", "ia"],
    site: true,
  },
];

export const modeloDe = (k?: string | null) => MODELOS.find((m) => m.k === k) || null;

/** pacotes de acesso por papel da pessoa (pré-preenchem as ferramentas ao liberar) */
export const PAPEIS: { k: "agencia" | "cliente" | "editor"; l: string; d: string; tools: string[]; membro: "admin" | "cliente" | "editor" }[] = [
  { k: "agencia", l: "Agência", d: "Quem presta o serviço: vê e edita tudo dos perfis que atende, inclusive o Gestor se você liberar.", membro: "admin",
    tools: ["creator:perfis", "creator:desempenho", "creator:referencias", "creator:formatos", "creator:laboratorio", "creator:planejador", "creator:brainstorm", "creator:producao", "creator:estrategia", "audiovisual:decupagem", "audiovisual:ordem", "audiovisual:teleprompter", "audiovisual:midia", "design:marca", "design:pecas", "design:paginas", "ia"] },
  { k: "cliente", l: "Cliente", d: "A empresa atendida: vê os cards do perfil, aprova conteúdo, faz a entrevista de marca e acompanha o resultado.", membro: "cliente",
    tools: CLIENTE_BASE },
  { k: "editor", l: "Editor", d: "Quem grava ou edita: vê os cards do perfil, muda o status, usa teleprompter, decupagem e banco de mídia.", membro: "editor",
    tools: ["creator:producao", "audiovisual:decupagem", "audiovisual:ordem", "audiovisual:teleprompter", "audiovisual:midia", "ia"] },
];
export const papelDe = (k?: string | null) => PAPEIS.find((p) => p.k === k) || null;
