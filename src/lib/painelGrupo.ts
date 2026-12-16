/** Painel do Grupo (grupo Palas): lógica pura, sem React nem banco. */

export type Config = { limite_cliente_pct: number; limite_horas_mes: number; alerta_lucro: number };
export const CONFIG_PADRAO: Config = { limite_cliente_pct: 60, limite_horas_mes: 100, alerta_lucro: 50000 };

export type Metrica = {
  empresa: string; mes: string; janela_meses: number;
  receita: number | null; custo: number | null; caixa: number | null; meta: number | null;
  maior_cliente: number | null; horas: number | null; nota?: string | null;
  fonte: string; responsavel: string; data_ref: string; exemplo: boolean;
};
export type Marco = { id?: string; rotulo: string; valor: number; prazo: string };
export type Registro = {
  id?: string; tipo: "risco" | "oportunidade"; codigo: string; titulo: string; categoria: string;
  gravidade: "alta" | "média" | "baixa"; sinal: string; dono: string; proximo_passo: string;
  revisar_em: string; status: string; fonte: string; data_ref: string; exemplo: boolean;
};
export type Teste = { id?: string; titulo: string; inicio: string; prazo: string; concluido: boolean; responsavel: string; exemplo: boolean };
export type Distribuicao = { mes: string; fonte_pagadora: string; valor: number; responsavel: string; data_ref: string; exemplo: boolean };

export type Alerta = { chave: string; nivel: "alto" | "atencao"; texto: string; onde: string };

/** "2026-11-15" -> "2026-11" */
export const mesDe = (d: string) => d.slice(0, 7);
export const mesLabel = (m: string) => {
  const [a, b] = m.split("-");
  return ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(b) - 1] + "/" + a;
};
export const diasAte = (prazo: string, hoje: string) => Math.round((Date.parse(prazo + "T12:00:00Z") - Date.parse(hoje + "T12:00:00Z")) / 864e5);

type Tx = { kind: string; amount: number | string; paid: boolean; paid_at: string | null; due_date: string | null; client_id: string | null };

/**
 * Agrega os lançamentos do HUB (ag_transactions) de uma empresa por mês.
 * Receita = entradas pagas; custo = saídas pagas; mês pela data de pagamento (ou vencimento, se faltar).
 * Transferências entre contas (transfer_id) devem ser filtradas antes de chamar.
 */
export function agregarLancamentos(tx: Tx[], saldoInicial: number): Record<string, { receita: number; custo: number; caixa: number; maior_cliente: number }> {
  const meses: Record<string, { receita: number; custo: number; porCliente: Record<string, number> }> = {};
  for (const t of tx) {
    if (!t.paid) continue;
    const d = t.paid_at || t.due_date;
    if (!d) continue;
    const m = mesDe(d);
    const o = (meses[m] ||= { receita: 0, custo: 0, porCliente: {} });
    const v = Number(t.amount) || 0;
    if (t.kind === "entrada") {
      o.receita += v;
      const k = t.client_id || "(sem cliente)";
      o.porCliente[k] = (o.porCliente[k] || 0) + v;
    } else if (t.kind === "saida") o.custo += v;
  }
  const saida: Record<string, { receita: number; custo: number; caixa: number; maior_cliente: number }> = {};
  let acc = saldoInicial;
  for (const m of Object.keys(meses).sort()) {
    const o = meses[m];
    acc += o.receita - o.custo;
    saida[m] = { receita: o.receita, custo: o.custo, caixa: acc, maior_cliente: Math.max(0, ...Object.values(o.porCliente)) };
  }
  return saida;
}

export const pctCliente = (m: Pick<Metrica, "receita" | "maior_cliente">) =>
  m.receita && m.receita > 0 && m.maior_cliente != null ? (m.maior_cliente / m.receita) * 100 : null;

/** Distância até um marco: quanto falta (R$) e quantos dias restam; null se não há receita do mês. */
export function distancia(receitaMes: number | null, marco: Marco, hoje: string) {
  const dias = diasAte(marco.prazo, hoje);
  if (receitaMes == null) return { falta: null as number | null, dias, vencido: dias < 0 };
  return { falta: Math.max(0, marco.valor - receitaMes), dias, vencido: dias < 0 };
}

