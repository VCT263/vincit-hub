/** Catálogo de ferramentas liberáveis por plano/usuário */
export type Tool = { key: string; label: string; hub: "creator" | "agency" | "audiovisual" | "ecommerce" | "design" | "geral"; path?: string };

export const TOOLS: Tool[] = [
  { key: "creator:perfis", label: "Perfis & marca", hub: "creator", path: "/creator/perfis" },
  { key: "creator:desempenho", label: "Desempenho", hub: "creator", path: "/creator/desempenho" },
  { key: "creator:tendencias", label: "Tendências", hub: "creator", path: "/creator/tendencias" },
  { key: "creator:referencias", label: "Referências", hub: "creator", path: "/creator/referencias" },
  { key: "creator:formatos", label: "Formatos criativos", hub: "creator", path: "/creator/formatos" },
  { key: "creator:laboratorio", label: "Laboratório", hub: "creator", path: "/creator/laboratorio" },
  { key: "creator:planejador", label: "Planejador", hub: "creator", path: "/creator/pauta" },
  { key: "creator:brainstorm", label: "Brainstorm (quadro livre)", hub: "creator", path: "/creator/brainstorm" },
  { key: "creator:producao", label: "Quadro de produção", hub: "creator", path: "/creator/producao" },
  { key: "creator:estrategia", label: "Estratégia de crescimento", hub: "creator", path: "/creator/estrategia" },
  { key: "creator:automacoes", label: "Automações", hub: "creator", path: "/creator/automacoes" },
  { key: "agency:clientes", label: "Clientes", hub: "agency", path: "/agency/clientes" },
  { key: "agency:equipe", label: "Equipe", hub: "agency", path: "/agency/equipe" },
  { key: "agency:equipamentos", label: "Equipamentos", hub: "agency", path: "/agency/equipamentos" },
  { key: "agency:financeiro", label: "Financeiro", hub: "agency", path: "/agency/financeiro" },
  { key: "agency:funil", label: "Funil de vendas", hub: "agency", path: "/agency/funil" },
  { key: "agency:propostas", label: "Propostas & orçamentos", hub: "agency", path: "/agency/propostas" },
  { key: "audiovisual:decupagem", label: "Decupagem", hub: "audiovisual", path: "/audiovisual/decupagem" },
  { key: "audiovisual:ordem", label: "Ordem do dia & checklist de set", hub: "audiovisual", path: "/audiovisual/ordem-do-dia" },
  { key: "audiovisual:teleprompter", label: "Teleprompter", hub: "audiovisual", path: "/audiovisual/teleprompter" },
  { key: "audiovisual:recuperador", label: "Recuperador de arquivos (Ferramentas)", hub: "audiovisual", path: "/audiovisual/ferramentas/recuperador" },
  { key: "audiovisual:premiere", label: "Premiere com o Claude (plugin)", hub: "audiovisual", path: "/audiovisual/premiere" },
  { key: "audiovisual:midia", label: "Banco de mídia (Google Drive)", hub: "audiovisual", path: "/audiovisual/midia" },
  { key: "ecommerce:plano", label: "Plano do trimestre", hub: "ecommerce", path: "/ecommerce/plano" },
  { key: "ecommerce:acoes", label: "Calendário de ações e campanhas", hub: "ecommerce", path: "/ecommerce/acoes" },
  { key: "ecommerce:lancamento", label: "Lançamento da loja online", hub: "ecommerce", path: "/ecommerce/lancamento" },
  { key: "ecommerce:inteligencia", label: "Inteligência do negócio", hub: "ecommerce", path: "/ecommerce/inteligencia" },
  { key: "design:marca", label: "Criação de marca (briefing, logo, cores, tipografia, manual)", hub: "design", path: "/design/marcas" },
  { key: "design:pecas", label: "Carrosséis e peças estáticas", hub: "design", path: "/design/pecas" },
  { key: "design:paginas", label: "Páginas e sites (prévia e aprovação do cliente)", hub: "design", path: "/design/paginas" },
  { key: "ia", label: "Inteligência artificial (agentes, roteiros, análises)", hub: "geral" },
];

/** páginas que usam a liberação de outra ferramenta */
const ALIAS: [string, string][] = [["/creator/diagnostico", "creator:estrategia"], ["/creator/agendar", "creator:automacoes"], ["/creator/anuncios", "creator:producao"]];

export type Access = { role: "superadmin" | "user"; status: "ativo" | "pendente" | "suspenso" | "expirado"; tools: string[]; plan?: string | null; expires_at?: string | null; name?: string | null };

export const can = (tools: string[] | undefined, key: string) => !!tools && (tools.includes("*") || tools.includes(key));
export type Hub = "creator" | "agency" | "audiovisual" | "ecommerce" | "design";
export const hubAllowed = (tools: string[] | undefined, hub: Hub) => !!tools && (tools.includes("*") || tools.some((t) => t.startsWith(hub + ":")));

/** ferramenta exigida por um caminho (undefined = livre para usuários ativos) */
export function toolForPath(path: string): string | undefined {
  for (const [p, k] of ALIAS) if (path.startsWith(p)) return k;
  const t = TOOLS.filter((x) => x.path && (path === x.path || path.startsWith(x.path + "/"))).sort((a, b) => b.path!.length - a.path!.length)[0];
  return t?.key;
}
