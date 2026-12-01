import { Dinheiro, Pct } from "@/components/agency/Num";
import { nomeMes, type MesCliente } from "@/lib/relatorio";

/** Relatório do mês do cliente: o que foi feito e o que rendeu. Mesmo desenho na ficha do Gestor e no link do cliente (/relatorio/[token]).
 *  publico = esconde o que é interno (margem e custos). */
export default function RelatorioView({ d, cliente, analise, publico }: { d: MesCliente; cliente: string; analise?: string | null; publico?: boolean }) {
  const ig = d.instagram;
  const kpis: [string, React.ReactNode, string?][] = [
    ["Entregue do combinado", <Pct key="e" v={d.pctEntrega} />, `${d.combinado.reduce((a, c) => a + Math.min(c.feito, c.qtd), 0)} de ${d.combinado.reduce((a, c) => a + c.qtd, 0)}`],
    ["Publicados no Instagram", <span key="p" className="valor tabular-nums">{ig.posts}</span>, ig.alcance ? `${ig.alcance.toLocaleString("pt-BR")} de alcance` : "sem dados do Instagram"],
    ["Salvos + compart. por alcance", <Pct key="t" v={ig.taxa} />, `${ig.salvos} salvos · ${ig.compart} compart.`],
  ];
  if (d.acoes.total) kpis.push(["Ações da campanha", <span key="a" className="valor tabular-nums">{d.acoes.concluidas}/{d.acoes.total}</span>, d.acoes.vendas != null ? `vendas do mês R$ ${d.acoes.vendas.toLocaleString("pt-BR")}` : "concluídas"]);
  if (!publico) kpis.push(["Margem do cliente", <Dinheiro key="m" v={d.dinheiro.margem} semCentavos />, d.dinheiro.margemPct != null ? `${Math.round(d.dinheiro.margemPct)}% do que entrou` : "sem receita no mês"]);

  return (
    <div className="space-y-5">
      <div>
        <p className="font-mono text-[0.6875rem] text-mint tracking-widest uppercase">Relatório de {nomeMes(d.mes)}</p>
        <h2 className="font-display text-2xl md:text-3xl font-extrabold mt-1">{cliente}</h2>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {kpis.map(([k, v, sub]) => (
          <div key={k} className="bg-panel2 rounded-xl p-3.5"><p className="text-[0.6875rem] text-fog">{k}</p><p className="font-display text-2xl font-extrabold mt-1">{v}</p>{sub && <p className="text-[0.6875rem] text-fog mt-0.5">{sub}</p>}</div>
        ))}
      </div>

      {analise && <div className="card p-4 text-[0.9375rem] leading-relaxed whitespace-pre-wrap">{analise}</div>}

      {!!d.combinado.length && (
        <section>
          <h3 className="font-display font-bold mb-2">Combinado × entregue</h3>
          <ul className="space-y-2">{d.combinado.map((c, i) => (
            <li key={i} className="text-sm">
              <div className="flex justify-between"><span>{c.item}</span><span className="tabular-nums text-fog">{c.tipo === "outro" ? "marcar à mão" : `${c.feito}/${c.qtd}`}</span></div>
              {c.tipo !== "outro" && <div className="h-1.5 bg-panel2 rounded-full mt-1"><div className="h-full bg-mint rounded-full" style={{ width: `${Math.min(100, c.qtd ? (c.feito / c.qtd) * 100 : 0)}%` }} /></div>}
            </li>
          ))}</ul>
        </section>
      )}

      <section>
        <h3 className="font-display font-bold mb-2">O que foi feito</h3>
        {!d.entregues.length && !d.gravacoes.length && !d.paginas.length ? <p className="text-sm text-fog">Nada publicado ou entregue neste mês.</p> : (
          <ul className="divide-y divide-line/60 text-sm">
            {d.entregues.map((e) => <li key={e.id} className="py-2 flex gap-3"><span className="text-fog tabular-nums text-xs w-12 shrink-0 pt-0.5">{e.quando.slice(8, 10)}/{e.quando.slice(5, 7)}</span><span className="flex-1 min-w-0">{e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer" className="hover:text-mint">{e.titulo}</a> : e.titulo}</span><span className="chip text-[0.625rem] shrink-0">{e.formato || "Conteúdo"}</span></li>)}
            {d.gravacoes.map((g) => <li key={g.id} className="py-2 flex gap-3"><span className="text-fog tabular-nums text-xs w-12 shrink-0 pt-0.5">{g.data.slice(8, 10)}/{g.data.slice(5, 7)}</span><span className="flex-1">{g.titulo}</span><span className="chip text-[0.625rem]">Gravação</span></li>)}
            {d.paginas.map((p) => <li key={p.id} className="py-2 flex gap-3"><span className="w-12 shrink-0" /><span className="flex-1">{p.titulo} ({p.telas} telas)</span><span className="chip text-[0.625rem]">{p.status === "entregue" ? "Site entregue" : "Site aprovado"}</span></li>)}
          </ul>
        )}
        {(d.emAndamento > 0) && <p className="text-xs text-fog mt-2">{d.emAndamento} conteúdo(s) planejado(s) para o mês ainda em produção{d.atrasados ? `, ${d.atrasados} atrasado(s)` : ""}.</p>}
      </section>

      {!!ig.top.length && (
        <section>
          <h3 className="font-display font-bold mb-2">O que mais rendeu</h3>
          <ul className="space-y-2">{ig.top.map((p, i) => (
            <li key={i} className="bg-panel2 rounded-xl p-3 text-sm">
              <p className="truncate">{p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer" className="hover:text-mint">{p.legenda || "Post"}</a> : p.legenda || "Post"}</p>
              <p className="text-[0.6875rem] text-fog mt-0.5">{p.alcance.toLocaleString("pt-BR")} de alcance · {p.salvos} salvos · {p.compart} compartilhamentos</p>
            </li>
          ))}</ul>
        </section>
      )}

      {!publico && (
        <section className="grid grid-cols-3 gap-2 text-sm">
          <div className="bg-panel2 rounded-xl p-3"><p className="text-[0.6875rem] text-fog">Recebido</p><p className="font-display text-lg font-bold"><Dinheiro v={d.dinheiro.recebido} semCentavos /></p></div>
          <div className="bg-panel2 rounded-xl p-3"><p className="text-[0.6875rem] text-fog">Em aberto</p><p className="font-display text-lg font-bold"><Dinheiro v={d.dinheiro.aberto} semCentavos /></p></div>
          <div className="bg-panel2 rounded-xl p-3"><p className="text-[0.6875rem] text-fog">Custos do cliente</p><p className="font-display text-lg font-bold"><Dinheiro v={d.dinheiro.custos} semCentavos /></p></div>
        </section>
      )}
    </div>
  );
}