/** Alertas: maior cliente acima do limite, horas acima do limite, teste de 4 semanas vencido. */
export function alertas(metricas: Metrica[], testes: Teste[], cfg: Config, hoje: string): Alerta[] {
  const out: Alerta[] = [];
  const mensais = metricas.filter((m) => m.janela_meses === 1);
  const ult: Record<string, Metrica> = {};
  for (const m of mensais) if (!ult[m.empresa] || m.mes > ult[m.empresa].mes) ult[m.empresa] = m;
  // referência de 12 meses entra só para o % do maior cliente quando não há mês
  for (const m of metricas) if (m.janela_meses > 1 && !ult[m.empresa]) ult[m.empresa] = m;
  for (const m of Object.values(ult)) {
    const p = pctCliente(m);
    if (p != null && p > cfg.limite_cliente_pct)
      out.push({ chave: `cliente-${m.empresa}`, nivel: "alto", texto: `Maior cliente com ${p.toFixed(0)}% da receita (limite ${cfg.limite_cliente_pct}%)`, onde: `${m.empresa} · ${m.janela_meses > 1 ? `${m.janela_meses} meses até ${mesLabel(mesDe(m.mes))}` : mesLabel(mesDe(m.mes))}` });
    if (m.horas != null && m.horas > cfg.limite_horas_mes && m.janela_meses === 1)
      out.push({ chave: `horas-${m.empresa}`, nivel: "atencao", texto: `${m.horas} h no mês (limite ${cfg.limite_horas_mes} h)`, onde: `${m.empresa} · ${mesLabel(mesDe(m.mes))}` });
  }
  for (const t of testes)
    if (!t.concluido && t.prazo < hoje)
      out.push({ chave: `teste-${t.titulo}`, nivel: "atencao", texto: `Teste de 4 semanas vencido em ${t.prazo.split("-").reverse().join("/")}: ${t.titulo}`, onde: t.responsavel });
  return out;
}

/**
 * Distribuição de lucro por mês e por fonte pagadora. O limite vale para cada fonte pagadora
 * em cada mês (referência: R$ 50 mil, a conferir com o contador); alerta a partir de 80%.
 */
export function distribuicaoPorMes(ds: Distribuicao[], cfg: Config) {
  const m: Record<string, Record<string, number>> = {};
  for (const d of ds) {
    const o = (m[mesDe(d.mes)] ||= {});
    o[d.fonte_pagadora] = (o[d.fonte_pagadora] || 0) + d.valor;
  }
  return Object.entries(m).sort(([a], [b]) => (a < b ? 1 : -1)).map(([mes, fontes]) => ({
    mes,
    total: Object.values(fontes).reduce((a, b) => a + b, 0),
    fontes: Object.entries(fontes).map(([fonte, valor]) => ({ fonte, valor, perto: valor >= cfg.alerta_lucro * 0.8, acima: valor >= cfg.alerta_lucro })),
  }));
}

/** Dados de exemplo (nunca vêm do banco); a tela marca tudo como "exemplo". */
export function dadosExemplo(hoje: string) {
  const ano = Number(hoje.slice(0, 4));
  const ref = hoje;
  const metricas: Metrica[] = [
    { empresa: "vincit", mes: `${ano}-10-01`, janela_meses: 1, receita: 8200, custo: 3100, caixa: 14800, meta: 25000, maior_cliente: 5900, horas: 92, fonte: "exemplo", responsavel: "exemplo", data_ref: ref, exemplo: true },
    { empresa: "vincit", mes: `${ano}-11-01`, janela_meses: 1, receita: 9100, custo: 3400, caixa: 20500, meta: 25000, maior_cliente: 6800, horas: 118, fonte: "exemplo", responsavel: "exemplo", data_ref: ref, exemplo: true },
    { empresa: "isys", mes: `${ano}-11-01`, janela_meses: 1, receita: 31000, custo: 22000, caixa: 9000, meta: null, maior_cliente: 12000, horas: null, fonte: "exemplo", responsavel: "exemplo", data_ref: ref, exemplo: true },
  ];
  const testes: Teste[] = [{ titulo: "Oferta mensal padrão com 1 cliente (exemplo)", inicio: `${ano}-10-20`, prazo: `${ano}-11-17`, concluido: false, responsavel: "exemplo", exemplo: true }];
  const distribuicoes: Distribuicao[] = [
    { mes: `${ano}-11-01`, fonte_pagadora: "VINCIT (exemplo)", valor: 6000, responsavel: "exemplo", data_ref: ref, exemplo: true },
    { mes: `${ano}-11-01`, fonte_pagadora: "Isys (exemplo)", valor: 42000, responsavel: "exemplo", data_ref: ref, exemplo: true },
    { mes: `${ano}-11-01`, fonte_pagadora: "IPM Studio (exemplo)", valor: 9000, responsavel: "exemplo", data_ref: ref, exemplo: true },
  ];
  return { metricas, testes, distribuicoes };
}
