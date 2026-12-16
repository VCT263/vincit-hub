"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { brl, today } from "@/lib/agency";
import {
  CONFIG_PADRAO, agregarLancamentos, alertas, dadosExemplo, distancia, distribuicaoPorMes, mesDe, mesLabel, pctCliente,
  type Config, type Distribuicao, type Marco, type Metrica, type Registro, type Teste,
} from "@/lib/painelGrupo";

const MARINHO = "#23395B", GRAFITE = "#3A3F44", BRASA = "#E0701F", BRASA_TEXTO = "#AA5518", OSSO = "#F2EEE6";
const serif = { fontFamily: "var(--font-pg-serif), Georgia, serif", fontWeight: 400 } as const;
const dmy = (d?: string | null) => (d ? d.split("-").reverse().join("/") : "sem data");

type Empresa = { slug: string; nome: string; regime: string; regime_conferido: boolean; observacao: string | null };
type Prazo = { id: string; empresa: string; tipo: string; titulo: string; prazo: string | null; situacao: string; responsavel: string; fonte: string; data_ref: string; exemplo?: boolean };
type Decisao = { id: string; titulo: string; depois_do_sim: string; responsavel: string; criada_em: string; decidida_em: string | null };

const Etiqueta = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-block text-[11px] px-2 py-0.5 rounded-full border" style={{ borderColor: BRASA_TEXTO, color: BRASA_TEXTO }}>{children}</span>
);
const Bloco = ({ n, titulo, sub, children }: { n: number; titulo: string; sub?: string; children: React.ReactNode }) => (
  <section className="mb-12">
    <p className="text-xs tracking-widest uppercase" style={{ color: BRASA_TEXTO }}>Bloco {n}</p>
    <h2 className="text-3xl mt-1" style={{ ...serif, color: MARINHO }}>{titulo}</h2>
    {sub && <p className="text-sm mt-1 mb-4 max-w-3xl">{sub}</p>}
    <div className="mt-4">{children}</div>
  </section>
);
const Cartao = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-xl p-4 border ${className}`} style={{ borderColor: "#d6d0c3", background: "#fbf9f4" }}>{children}</div>
);
const SemDado = () => <span className="italic" style={{ color: GRAFITE, opacity: 0.7 }}>sem dado</span>;

export default function PainelGrupo() {
  const hoje = today();
  const [exemplo, setExemplo] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [cfg, setCfg] = useState<Config>(CONFIG_PADRAO);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [metricasBd, setMetricasBd] = useState<Metrica[]>([]);
  const [marcos, setMarcos] = useState<Marco[]>([]);
  const [registro, setRegistro] = useState<Registro[]>([]);
  const [prazos, setPrazos] = useState<Prazo[]>([]);
  const [dist, setDist] = useState<Distribuicao[]>([]);
  const [testes, setTestes] = useState<Teste[]>([]);
  const [decisoes, setDecisoes] = useState<Decisao[]>([]);
  const [vincitMeses, setVincitMeses] = useState<Metrica[]>([]);
  const [novaDec, setNovaDec] = useState({ titulo: "", depois: "" });
  const [pergunta, setPergunta] = useState("");
  const [copiado, setCopiado] = useState(false);

  const carregar = useCallback(async () => {
    const s = createClient();
    const q = async (t: string) => { const r = await s.from(t).select("*"); if (r.error) throw new Error(`${t}: ${r.error.message}`); return r.data || []; };
    try {
      const [c, e, m, mc, r, p, d, t, dc] = await Promise.all([q("pg_config"), q("pg_empresas"), q("pg_metricas"), q("pg_marcos"), q("pg_registro"), q("pg_prazos"), q("pg_distribuicoes"), q("pg_testes"), q("pg_decisoes")]);
      const cf = { ...CONFIG_PADRAO } as any;
      for (const x of c as any[]) cf[x.chave] = Number(x.valor);
      setCfg(cf);
      setEmpresas((e as Empresa[]).sort((a: any, b: any) => a.ordem - b.ordem));
      setMetricasBd((m as any[]).map((x) => ({ ...x, receita: x.receita == null ? null : Number(x.receita), custo: x.custo == null ? null : Number(x.custo), caixa: x.caixa == null ? null : Number(x.caixa), meta: x.meta == null ? null : Number(x.meta), maior_cliente: x.maior_cliente == null ? null : Number(x.maior_cliente), horas: x.horas == null ? null : Number(x.horas) })));
      setMarcos(((mc as any[]).map((x) => ({ ...x, valor: Number(x.valor) })) as Marco[]).sort((a, b) => a.prazo.localeCompare(b.prazo)));
      setRegistro(r as Registro[]); setPrazos(p as Prazo[]);
      setDist((d as any[]).map((x) => ({ ...x, valor: Number(x.valor) })));
      setTestes(t as Teste[]);
      setDecisoes(dc as Decisao[]);
      // VINCIT: lê o financeiro do HUB (somente leitura)
      const [tx, ac] = await Promise.all([
        s.from("ag_transactions").select("kind,amount,paid,paid_at,due_date,client_id,transfer_id,account_id"),
        s.from("fin_accounts").select("opening_balance,archived"),
      ]);
      const saldo = ((ac.data as any[]) || []).filter((a) => !a.archived).reduce((n, a) => n + (Number(a.opening_balance) || 0), 0);
      const lanc = ((tx.data as any[]) || []).filter((x) => !x.transfer_id);
      const ag = agregarLancamentos(lanc, saldo);
      const meta = ((mc as any[]).sort((a, b) => a.prazo.localeCompare(b.prazo))[0]?.valor) ?? null;
      setVincitMeses(Object.entries(ag).map(([mes, v]) => ({
        empresa: "vincit", mes: mes + "-01", janela_meses: 1, receita: v.receita, custo: v.custo, caixa: v.caixa, meta: meta == null ? null : Number(meta),
        maior_cliente: v.maior_cliente, horas: null, fonte: "HUB · lançamentos pagos (ag_transactions)", responsavel: "Vinícius", data_ref: hoje, exemplo: false,
      })));
      setErro(null);
    } catch (ex: any) {
      setErro(String(ex?.message || ex));
    }
    setCarregando(false);
  }, [hoje]);
  useEffect(() => { carregar(); }, [carregar]);

  const ex = useMemo(() => dadosExemplo(hoje), [hoje]);
  const metricas: Metrica[] = useMemo(() => (exemplo ? ex.metricas : [...metricasBd, ...vincitMeses]), [exemplo, ex, metricasBd, vincitMeses]);
  const listaTestes = exemplo ? ex.testes : testes;
  const listaDist = exemplo ? ex.distribuicoes : dist;
  const listaAlertas = useMemo(() => alertas(metricas, listaTestes, cfg, hoje), [metricas, listaTestes, cfg, hoje]);

  const ultimo = (slug: string) => metricas.filter((m) => m.empresa === slug && m.janela_meses === 1).sort((a, b) => b.mes.localeCompare(a.mes))[0];
  const ref12 = (slug: string) => metricas.find((m) => m.empresa === slug && m.janela_meses > 1);
  const nomeEmp = (slug: string) => empresas.find((e) => e.slug === slug)?.nome || slug;
  const vincitUlt = ultimo("vincit");

  async function registrarDecisao(e: React.FormEvent) {
    e.preventDefault();
    if (!novaDec.titulo.trim() || !novaDec.depois.trim()) return;
    const r = await createClient().from("pg_decisoes").insert({ titulo: novaDec.titulo.trim(), depois_do_sim: novaDec.depois.trim() });
    if (r.error) return setErro(r.error.message);
    setNovaDec({ titulo: "", depois: "" }); carregar();
  }
  async function decidir(d: Decisao) {
    const r = await createClient().from("pg_decisoes").update({ decidida_em: hoje }).eq("id", d.id);
    if (r.error) return setErro(r.error.message);
    carregar();
  }
  const pedidoAtena = `Use o conector Palas Atena só em leitura: chame cerebro_buscar com a pergunta abaixo e responda em português do Brasil, citando as notas encontradas e dizendo "não conferi" onde faltar fonte. Não grave nada.\n\nPergunta: ${pergunta.trim()}`;
  async function copiar() { await navigator.clipboard.writeText(pedidoAtena); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }

  const riscos = (exemplo ? [] : registro).filter((x) => x.tipo === "risco");
  const oport = (exemplo ? [] : registro).filter((x) => x.tipo === "oportunidade");
  const pendentes = decisoes.filter((d) => !d.decidida_em);
  const prazosVisiveis = exemplo ? [] : prazos;

  if (carregando) return <p className="text-sm">Carregando o painel…</p>;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl" style={{ ...serif, color: MARINHO }}>Painel do Grupo</h1>
          <p className="text-sm mt-1">VINCIT, Isys e IPM Studio. Hoje: {dmy(hoje)}. Todo número mostra a data e quem responde por ele.</p>
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={exemplo} onChange={(e) => setExemplo(e.target.checked)} />
          Ver com dados de exemplo (não usa o banco)
        </label>
      </div>

      {exemplo && <div className="rounded-lg px-4 py-3 mb-6 text-sm border" style={{ borderColor: BRASA_TEXTO, color: BRASA_TEXTO }}>Você está vendo dados de exemplo. Nenhum número abaixo é real, serve para conferir os alertas.</div>}
      {erro && <div className="rounded-lg px-4 py-3 mb-6 text-sm border" style={{ borderColor: BRASA_TEXTO, color: BRASA_TEXTO }}>Erro ao ler o banco: {erro}. Se for "relation does not exist", a migração 20261216000100 ainda não foi rodada no SQL Editor.</div>}

      {listaAlertas.length > 0 && (
        <section className="mb-10" aria-label="Alertas">
          <h2 className="text-xl mb-2" style={{ ...serif, color: MARINHO }}>Alertas ({listaAlertas.length})</h2>
          <ul className="space-y-2">
            {listaAlertas.map((a) => (
              <li key={a.chave} className="text-sm rounded-lg px-4 py-2 border flex flex-wrap gap-x-3" style={{ borderColor: a.nivel === "alto" ? MARINHO : "#d6d0c3", background: a.nivel === "alto" ? "#e8ecf2" : "#fbf9f4" }}>
                <strong style={{ color: BRASA_TEXTO }}>{a.nivel === "alto" ? "Alto" : "Atenção"}</strong>
                <span>{a.texto}</span><span className="opacity-70">{a.onde}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Bloco n={1} titulo="Panorama por empresa" sub="Receita, custo, caixa e meta do último mês com dado. VINCIT lê os lançamentos pagos do HUB; Isys e IPM Studio mostram “sem dado” até existir um número com fonte.">
        <div className="grid md:grid-cols-3 gap-4">
          {(empresas.length ? empresas : [{ slug: "vincit", nome: "VINCIT" }, { slug: "isys", nome: "Isys" }, { slug: "ipm", nome: "IPM Studio" }] as any[]).map((e) => {
            const m = ultimo(e.slug); const r12 = ref12(e.slug);
            const p = m ? pctCliente(m) : r12 ? pctCliente(r12) : null;
            return (
              <Cartao key={e.slug}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl" style={{ ...serif, color: MARINHO }}>{e.nome}</h3>
                  {m?.exemplo && <Etiqueta>exemplo</Etiqueta>}
                </div>
                {m ? (
                  <dl className="mt-3 text-sm grid grid-cols-2 gap-y-1.5">
                    <dt>Mês</dt><dd className="text-right">{mesLabel(mesDe(m.mes))}</dd>
                    <dt>Receita</dt><dd className="text-right">{m.receita == null ? <SemDado /> : brl(m.receita)}</dd>
                    <dt>Custo</dt><dd className="text-right">{m.custo == null ? <SemDado /> : brl(m.custo)}</dd>
                    <dt>Caixa</dt><dd className="text-right">{m.caixa == null ? <SemDado /> : brl(m.caixa)}</dd>
                    <dt>Meta</dt><dd className="text-right">{m.meta == null ? <SemDado /> : brl(m.meta)}</dd>
                    <dt>Maior cliente</dt><dd className="text-right">{p == null ? <SemDado /> : `${p.toFixed(0)}%`}</dd>
                  </dl>
                ) : (
                  <p className="mt-3 text-sm"><SemDado /> mensal. {r12 ? "Há só a referência de 12 meses abaixo." : "Nenhum número com fonte ainda."}</p>
                )}
                {r12 && (
                  <div className="mt-3 pt-3 border-t text-xs" style={{ borderColor: "#d6d0c3" }}>
                    <p><strong>{r12.janela_meses} meses até {mesLabel(mesDe(r12.mes))}:</strong> receita {r12.receita == null ? "sem dado" : brl(r12.receita)}{r12.maior_cliente != null && `, maior cliente ${brl(r12.maior_cliente)} (${pctCliente(r12)?.toFixed(0)}%)`}.</p>
                    {r12.nota && <p className="mt-1">{r12.nota}</p>}
                  </div>
                )}
                <p className="mt-3 text-[11px] opacity-70">
                  {m ? `Fonte: ${m.fonte}. Responsável: ${m.responsavel}. Data: ${dmy(m.data_ref)}.` : r12 ? `Fonte: ${r12.fonte} Responsável: ${r12.responsavel}. Data: ${dmy(r12.data_ref)}.` : "Fonte e data: faltam."}
                </p>
              </Cartao>
            );
          })}
        </div>

        <h3 className="text-xl mt-8 mb-2" style={{ ...serif, color: MARINHO }}>Distância até as metas da VINCIT</h3>
        <div className="grid md:grid-cols-2 gap-4">
          {(marcos.length ? marcos : exemplo ? [{ rotulo: "R$ 25 mil por mês", valor: 25000, prazo: "2027-01-31" }, { rotulo: "R$ 60 mil por mês", valor: 60000, prazo: "2027-05-31" }] : []).map((mc) => {
            const d = distancia(vincitUlt?.receita ?? null, mc, hoje);
            return (
              <Cartao key={mc.prazo}>
                <p className="text-sm">{mc.rotulo} até {dmy(mc.prazo)}</p>
                <p className="text-2xl mt-1" style={{ ...serif, color: MARINHO }}>{d.falta == null ? <SemDado /> : d.falta === 0 ? "Meta batida no mês" : `faltam ${brl(d.falta)}`}</p>
                <p className="text-xs mt-1">{d.vencido ? "Prazo vencido" : `${d.dias} dias restantes`}{vincitUlt ? ` · base: receita de ${mesLabel(mesDe(vincitUlt.mes))}` : ""}{vincitUlt?.exemplo ? " (exemplo)" : ""}</p>
                <p className="text-[11px] opacity-70 mt-2">Meta definida por Vinícius em 16/12/2026. Leitura: receita mensal da VINCIT (a confirmar).</p>
              </Cartao>
            );
          })}
        </div>
      </Bloco>

      <Bloco n={2} titulo="Riscos e oportunidades" sub={`Alertas ligados: maior cliente acima de ${cfg.limite_cliente_pct}%, horas acima de ${cfg.limite_horas_mes} por mês e teste de 4 semanas vencido. Gravidade das cargas iniciais é proposta, ainda não validada.`}>
        {exemplo && <p className="text-sm mb-2">O registro real fica oculto no modo exemplo.</p>}
        {[["Riscos", riscos], ["Oportunidades", oport]].map(([nome, lista]: any) => (
          <div key={nome} className="mb-6">
            <h3 className="text-xl mb-2" style={{ ...serif, color: MARINHO }}>{nome} ({lista.length})</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead><tr className="text-left text-xs uppercase tracking-wide" style={{ color: BRASA_TEXTO }}>
                  <th className="py-2 pr-3">Item</th><th className="pr-3">Categoria</th><th className="pr-3">Gravidade</th><th className="pr-3">Sinal antecipado</th><th className="pr-3">Dono</th><th className="pr-3">Próximo passo</th><th className="pr-3">Revisar em</th><th>Data da carga</th>
                </tr></thead>
                <tbody>
                  {lista.map((r: Registro) => (
                    <tr key={r.codigo} className="align-top border-t" style={{ borderColor: "#d6d0c3" }}>
                      <td className="py-2 pr-3 max-w-xs"><strong>{r.codigo}</strong> {r.titulo}</td><td className="pr-3">{r.categoria}</td><td className="pr-3">{r.gravidade}</td>
                      <td className="pr-3 max-w-[200px]">{r.sinal}</td><td className="pr-3">{r.dono}</td><td className="pr-3 max-w-xs">{r.proximo_passo}</td><td className="pr-3 whitespace-nowrap">{dmy(r.revisar_em)}</td><td className="whitespace-nowrap">{dmy(r.data_ref)}</td>
                    </tr>
                  ))}
                  {!lista.length && <tr><td colSpan={8} className="py-3"><SemDado /></td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        <h3 className="text-xl mb-2" style={{ ...serif, color: MARINHO }}>Testes de 4 semanas</h3>
        {listaTestes.length ? (
          <ul className="text-sm space-y-1">{listaTestes.map((t) => (
            <li key={t.titulo}>{t.titulo}: {dmy(t.inicio)} a {dmy(t.prazo)} · {t.concluido ? "concluído" : t.prazo < hoje ? "vencido" : "em andamento"} · {t.responsavel} {t.exemplo && <Etiqueta>exemplo</Etiqueta>}</li>
          ))}</ul>
        ) : <p className="text-sm"><SemDado /> nenhum teste aberto.</p>}
      </Bloco>

      <Bloco n={3} titulo="Estrutura e prazos" sub="Regime de cada empresa, documentos, vesting da Isys e distribuição de lucro por fonte pagadora em cada mês. Onde está “não conferido”, falta confirmar com o contador ou com o documento.">
        <div className="grid md:grid-cols-3 gap-4 mb-6">
          {empresas.map((e) => (
            <Cartao key={e.slug}>
              <h3 className="text-lg" style={{ ...serif, color: MARINHO }}>{e.nome}</h3>
              <p className="text-sm mt-1">Regime: <strong>{exemplo ? "exemplo" : e.regime}</strong>{!e.regime_conferido && !exemplo && " (não conferido)"}</p>
              {e.observacao && !exemplo && <p className="text-xs mt-2">{e.observacao}</p>}
            </Cartao>
          ))}
        </div>
        <h3 className="text-xl mb-2" style={{ ...serif, color: MARINHO }}>Documentos e vesting</h3>
        <ul className="text-sm space-y-1 mb-6">
          {prazosVisiveis.filter((p) => p.tipo !== "regime").map((p) => (
            <li key={p.id}>{nomeEmp(p.empresa)} · {p.titulo} · prazo {dmy(p.prazo)} · {p.situacao} · {p.responsavel} · {dmy(p.data_ref)}</li>
          ))}
          {!prazosVisiveis.filter((p) => p.tipo !== "regime").length && <li><SemDado /></li>}
        </ul>
        <h3 className="text-xl mb-2" style={{ ...serif, color: MARINHO }}>Distribuição de lucro por fonte pagadora</h3>
        <p className="text-xs mb-2">Alerta a partir de 80% de {brl(cfg.alerta_lucro)} por fonte e por mês. O limite vale por fonte pagadora; confirmar a regra com o contador.</p>
        {distribuicaoPorMes(listaDist, cfg).length ? (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide" style={{ color: BRASA_TEXTO }}><th className="py-2">Mês</th><th>Fonte pagadora</th><th className="text-right">Valor</th><th>Situação</th></tr></thead>
            <tbody>{distribuicaoPorMes(listaDist, cfg).flatMap((m) => m.fontes.map((f) => (
              <tr key={m.mes + f.fonte} className="border-t" style={{ borderColor: "#d6d0c3" }}>
                <td className="py-2">{mesLabel(m.mes)}</td><td>{f.fonte}</td><td className="text-right">{brl(f.valor)}</td>
                <td className="pl-3" style={{ color: f.perto ? BRASA_TEXTO : undefined }}>{f.acima ? "Acima do limite" : f.perto ? "Perto do limite" : "Dentro"}</td>
              </tr>
            )))}</tbody>
          </table></div>
        ) : <p className="text-sm"><SemDado /> nenhuma distribuição lançada.</p>}
      </Bloco>

      <Bloco n={4} titulo="Decisões e conhecimento" sub="O que espera o sim do Vinícius e uma caixa de pergunta para a Atena. A Atena só é consultada em leitura (cerebro_buscar).">
        <h3 className="text-xl mb-2" style={{ ...serif, color: MARINHO }}>Esperando o seu sim ({pendentes.length})</h3>
        <ul className="text-sm space-y-2 mb-4">
          {pendentes.map((d) => (
            <li key={d.id} className="flex flex-wrap items-start justify-between gap-2 border-t pt-2" style={{ borderColor: "#d6d0c3" }}>
              <span><strong>{d.titulo}</strong><br /><span className="opacity-80">Depois do sim: {d.depois_do_sim}</span><br /><span className="text-xs opacity-70">{d.responsavel} · {dmy(d.criada_em)}</span></span>
              <button onClick={() => decidir(d)} className="text-sm underline underline-offset-4" style={{ color: MARINHO }}>Marcar como decidida</button>
            </li>
          ))}
          {!pendentes.length && <li><SemDado /> nenhuma decisão pendente.</li>}
        </ul>
        <form onSubmit={registrarDecisao} className="grid md:grid-cols-[1fr_1fr_auto] gap-2 mb-8 items-end">
          <label className="text-xs">Decisão<input value={novaDec.titulo} onChange={(e) => setNovaDec({ ...novaDec, titulo: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-lg border text-sm bg-white" style={{ borderColor: "#d6d0c3" }} /></label>
          <label className="text-xs">O que acontece depois do sim<input value={novaDec.depois} onChange={(e) => setNovaDec({ ...novaDec, depois: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-lg border text-sm bg-white" style={{ borderColor: "#d6d0c3" }} /></label>
          {/* única forma em brasa da tela: a ação de registrar */}
          <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold" style={{ background: BRASA, color: "#12161C" }}>Registrar decisão</button>
        </form>

        <h3 className="text-xl mb-2" style={{ ...serif, color: MARINHO }}>Perguntar à Atena (só leitura)</h3>
        <p className="text-xs mb-2">O HUB não guarda credencial da Atena. A caixa monta o pedido pronto para colar numa conversa do Claude com o conector Palas Atena ligado.</p>
        <textarea value={pergunta} onChange={(e) => setPergunta(e.target.value)} rows={3} placeholder="Ex.: o que já decidimos sobre vesting da Isys?" className="w-full px-3 py-2 rounded-lg border text-sm bg-white" style={{ borderColor: "#d6d0c3" }} />
        <button disabled={!pergunta.trim()} onClick={copiar} className="mt-2 px-4 py-2 rounded-lg text-sm border disabled:opacity-40" style={{ borderColor: MARINHO, color: MARINHO, background: OSSO }}>{copiado ? "Copiado" : "Copiar pedido para o Claude"}</button>
      </Bloco>

      <footer className="text-xs pb-8 opacity-80 border-t pt-4" style={{ borderColor: "#d6d0c3" }}>
        Painel interno do grupo Palas. Fora do corte: integração bancária, contabilidade, multiusuário, cobrança e venda. Dados de Isys e IPM Studio: sem dado até haver fonte.
      </footer>
    </div>
  );
}
