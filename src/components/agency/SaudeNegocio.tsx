import Link from "next/link";
import { brl, brlShort } from "@/lib/agency";
import { ALOC_INFO, saude } from "@/lib/gestao";
import { Dinheiro, Pct, Ponto } from "@/components/agency/Num";

/** Saúde do negócio: os 4 números que decidem, com o alvo ao lado (Visão geral do Gestor). */
export default function SaudeNegocio({ s, saldo }: { s: ReturnType<typeof saude>; saldo: number }) {
  const { r, aloc, pct } = s;
  return (
    <section className="mb-5 space-y-3 rise">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-4">
          <p className="text-xs text-fog">Receita em 12 meses</p>
          <p className="font-display text-[1.625rem] md:text-3xl font-extrabold tracking-tight mt-1"><Dinheiro v={r.receita} semCentavos /></p>
          <p className="valor text-[0.6875rem] text-fog mt-1">média de {brlShort(s.media)} por mês{s.mrr ? ` · contratos ${brlShort(s.mrr)}/mês` : ""}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-fog flex items-center gap-1.5"><Ponto ok={s.maior ? s.maior.pct < 50 : null} />Maior cliente</p>
          <p className="font-display text-[1.625rem] md:text-3xl font-extrabold tracking-tight mt-1">{s.maior ? <Pct v={s.maior.pct} /> : "–"}</p>
          <p className="valor text-[0.6875rem] text-fog mt-1 truncate">{s.maior ? `da receita vem de ${s.maior.nome}` : "sem recebimentos"}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-fog flex items-center gap-1.5"><Ponto ok={r.receita ? pct(r.saida.lucro) >= aloc.lucro : null} />Ficou na empresa</p>
          <p className="font-display text-[1.625rem] md:text-3xl font-extrabold tracking-tight mt-1"><Pct v={pct(r.saida.lucro)} /></p>
          <p className="valor text-[0.6875rem] text-fog mt-1">alvo {aloc.lucro}% · {brlShort(r.saida.lucro)} em 12 meses</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-fog flex items-center gap-1.5"><Ponto ok={s.mesesCaixa === null ? null : s.mesesCaixa >= 3} />Meses de caixa</p>
          <p className="font-display text-[1.625rem] md:text-3xl font-extrabold tracking-tight mt-1 valor tabular-nums">{s.mesesCaixa === null ? "–" : s.mesesCaixa.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</p>
          <p className="valor text-[0.6875rem] text-fog mt-1">saldo {brlShort(saldo)} ÷ custo de {brlShort(s.custoMes)}/mês · alvo 3</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-5 gap-3">
        <div className="card p-5 lg:col-span-3">
          <div className="flex items-center justify-between mb-3"><p className="font-display font-bold">Para onde foi o dinheiro · 12 meses</p><Link href="/agency/financeiro?tab=fechamento" className="text-xs text-fog hover:text-mint">Fechamento →</Link></div>
          <div className="flex h-3 rounded-full overflow-hidden mb-3 bg-panel2">{ALOC_INFO.map((a) => <div key={a.k} style={{ width: `${Math.max(0, pct(r.saida[a.k]))}%`, background: a.c }} title={a.l} />)}</div>
          <ul className="space-y-2">{ALOC_INFO.map((a) => { const real = pct(r.saida[a.k]); const alvo = aloc[a.k]; const ruim = a.k === "lucro" || a.k === "impostos" ? real < alvo - 2 : real > alvo + 5; return (
            <li key={a.k} className="flex items-center gap-2 text-sm">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: a.c }} />
              <span className="flex-1 truncate">{a.l}</span>
              <span className={`tabular-nums text-xs ${ruim ? "text-danger" : "text-paper"}`}>{Math.round(real)}%</span>
              <span className="tabular-nums text-[0.6875rem] text-fog w-14 text-right">alvo {alvo}%</span>
              <span className="tabular-nums text-[0.6875rem] text-fog w-16 text-right hidden sm:block">{brlShort(r.saida[a.k])}</span>
            </li>
          ); })}</ul>
        </div>
        <div className="card p-5 lg:col-span-2">
          <p className="font-display font-bold mb-3">O que fazer</p>
          {!s.alertas.length ? <p className="text-sm text-fog">Tudo dentro do alvo. Mantenha o fechamento todo mês.</p> : (
            <ul className="space-y-2">{s.alertas.map((a, i) => (
              <li key={i} className={`text-sm rounded-lg px-3 py-2 border ${a.nivel === "alto" ? "border-danger/40 bg-danger/5" : "border-line bg-panel2"}`}>{a.t}</li>
            ))}</ul>
          )}
          {!!s.faltaNota.length && <Link href="/agency/financeiro?tab=notas" className="text-xs text-fog hover:text-mint inline-block mt-3">Ver recebimentos sem nota ({brl(s.faltaNota.reduce((a, t) => a + Number(t.amount), 0))}) →</Link>}
        </div>
      </div>
    </section>
  );
}
