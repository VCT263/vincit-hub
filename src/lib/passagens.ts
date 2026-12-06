/**
 * Modelos de passagem entre as funções da operação (estudo das profissões, 06/12/2026, nota ab1d5748 da Atena).
 * B1 Ficha da venda (comercial → entrega), B2 Briefing do job (atendimento → criação), B6 Corte para aprovação (criação → cliente).
 * Tudo mora em ag_passagens (tipo + dados jsonb), ligado ao cliente e, se quiser, ao projeto.
 */
import { FUNCOES } from "@/lib/funcaoPost";

export type TipoPassagem = "venda" | "briefing" | "corte";
export type Campo = { k: string; l: string; tipo: "texto" | "longo" | "numero" | "data" | "select" | "multi"; dica?: string; opcoes?: [string, string][]; padrao?: string | number | string[] };

export const RODADAS_PADRAO = 2;

/** Teste de 4 semanas (pedido do Vinícius, 06/12/2026): quantas rodadas de ajuste por entrega e quantas vezes o cliente repetiu o que já disse na venda. */
export const TESTE = { inicio: "2026-12-06", fim: "2027-01-03", nome: "Modelos de passagem B1, B2 e B6" };

export const FICHA_VENDA: Campo[] = [
  { k: "dor", l: "Dor do cliente, nas palavras dele", tipo: "longo", dica: "Copie a frase que ele disse, sem traduzir." },
  { k: "resultado", l: "Resultado que ele contratou", tipo: "longo", dica: "E como vamos saber que chegou." },
  { k: "ja_tentou", l: "O que ele já tentou e por que não funcionou", tipo: "longo" },
  { k: "prometido", l: "O que foi prometido", tipo: "longo" },
  { k: "fora_escopo", l: "O que ficou fora do escopo", tipo: "longo" },
  { k: "inicio", l: "Data de início", tipo: "data" },
  { k: "prazo", l: "Prazo", tipo: "data" },
  { k: "rodadas", l: "Rodadas de ajuste incluídas", tipo: "numero", padrao: RODADAS_PADRAO },
  { k: "aprovador_nome", l: "Quem aprova (nome)", tipo: "texto" },
  { k: "aprovador_canal", l: "Canal do aprovador", tipo: "texto", dica: "WhatsApp, e-mail, grupo…" },
  { k: "valor", l: "Valor (R$)", tipo: "numero" },
  { k: "forma", l: "Forma", tipo: "select", opcoes: [["pacote", "Pacote"], ["mensal", "Mensal"]] },
];

export const FORMATOS: [string, string][] = [["9:16", "9:16"], ["4:5", "4:5"], ["16:9", "16:9"], ["sem_som", "Sem som"], ["legendada", "Legendada"]];

export const BRIEFING_JOB: Campo[] = [
  { k: "funcao", l: "Função da peça", tipo: "select", opcoes: FUNCOES.map((f) => [f.k, f.l] as [string, string]) },
  { k: "publico", l: "Público", tipo: "texto" },
  { k: "mensagem", l: "Mensagem principal", tipo: "texto", dica: "Uma frase." },
  { k: "formatos", l: "Formatos e versões", tipo: "multi", opcoes: FORMATOS },
  { k: "entregaveis", l: "Entregáveis", tipo: "texto", dica: "O que sai, por exemplo: 1 Reel e 3 stories." },
  { k: "quantidade", l: "Quantidade", tipo: "numero", padrao: 1 },
  { k: "prazo", l: "Prazo", tipo: "data" },
  { k: "aprovador", l: "Aprovador", tipo: "texto", dica: "Vem da ficha da venda quando existir." },
  { k: "onde_publica", l: "Onde publica", tipo: "texto", dica: "Perfil, anúncio, site." },
  { k: "referencias", l: "Referências", tipo: "longo" },
  { k: "evitar", l: "O que evitar", tipo: "longo" },
];

export const ESTADOS_MUDANCA: [string, string][] = [["pedida", "Pedida"], ["feita", "Feita"], ["recusada", "Recusada"]];
export type Mudanca = { texto: string; estado: string; motivo?: string };

export const CORTE_CAMPOS: Campo[] = [
  { k: "link", l: "Link do corte", tipo: "texto" },
  { k: "canal", l: "Canal único para crítica", tipo: "texto", dica: "Só um. Crítica fora dele não vale." },
  { k: "quem_junta", l: "Quem junta tudo do lado do cliente", tipo: "texto" },
];

export const funcaoMetrica = (k?: string) => FUNCOES.find((f) => f.k === k)?.metrica || null;

/** rodadas incluídas (N) vem da ficha da venda ligada ao briefing */
export function rodadasIncluidas(venda?: { dados?: any } | null): number {
  const n = Number(venda?.dados?.rodadas);
  return Number.isFinite(n) && n > 0 ? n : RODADAS_PADRAO;
}

export type Passagem = { id: string; client_id: string; project_id: string | null; tipo: TipoPassagem; titulo: string | null; dados: any; venda_id: string | null; briefing_id: string | null; versao: number | null; rodada: number | null; repeticoes: number; status: string; created_at: string; updated_at: string };

/** medição do teste: por entrega (briefing), a maior rodada, cortes e quantas rodadas passaram do combinado; mais as repetições nas fichas */
export function medir(ps: Passagem[]) {
  const vendas = new Map(ps.filter((p) => p.tipo === "venda").map((p) => [p.id, p]));
  const entregas = ps.filter((p) => p.tipo === "briefing").map((b) => {
    const cortes = ps.filter((c) => c.tipo === "corte" && c.briefing_id === b.id);
    const rodada = cortes.reduce((m, c) => Math.max(m, c.rodada || 1), 0);
    const n = rodadasIncluidas(b.venda_id ? vendas.get(b.venda_id) : null);
    return { id: b.id, titulo: b.titulo || "Sem título", cortes: cortes.length, rodada, incluidas: n, extras: Math.max(0, rodada - n), repeticoes: b.repeticoes };
  });
  const repeticoes = ps.filter((p) => p.tipo !== "corte").reduce((s, p) => s + (p.repeticoes || 0), 0);
  const comCorte = entregas.filter((e) => e.cortes > 0);
  return { entregas, repeticoes, mediaRodadas: comCorte.length ? comCorte.reduce((s, e) => s + e.rodada, 0) / comCorte.length : null };
}
