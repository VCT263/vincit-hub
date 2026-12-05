"use client";
import { useEffect, useMemo, useState } from "react";
import { ALL_FONTS, LOCKUPS, loadFonts, lockupSvg, logotypeSvg, symbolFont, fontWeights, nearWeight, type Logotype } from "@/lib/design";
import { fontDef } from "@/lib/fonts";
import { SvgView, FontSelect } from "../ui";
import type { StepProps } from "./types";
import { LOGO_VETADAS, logoVetada } from "@/lib/brand-coerencia";
import { systemsFor } from "@/lib/brand-knowledge";
import { archetypeMix } from "@/lib/brand-strategy";
import { AvisoTerritorio } from "./AvisoCoerencia";

export default function LogotypeStep({ d, set, go }: StepProps) {
  const pal: Record<string, string> = Object.fromEntries((d.palette || []).map((s: any) => [s.role, s.hex]));
  // fontes do sistema tipográfico que combina com o briefing, sem as vetadas para logotipo
  const sistemas = systemsFor(archetypeMix(d.strategy).map((m) => m.a.k), d.strategy?.nicho, { letras: d.cliente?.letras, estilos: d.cliente?.estilos, serifa: d.gosto?.eixos?.serifa });
  const sugeridas = Array.from(new Set([d.type?.title, d.type?.accent, ...sistemas.slice(0, 3).flatMap((x) => [x.s.editorial, x.s.estrutura])].filter((f): f is string => !!f && !logoVetada(f)))).slice(0, 5);
  const lt: Logotype = { text: d.brief?.nome || "Marca", font: sugeridas[0] || "Instrument Serif", weight: 700, tracking: 20, upper: true, kern: [], color: pal["Escuro"] || "#141414", sub: "", ...(d.logotype || {}) };
  const L = (patch: Partial<Logotype>) => set({ logotype: { ...lt, ...patch } });
  const [ready, setReady] = useState(0);
  useEffect(() => { loadFonts([lt.font]).then(() => setReady((x) => x + 1)); }, [lt.font]);
  const chars = Array.from(lt.upper ? lt.text.toUpperCase() : lt.text);
  const svg = useMemo(() => logotypeSvg(lt).svg, [JSON.stringify(lt), ready]); // eslint-disable-line
  const [pair, setPair] = useState(0);
  const dd = { ...d, logotype: lt };
  const hasSym = !!(d.symbol_id || d.logo_id);
  const sf = symbolFont(d);
  // mesma família do símbolo: leva junto o peso e o itálico dele, senão a letra parece outra
  const pickFont = (f: string) => { const m = symbolFont(d, f); L(m ? { font: f, weight: nearWeight(f, m.weight), italic: m.italic } : { font: f, weight: nearWeight(f, lt.weight) }); };
  const sameAsSym = !!sf && sf.font === lt.font && nearWeight(sf.font, sf.weight) === lt.weight && !!sf.italic === !!lt.italic;

  return (
    <div className="space-y-5">
      <AvisoTerritorio d={d} set={set} go={go} etapa="logotipo" />
      <section className="card p-5 rise grid lg:grid-cols-[1fr_320px] gap-5">
        <div>
          <div className="relative rounded-xl p-8 md:p-12 grid place-items-center min-h-56" style={{ background: pal["Claro"] || "#f4f4f2" }}>
            <div className="absolute inset-x-8 top-1/2 h-px bg-[#e03131]/30" />
            <SvgView svg={svg} className="w-full h-32" fonts={[lt.font]} />
          </div>
          {lt.svg && <div className="mt-4 rounded-xl bg-panel2 p-3 text-xs flex flex-wrap items-center gap-2"><span className="flex-1 min-w-48">Logotipo desenhado em vetor (fonte própria). Os ajustes abaixo valem só para um logotipo digitado.</span><button onClick={() => L({ svg: undefined })} className="btn btn-ghost btn-sm">Usar logotipo digitado</button></div>}
          <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog mt-4 mb-2">Ajuste entre pares (kerning óptico)</p>
          <div className="flex flex-wrap gap-1.5">
            {chars.slice(0, -1).map((c, i) => (
              <button key={i} onClick={() => setPair(i)} className={`chip !px-2.5 !py-1 font-mono ${pair === i ? "chip-mint" : ""}`}>{c}{chars[i + 1]}{lt.kern[i] ? ` ${lt.kern[i] > 0 ? "+" : ""}${lt.kern[i]}` : ""}</button>
            ))}
          </div>
          {chars.length > 1 && (
            <div className="flex items-center gap-3 mt-3">
              <span className="font-mono text-sm w-12">{chars[pair]}{chars[pair + 1]}</span>
              <input type="range" min={-150} max={150} value={lt.kern[pair] || 0} onChange={(e) => { const k = [...lt.kern]; k[pair] = +e.target.value; L({ kern: k }); }} className="flex-1 accent-[var(--color-mint)]" />
              <button onClick={() => L({ kern: [] })} className="btn btn-ghost btn-sm">Zerar</button>
            </div>
          )}
          <p className="text-[0.6875rem] text-fog mt-2">Olhe o espaço branco entre as letras, não a distância entre elas: pares como AV, LT e TA costumam precisar aproximar.</p>
        </div>
        <div className="space-y-3">
          <div><label className="label">Nome</label><input value={lt.text} onChange={(e) => L({ text: e.target.value, kern: [] })} className="input" /></div>
          <div><label className="label">Fonte</label><FontSelect value={lt.font} onChange={pickFont} />
            {logoVetada(lt.font) && !lt.svg && <p className="text-[0.6875rem] text-danger mt-1">{lt.font} é fonte padrão de IA e de template ({LOGO_VETADAS.slice(0, 4).join(", ")}…). Para sair do óbvio, use uma do sistema da marca:</p>}
            {(logoVetada(lt.font) || !d.logotype) && !lt.svg && sugeridas.length > 0 && <div className="flex flex-wrap gap-1 mt-1">{sugeridas.filter((f) => f !== lt.font).map((f) => <button key={f} onClick={() => pickFont(f)} className="chip !text-[0.6875rem] hover:text-paper" style={{ fontFamily: `"${f}"` }}>{f}</button>)}</div>}
            {sf && !lt.svg && (sameAsSym
              ? <p className="text-[0.6875rem] text-fog mt-1">Mesma letra do símbolo ({sf.font} {sf.weight}).</p>
              : <button onClick={() => L({ font: sf.font, weight: nearWeight(sf.font, sf.weight), italic: sf.italic })} className="text-[0.6875rem] text-mint mt-1">Usar a letra do símbolo: {sf.font} {sf.weight}{sf.italic ? " itálico" : ""}</button>)}</div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Peso</label><select value={lt.weight} onChange={(e) => L({ weight: +e.target.value })} className="input">{Array.from(new Set([...fontWeights(lt.font), lt.weight])).sort((a, b) => a - b).map((w) => <option key={w}>{w}</option>)}</select></div>
            <div><label className="label">Caixa</label><select value={lt.upper ? "a" : lt.lower ? "c" : "b"} onChange={(e) => L({ upper: e.target.value === "a", lower: e.target.value === "c", kern: [] })} className="input"><option value="a">ALTA</option><option value="c">minúscula</option><option value="b">Como digitado</option></select></div>
          </div>
          <div><label className="label">Forma</label><div className="flex gap-1.5">{([["linha", "Linha"], ["empilhado", "Empilhado"], ["selo", "Selo"]] as const).map(([k, l]) => <button key={k} onClick={() => L({ form: k })} className={`chip !px-3 !py-1 ${(lt.form || "linha") === k ? "chip-mint" : ""}`}>{l}</button>)}
            {fontDef(lt.font)?.it && <button onClick={() => L({ italic: !lt.italic })} className={`chip !px-3 !py-1 italic ${lt.italic ? "chip-mint" : ""}`}>Itálico</button>}</div></div>
          {lt.form && lt.form !== "linha" && <div><label className="label">Entrelinha: {lt.lead ?? 86}%</label><input type="range" min={55} max={120} value={lt.lead ?? 86} onChange={(e) => L({ lead: +e.target.value })} className="w-full accent-[var(--color-mint)]" /></div>}
          <div><label className="label">Gesto (variação de ângulo e altura): {lt.vary || 0}</label><input type="range" min={0} max={100} value={lt.vary || 0} onChange={(e) => L({ vary: +e.target.value })} className="w-full accent-[var(--color-mint)]" /><p className="text-[0.625rem] text-fog mt-0.5">Um pouco de gesto tira a cara de "digitado". Use pouco em marcas sérias.</p></div>
          <div><label className="label">Espaçamento geral (tracking): {lt.tracking}</label><input type="range" min={-60} max={400} value={lt.tracking} onChange={(e) => L({ tracking: +e.target.value })} className="w-full accent-[var(--color-mint)]" /></div>
          <div><label className="label">Descritor abaixo (opcional)</label><input value={lt.sub || ""} onChange={(e) => L({ sub: e.target.value })} className="input" placeholder="Ex.: DESIGN MOBILIÁRIO" /></div>
          <div><label className="label">Cor</label><div className="flex gap-1.5">{Object.values(pal).map((c) => <button key={c} onClick={() => L({ color: c })} className={`w-6 h-6 rounded-md border ${lt.color === c ? "ring-2 ring-mint border-paper" : "border-line"}`} style={{ background: c }} aria-label={c} />)}</div></div>
          {!d.logotype && <button onClick={() => L({})} className="btn btn-mint w-full">Salvar este logotipo</button>}
        </div>
      </section>

      <section className="rise">
        <div className="flex items-baseline justify-between mb-3"><p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">Assinaturas · a estrela marca a principal</p>{!hasSym && <button onClick={() => go("simbolo")} className="text-xs text-mint">Escolher um símbolo →</button>}</div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {LOCKUPS.filter((k) => k.k !== "monograma" || d.monogram).filter((k) => hasSym || (k.k !== "horizontal" && k.k !== "vertical" && k.k !== "simbolo")).map((k) => {
            const on = (d.principal || "horizontal") === k.k;
            return (
              <div key={k.k} className={`card overflow-hidden ${on ? "!border-mint" : ""}`}>
                <div className="grid grid-cols-2">
                  <div className="h-36 grid place-items-center p-5" style={{ background: pal["Claro"] || "#f4f4f2" }}><SvgView svg={lockupSvg(k.k, dd)} className="w-full h-full" /></div>
                  <div className="h-36 grid place-items-center p-5" style={{ background: pal["Escuro"] || "#111" }}><SvgView svg={lockupSvg(k.k, dd, "#ffffff")} className="w-full h-full" /></div>
                </div>
                <div className="p-3 flex items-center gap-2">
                  <div className="flex-1"><p className="font-semibold text-sm">{k.l}</p><p className="text-xs text-fog">{k.d}</p></div>
                  <button onClick={() => set({ logotype: lt, principal: k.k })} className={on ? "text-mint text-lg" : "text-fog hover:text-paper text-lg"} aria-label="Principal">{on ? "★" : "☆"}</button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
