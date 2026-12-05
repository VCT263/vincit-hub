"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PageHead from "@/components/PageHead";
import { Dinheiro, Pct, Ponto } from "@/components/agency/Num";
import { I } from "@/components/icons";
import { modeloDe } from "@/lib/modelos";
import { mesAtual, mesDoCliente, nomeMes, type MesCliente } from "@/lib/relatorio";

/** Clientes no Gestor (reformulado em 28/11): cada cartão mostra o mês do cliente (entregue × combinado e margem).
 *  A ficha completa fica em /agency/clientes/[id]; o cadastro guiado em /agency/clientes/novo. */
const STATUS = [{ v: "ativo", l: "Ativos" }, { v: "lead", l: "Leads" }, { v: "inativo", l: "Inativos" }];

export default function Clientes() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [mes, setMes] = useState<Record<string, MesCliente>>({});
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ativo");
  const m = mesAtual();

  useEffect(() => {
    const s = createClient();
    s.from("ag_clients").select("*").order("name").then(({ data }) => {
      setRows(data || []);
      for (const c of (data || []).filter((x: any) => x.status === "ativo")) mesDoCliente(s, c, m).then((d) => setMes((x) => ({ ...x, [c.id]: d })));
    });
  }, [m]);

  const list = (rows || []).filter((x) => (!status || x.status === status) && (!q || `${x.name} ${x.company || ""} ${x.segment || ""}`.toLowerCase().includes(q.toLowerCase())));
  const ativos = (rows || []).filter((x) => x.status === "ativo");
  const tot = useMemo(() => {
    const ds = ativos.map((c) => mes[c.id]).filter(Boolean) as MesCliente[];
    const contrato = ativos.reduce((a, c) => a + (Number(c.contract?.valor_mensal) || 0), 0);
    const comb = ds.reduce((a, d) => a + d.combinado.filter((x) => x.tipo !== "outro").reduce((b, x) => b + x.qtd, 0), 0);
    const feito = ds.reduce((a, d) => a + d.combinado.filter((x) => x.tipo !== "outro").reduce((b, x) => b + Math.min(x.feito, x.qtd), 0), 0);
    const margem = ds.reduce((a, d) => a + d.dinheiro.margem, 0);
    return { contrato, pct: comb ? (feito / comb) * 100 : null, margem, semContrato: ativos.filter((c) => !Number(c.contract?.valor_mensal)).length };
  }, [ativos, mes]);

  return (
    <>
      <PageHead kicker="GESTOR · 01 COMERCIAL" title="Clientes" desc={`Contrato, entregas e margem de cada cliente em ${nomeMes(m)}.`}>
        <Link href="/agency/clientes/novo" className="btn btn-mint"><I.plus className="w-4 h-4" />Novo cliente</Link>
      </PageHead>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-5">
        <div className="card p-4"><p className="text-[0.6875rem] text-fog">Contratos por mês</p><p className="font-display text-2xl font-extrabold mt-1"><Dinheiro v={tot.contrato} semCentavos /></p></div>
        <div className="card p-4"><p className="text-[0.6875rem] text-fog">Entregue do combinado</p><p className="font-display text-2xl font-extrabold mt-1"><Pct v={tot.pct} /></p></div>
        <div className="card p-4"><p className="text-[0.6875rem] text-fog">Margem dos clientes no mês</p><p className="font-display text-2xl font-extrabold mt-1"><Dinheiro v={tot.margem} semCentavos /></p></div>
        <div className="card p-4"><p className="text-[0.6875rem] text-fog">Ativos sem contrato</p><p className="font-display text-2xl font-extrabold mt-1 flex items-center gap-2"><Ponto ok={tot.semContrato === 0} />{tot.semContrato}</p></div>
      </div>

      <div className="flex flex-col md:flex-row gap-2 mb-4">
        <input className="input md:max-w-xs" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex gap-1 overflow-x-auto">{[...STATUS, { v: "", l: "Todos" }].map((s) => <button key={s.v} onClick={() => setStatus(s.v)} className={`btn btn-sm ${status === s.v ? "btn-mint" : "btn-ghost"}`}>{s.l} <span className="opacity-60">{s.v ? (rows || []).filter((x) => x.status === s.v).length : (rows || []).length}</span></button>)}</div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map((x) => {
          const d = mes[x.id]; const mo = modeloDe(x.modelo); const k = x.contract;
          const o = x.onboarding || []; const od = o.filter((s: any) => s.done).length;
          return (
            <Link key={x.id} href={`/agency/clientes/${x.id}`} className="card p-5 hover:border-mint transition-colors block">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-panel2 grid place-items-center font-display font-bold text-mint shrink-0">{(x.company || x.name)[0]?.toUpperCase()}</div>
                  <div className="min-w-0"><p className="font-semibold truncate">{x.company || x.name}</p><p className="text-xs text-fog truncate">{[mo?.curto, x.segment].filter(Boolean).join(" · ") || "–"}</p></div>
                </div>
                {k?.valor_mensal ? <span className="font-display font-bold shrink-0"><Dinheiro v={k.valor_mensal} semCentavos /></span> : <span className="chip text-[0.625rem] shrink-0">sem contrato</span>}
              </div>
              {x.status === "ativo" && (d ? (
                <div className="mt-4 space-y-2 text-xs">
                  {d.combinado.length ? (
                    <div><div className="flex justify-between text-fog mb-1"><span>Entregue no mês</span><span className="tabular-nums">{d.pctEntrega === null ? "–" : `${Math.round(d.pctEntrega)}%`}</span></div><div className="h-1.5 bg-panel2 rounded-full"><div className="h-full bg-mint rounded-full" style={{ width: `${Math.min(100, d.pctEntrega || 0)}%` }} /></div></div>
                  ) : <p className="text-fog">Sem escopo no contrato.</p>}
                  <div className="flex justify-between text-fog"><span className="flex items-center gap-1.5"><Ponto ok={d.atrasados ? false : d.entregues.length ? true : null} />{d.entregues.length} entregue(s){d.atrasados ? ` · ${d.atrasados} atrasado(s)` : ""}</span><span>margem <Dinheiro v={d.dinheiro.margem} semCentavos className="text-paper" /></span></div>
                </div>
              ) : <p className="text-xs text-fog mt-4">Calculando o mês…</p>)}
              {o.length > 0 && od < o.length && <p className="text-[0.6875rem] text-fog mt-2">Onboarding {od}/{o.length}</p>}
            </Link>
          );
        })}
        {rows && !list.length && <p className="text-fog text-sm col-span-full text-center py-10">Nenhum cliente.</p>}
        {!rows && <p className="text-fog text-sm col-span-full">Carregando…</p>}
      </div>
    </>
  );
}
