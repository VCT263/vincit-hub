"use client";
import { useState } from "react";
import Link from "next/link";
import { I } from "@/components/icons";
import { DURAS_PADRAO, checklistDaMarca, durasDe, paresDeCor, regrasDe, type Regras } from "@/lib/regrasMarca";
import type { StepProps } from "./types";

/* Etapa "Regras de uso": o kit de trabalho da marca (data.regras). Tudo aqui vai junto do
   direcionamento da IA (posts, vídeos, motion, peças, conector) e a grafia entra no Kit de estilo. */

type Col = { k: string; l: string; ph?: string; w?: string; opts?: [string, string][] };

function Rows({ rows, cols, onChange, add }: { rows: any[]; cols: Col[]; onChange: (r: any[]) => void; add: string }) {
  const up = (i: number, k: string, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="flex flex-col md:flex-row gap-2 md:items-center border-b border-line/60 md:border-0 pb-2 md:pb-0">
          {cols.map((c) => c.opts ? (
            <div key={c.k} className="flex gap-1 shrink-0">
              {c.opts.map(([v, l]) => <button key={v} type="button" onClick={() => up(i, c.k, v)} className={`chip !text-[11px] !px-2.5 !py-1 ${(r[c.k] || c.opts![0][0]) === v ? (v === "firme" ? "chip-mint" : "!border-amber-400/60 !text-amber-300") : "hover:text-paper"}`}>{l}</button>)}
            </div>
          ) : (
            <input key={c.k} value={r[c.k] || ""} onChange={(e) => up(i, c.k, e.target.value)} placeholder={c.ph || c.l} aria-label={c.l} className={`input !py-2 text-sm min-w-0 ${c.w || "flex-1"}`} />
          ))}
          <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="text-fog hover:text-danger self-end md:self-auto p-1" aria-label="Tirar linha"><I.trash className="w-3.5 h-3.5" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, {}])} className="btn btn-ghost btn-sm"><I.plus className="w-3.5 h-3.5" />{add}</button>
    </div>
  );
}

function Lista({ items, onChange, add, ph }: { items: string[]; onChange: (v: string[]) => void; add: string; ph?: string }) {
  return (
    <div className="space-y-2">
      {items.map((t, i) => (
        <div key={i} className="flex gap-2 items-center">
          <span className="font-mono text-[10px] text-fog w-5 shrink-0">{String(i + 1).padStart(2, "0")}</span>
          <input value={t} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} placeholder={ph} className="input !py-2 text-sm flex-1 min-w-0" />
          <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="text-fog hover:text-danger p-1" aria-label="Tirar"><I.trash className="w-3.5 h-3.5" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, ""])} className="btn btn-ghost btn-sm"><I.plus className="w-3.5 h-3.5" />{add}</button>
    </div>
  );
}

const Sec = ({ n, t, d, children }: { n: string; t: string; d: string; children: React.ReactNode }) => (
  <section className="card p-5 rise">
    <p className="font-mono text-[10px] uppercase tracking-widest text-fog">{n} · {t}</p>
    <p className="text-xs text-fog mt-1 mb-4 max-w-2xl">{d}</p>
    {children}
  </section>
);

export default function RulesStep({ d, set }: StepProps) {
  const r = regrasDe(d);
  const up = (patch: Partial<Regras>) => set({ regras: { ...r, ...patch, atualizado: new Date().toISOString().slice(0, 10) } });
  const pares = paresDeCor(d.palette);
  const check = checklistDaMarca(d);
  const [copiou, setCopiou] = useState(false);
  const nome = d.brief?.nome || "a marca";
  const firmes = (r.marketing || []).filter((m) => m.status === "firme").length;
  const hip = (r.marketing || []).length - firmes;

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-5 items-start">
      <div className="space-y-5">
        <Sec n="01" t="Grafia" d="O que não pode sair errado na tela, na legenda e no texto: nome da marca, @, nomes de produto e termos do nicho. Entra no vocabulário do Kit de estilo, então a legenda do vídeo já sai corrigida.">
          <Rows rows={r.grafia || []} onChange={(v) => up({ grafia: v })} add="Grafia" cols={[{ k: "certo", l: "Certo", ph: "Certo (ex.: ISYS Jeanswear)" }, { k: "errado", l: "Errado", ph: "Errado, separado por vírgula (ex.: Isys jeans, ISYS jeans)" }]} />
        </Sec>

        <Sec n="02" t="Números oficiais" d="Os únicos números que podem aparecer sem pedir fonte. Qualquer outro número precisa de referência real ou não entra.">
          <Rows rows={r.numeros || []} onChange={(v) => up({ numeros: v })} add="Número" cols={[{ k: "valor", l: "Número", ph: "Ex.: 28 anos de marca", w: "md:w-64" }, { k: "uso", l: "Quando usar", ph: "Quando usar / de onde vem" }]} />
        </Sec>

        <Sec n="03" t="Regras duras" d="Valem para qualquer peça, sem exceção. A marca já nasce com as regras padrão do HUB; troque ou acrescente as do cliente.">
          <Lista items={durasDe(d)} onChange={(v) => up({ duras: v })} add="Regra dura" ph="Ex.: Sem foto de cabide sozinha" />
          {Array.isArray(r.duras) && <button type="button" onClick={() => up({ duras: DURAS_PADRAO })} className="text-[11px] text-fog hover:text-paper mt-2 underline">Voltar às regras padrão</button>}
        </Sec>

        <Sec n="04" t="Montagem da peça" d="A ordem fixa de um post ou carrossel desta marca, de cima para baixo. As peças do Design e o Claude seguem.">
          <Lista items={r.montagem || []} onChange={(v) => up({ montagem: v })} add="Passo" ph="Ex.: Nome da peça em Playfair no topo" />
        </Sec>

        <Sec n="05" t="Metas de desempenho" d="Duas ou três metas por alcance (salvamentos, compartilhamentos, tempo assistido). A análise e o fechamento do mês comparam com elas. Só número real do Instagram.">
          <Rows rows={r.metas || []} onChange={(v) => up({ metas: v })} add="Meta" cols={[{ k: "nome", l: "Meta", ph: "Ex.: Salvamentos por alcance", w: "md:w-56" }, { k: "alvo", l: "Alvo", ph: "Ex.: ≥ 0,6%", w: "md:w-28" }, { k: "atual", l: "Hoje", ph: "Hoje (ex.: 0,52%)", w: "md:w-32" }, { k: "como", l: "Como medir", ph: "Como medir / de onde veio" }]} />
        </Sec>

        <Sec n="06" t="O que os números ensinaram" d="Regras de conteúdo e edição tiradas dos posts que mais funcionaram (e dos que não funcionaram). Hipótese é teste; firme é obrigatória. No fechamento, o Claude propõe subir ou tirar cada hipótese.">
          <Rows rows={r.marketing || []} onChange={(v) => up({ marketing: v })} add="Regra" cols={[{ k: "status", l: "Status", opts: [["hipotese", "Hipótese"], ["firme", "Firme"]] }, { k: "regra", l: "Regra", ph: "Ex.: Reel abre com a Isa falando, não com a cor da peça" }, { k: "prova", l: "Prova", ph: "Prova (post, data, número)", w: "md:w-72" }]} />
        </Sec>

        <Sec n="07" t="Ângulos que o público já respondeu" d="Os temas que já deram salvamento, compartilhamento ou DM. Viram pauta antes de qualquer ideia nova.">
          <Rows rows={r.angulos || []} onChange={(v) => up({ angulos: v })} add="Ângulo" cols={[{ k: "nome", l: "Ângulo", ph: "Ex.: Uma peça, vários jeitos de usar", w: "md:w-72" }, { k: "porque", l: "Por quê", ph: "Por quê (o número que mostrou)" }]} />
        </Sec>

        <Sec n="08" t="Itens extras do checklist" d="O checklist antes de publicar já sai do manual (cor, letras, contraste, grafia, números, regras duras). Acrescente aqui o que for só desta marca.">
          <Lista items={r.checklist || []} onChange={(v) => up({ checklist: v })} add="Item" ph="Ex.: Nome da peça na primeira linha da legenda" />
        </Sec>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-24">
        <section className="card p-5 rise">
          <p className="font-mono text-[10px] uppercase tracking-widest text-fog">Checklist antes de publicar</p>
          <p className="text-xs text-fog mt-1 mb-3">Sai sozinho do manual e destas regras. Vai junto de todo pedido de IA de {nome}.</p>
          <ul className="space-y-2">{check.map((c, i) => <li key={i} className="text-sm flex gap-2"><span className="text-mint shrink-0">☐</span><span>{c}</span></li>)}</ul>
          <button type="button" onClick={() => { navigator.clipboard?.writeText(check.map((c) => `☐ ${c}`).join("\n")).then(() => { setCopiou(true); setTimeout(() => setCopiou(false), 1500); }, () => {}); }} className="btn btn-ghost btn-sm mt-4"><I.copy className="w-3.5 h-3.5" />{copiou ? "Copiado" : "Copiar checklist"}</button>
        </section>

        {pares.length > 0 && (
          <section className="card p-5 rise">
            <p className="font-mono text-[10px] uppercase tracking-widest text-fog">Contraste calculado</p>
            <p className="text-xs text-fog mt-1 mb-3">Da paleta da etapa Cores (WCAG). Não precisa digitar.</p>
            <div className="space-y-1.5">
              {pares.filter((p, i, a) => a.findIndex((q) => q.fg.hex === p.bg.hex && q.bg.hex === p.fg.hex) > i).slice(0, 12).map((p, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="w-14 h-7 rounded-md grid place-items-center font-semibold shrink-0 border border-line" style={{ background: p.bg.hex, color: p.fg.hex }}>Aa</span>
                  <span className="flex-1 min-w-0 truncate">{p.fg.nome} sobre {p.bg.nome}</span>
                  <span className="font-mono text-fog">{p.razao.toFixed(1).replace(".", ",")}</span>
                  <span className={`chip !text-[10px] !px-2 !py-0.5 ${p.uso === "Nunca" ? "!text-danger" : p.uso === "Tudo" ? "chip-mint" : ""}`}>{p.uso}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="card p-5 rise text-sm space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-widest text-fog">Onde mais mora</p>
          <p className="text-fog text-xs">Fotografia (luz, faça e evite) fica na página de fotografia do manual; o técnico de vídeo (cortes, legenda, LUFS, som) fica no Kit de estilo, ligado a esta marca.</p>
          <Link href={d.kit_id ? `/audiovisual/kit?kit=${d.kit_id}` : "/audiovisual/kit"} className="chip inline-flex">Kit de estilo</Link>
          {(r.marketing || []).length > 0 && <p className="text-xs text-fog pt-1">{firmes} firme{firmes === 1 ? "" : "s"} · {hip} hipótese{hip === 1 ? "" : "s"}{r.atualizado ? ` · atualizado em ${r.atualizado.split("-").reverse().join("/")}` : ""}</p>}
        </section>
      </aside>
    </div>
  );
}
