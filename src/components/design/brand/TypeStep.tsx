"use client";
import { useEffect, useMemo, useState } from "react";
import { PAIRS, loadFonts, fontWeights, nearWeight } from "@/lib/design";
import { FONT_CATS, fontDef, fontsOfCat, type FontCat } from "@/lib/fonts";
import { archetypeMix, SCALES } from "@/lib/brand-strategy";
import { systemsFor } from "@/lib/brand-knowledge";
import { FontSelect } from "../ui";
import type { StepProps } from "./types";

/** sugestão simples pela personalidade do briefing */
function suggest(ax: any = {}): string[] {
  const v = (k: string) => ax[k] ?? 50; const out: string[] = [];
  if (v("classica") < 35) out.push("classica", "elegante");
  if (v("classica") > 65) out.push("direta", "tech", "minimal");
  if (v("acessivel") > 65) out.push("elegante", "editorial");
  if (v("discreta") > 65) out.push("forte", "arrojada", "condensada");
  if (v("seria") > 65) out.push("geometrica", "manuscrita");
  if (v("racional") > 65) out.push("humana", "editorial");
  if (v("simples") < 35) out.push("minimal");
  return Array.from(new Set(out)).slice(0, 3);
}

/** uma dupla pronta: letra de título, de texto e (opcional) de gesto, com o motivo da sugestão */
type Opt = { k: string; l: string; por: string; title: string; body: string; accent?: string; tw?: number; ti?: boolean };

/** Tipografia em 3 passos: escolher uma dupla sugerida, ajustar, e (se quiser) trocar uma fonte no acervo.
    Todas as fontes de origem (logotipo, arquétipos, pré-projeto, Claude, briefing) viram UMA lista de sugestões. */
export default function TypeStep({ d, set }: StepProps) {
  const t = d.type || {};
  const name = d.brief?.nome || "Sua marca";
  const [sample, setSample] = useState(d.brief?.slogan || "Feita para quem sabe o que quer");
  const [acervo, setAcervo] = useState(false);
  const mix = archetypeMix(d.strategy);
  // as letras e os estilos que o cliente marcou no briefing mandam mais que arquétipo e nicho
  const ranked = systemsFor(mix.map((m) => m.a.k), d.strategy?.nicho, { letras: d.cliente?.letras, estilos: d.cliente?.estilos, serifa: d.gosto?.eixos?.serifa });
  const [cat, setCat] = useState<FontCat>((fontDef(t.title || "")?.cat) || "grotesca");

  const opts = useMemo(() => {
    const out: Opt[] = [];
    const texto = ranked[0]?.s.estrutura || "Inter";
    const lt = d.logotype && !d.logotype.svg ? d.logotype : null;
    if (lt?.font) out.push({ k: "logo", l: "A letra do logotipo", por: "do logotipo", title: lt.font, body: lt.font === texto ? "Inter" : texto, tw: lt.weight, ti: !!lt.italic });
    const gostou = Object.entries(d.gosto?.fontes || {}).filter(([, v]) => v === 1).map(([f]) => f);
    if (gostou.length) out.push({ k: "gosto", l: "O que o cliente marcou", por: "o cliente gostou", title: gostou[0], body: gostou[1] || texto });
    ranked.slice(0, 3).forEach(({ s, n, por }) => out.push({ k: s.k, l: s.l, por: por.includes("letras do cliente") ? "pelas letras do cliente" : por.includes("estilos do cliente") ? "pelos estilos do cliente" : n > 0 ? "pelos arquétipos e nicho" : "sistema de estúdio", title: s.editorial, body: s.estrutura, accent: s.gesto || "", ti: !!s.editorialItalic, tw: s.edWeight }));
    (d.concepts || []).filter((c: any) => c.fontes?.titulo).slice(0, 1).forEach((c: any) => out.push({ k: "claude", l: `Claude · ${c.nome}`, por: "veio com um símbolo", title: c.fontes.titulo, body: c.fontes.texto || texto }));
    const sug = suggest(d.brief?.eixos);
    [...PAIRS.filter((p) => sug.includes(p.k)), ...PAIRS].forEach((p) => out.push({ k: p.k, l: p.l, por: sug.includes(p.k) ? "pela personalidade" : "par clássico", title: p.title, body: p.body, tw: p.tw }));
    const seen = new Set<string>();
    return out.filter((o) => { const id = `${o.title}|${o.body}`; if (seen.has(id)) return false; seen.add(id); return true; }).slice(0, 6);
  }, [JSON.stringify([d.logotype?.font, d.logotype?.weight, d.gosto?.fontes, d.gosto?.eixos, d.strategy?.arquetipos, d.strategy?.nicho, d.concepts?.length, d.brief?.eixos, d.cliente?.letras, d.cliente?.estilos])]); // eslint-disable-line

  useEffect(() => { loadFonts(opts.flatMap((o) => [o.title, o.body, o.accent || ""]).filter(Boolean)); }, [opts]);
  useEffect(() => { loadFonts([t.title, t.body, t.accent].filter(Boolean)); }, [t.title, t.body, t.accent]);
  useEffect(() => { if (acervo) loadFonts(fontsOfCat(cat).map((x) => x.f)); }, [acervo, cat]);

  const T = (patch: any) => set({ type: { ...t, title: t.title || "Inter", body: t.body || "Inter", ...patch } });
  const apply = (o: Opt) => set({ type: { ...t, k: o.k, title: o.title, body: o.body, accent: o.accent ?? t.accent ?? "", ti: !!o.ti, tw: nearWeight(o.title, o.tw || t.tw || 700) } });
  const isOn = (o: Opt) => t.title === o.title && t.body === o.body;
  const ratio = t.scale || 1.25, base = t.base || 16;
  const levels = [["Display", 5], ["H1", 4], ["H2", 3], ["H3", 2], ["Destaque", 1], ["Texto", 0], ["Legenda", -1]] as const;
  const ltFont = d.logotype && !d.logotype.svg ? d.logotype.font : "";

  return (
    <div className="space-y-5">
      <section className="card p-5 rise">
        <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">1 · Escolha uma dupla</p>
        <p className="text-xs text-fog mt-1 mb-4 max-w-3xl">Sugestões juntando o logotipo, os arquétipos, o que o cliente marcou no pré-projeto e o briefing. Toque numa para usar; depois ajuste abaixo.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {opts.map((o) => (
            <button key={o.k + o.title} onClick={() => apply(o)} className={`text-left rounded-xl overflow-hidden border transition-colors ${isOn(o) ? "border-mint" : "border-line hover:border-fog"}`}>
              <div className="bg-[#f4f1ea] text-[#161616] px-4 py-4 h-32 overflow-hidden">
                <p className="text-4xl leading-none truncate" style={{ fontFamily: `"${o.title}"`, fontWeight: o.tw || 700, fontStyle: o.ti ? "italic" : "normal" }}>{name}</p>
                <p className="text-sm mt-3 leading-snug line-clamp-2" style={{ fontFamily: `"${o.body}"` }}>{d.brief?.slogan || "Texto de apoio, legenda e informação."}</p>
              </div>
              <div className="p-3">
                <div className="flex items-center justify-between gap-2"><p className="font-semibold text-sm truncate">{o.l}</p>{isOn(o) ? <span className="chip chip-mint !text-[0.625rem] shrink-0">em uso</span> : <span className="chip !text-[0.625rem] shrink-0">{o.por}</span>}</div>
                <p className="text-[0.6875rem] text-fog mt-1 truncate">{o.title} + {o.body}{o.accent ? ` + ${o.accent}` : ""}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="card p-5 grid lg:grid-cols-[1fr_300px] gap-5">
        <div className="rounded-xl bg-[#f4f4f2] text-[#141414] p-6 md:p-8 min-h-56">
          {t.title ? (
            <>
              <p className="text-[0.6875rem] tracking-[.2em] uppercase opacity-60" style={{ fontFamily: t.body }}>Título · {t.title}</p>
              <p className="text-5xl md:text-6xl leading-[1.02] mt-2 break-words" style={{ fontFamily: `"${t.title}"`, fontWeight: t.tw || 700, fontStyle: t.ti ? "italic" : "normal" }}>{name}</p>
              <p className="text-2xl mt-3" style={{ fontFamily: `"${t.title}"`, fontWeight: t.tw || 700, fontStyle: t.ti ? "italic" : "normal" }}>{sample}</p>
              {t.accent && <p className="text-3xl mt-3 -rotate-2 text-[#c2410c]" style={{ fontFamily: `"${t.accent}"` }}>{name.toLowerCase()}</p>}
              <p className="text-[0.6875rem] tracking-[.2em] uppercase opacity-60 mt-6" style={{ fontFamily: t.body }}>Texto · {t.body}</p>
              <p className="text-base leading-relaxed mt-1 max-w-xl" style={{ fontFamily: `"${t.body}"` }}>Este é o texto corrido da marca: legendas, site, etiquetas e descrições de produto. Precisa ser fácil de ler em tamanho pequeno, no celular e impresso.</p>
            </>
          ) : <p className="text-sm text-neutral-500">Escolha uma dupla acima para ver a marca escrita com ela.</p>}
        </div>
        <div className="space-y-3">
          <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">2 · Ajuste</p>
          <div><label className="label">Título</label><FontSelect value={t.title} onChange={(f) => T({ title: f, tw: nearWeight(f, t.tw || 700) })} /></div>
          <div className="flex gap-2">
            <div className="flex-1"><label className="label">Peso do título</label><select value={t.tw || 700} onChange={(e) => T({ tw: +e.target.value })} className="input">{Array.from(new Set([...fontWeights(t.title || "Inter"), t.tw || 700])).sort((a, b) => a - b).map((w) => <option key={w} value={w}>{w}</option>)}</select></div>
            {fontDef(t.title)?.it && <button onClick={() => T({ ti: !t.ti })} className={`chip !px-3 self-end !py-2 italic ${t.ti ? "chip-mint" : ""}`}>Itálico</button>}
          </div>
          {ltFont && ltFont !== t.title && <button onClick={() => T({ title: ltFont, tw: nearWeight(ltFont, d.logotype.weight || 700), ti: !!d.logotype.italic })} className="text-[0.6875rem] text-mint">Usar a letra do logotipo ({ltFont}) no título</button>}
          <div><label className="label">Texto</label><FontSelect value={t.body} onChange={(f) => T({ body: f })} /></div>
          <div><label className="label">Gesto (opcional, uma palavra por peça)</label><FontSelect value={t.accent || ""} onChange={(f) => T({ accent: f })} /></div>
          {t.accent && <button onClick={() => T({ accent: "" })} className="text-[0.6875rem] text-fog hover:text-paper">Sem letra de gesto</button>}
          <div><label className="label">Frase de teste</label><input value={sample} onChange={(e) => setSample(e.target.value)} className="input" /></div>
          <button onClick={() => setAcervo(!acervo)} className="btn btn-ghost w-full">{acervo ? "Fechar o acervo" : "3 · Procurar outra fonte no acervo"}</button>
        </div>
      </section>

      {acervo && (
        <section className="card p-5 rise">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3"><p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">Acervo · Google Fonts e Fontshare, grátis para uso comercial</p><p className="text-xs text-fog">{FONT_CATS.find((c) => c.k === cat)?.d}</p></div>
          <div className="flex flex-wrap gap-1.5 mb-4">{FONT_CATS.map((c) => <button key={c.k} onClick={() => setCat(c.k)} className={`chip !px-3 !py-1 ${cat === c.k ? "chip-mint" : "hover:text-paper"}`}>{c.l}</button>)}</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {fontsOfCat(cat).map((x) => (
              <div key={x.f} className={`rounded-xl border p-3 ${t.title === x.f || t.body === x.f ? "border-mint" : "border-line"}`}>
                <p className="text-3xl truncate leading-tight" style={{ fontFamily: `"${x.f}"`, fontWeight: x.w.includes(700) ? 700 : x.w[0] }}>{name}</p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="flex-1 text-[0.6875rem] text-fog truncate">{x.f}{x.src === "fontshare" ? " · Fontshare" : ""}</span>
                  <button onClick={() => T({ title: x.f, tw: nearWeight(x.f, t.tw || 700) })} className={`chip !px-2 !py-0.5 ${t.title === x.f ? "chip-mint" : ""}`}>Título</button>
                  <button onClick={() => T({ body: x.f })} className={`chip !px-2 !py-0.5 ${t.body === x.f ? "chip-mint" : ""}`}>Texto</button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[0.6875rem] text-fog mt-3">O guia dos tipos de letra fica no Pré-projeto. As do Fontshare não vêm no Canva: baixe em fontshare.com e envie no Kit de Marca.</p>
        </section>
      )}

      <details className="card p-5">
        <summary className="cursor-pointer font-mono text-[0.625rem] uppercase tracking-widest text-fog">Escala de tamanhos · {SCALES.find((s) => s.k === ratio)?.l || ratio} · texto {base}px</summary>
        <div className="grid lg:grid-cols-[1fr_280px] gap-5 mt-4">
          <div className="rounded-xl bg-[#f4f4f2] text-[#141414] p-6 space-y-1 overflow-hidden">
            {levels.map(([l, n]) => { const px = Math.round(base * ratio ** n); const title = n > 0; return (
              <div key={l} className="flex items-baseline gap-4">
                <span className="font-mono text-[0.625rem] text-neutral-500 w-20 shrink-0">{l} · {px}px</span>
                <span className="truncate" style={{ fontFamily: `"${title ? t.title || "Inter" : t.body || "Inter"}"`, fontWeight: title ? t.tw || 700 : 400, fontSize: Math.min(px, 72), lineHeight: title ? 1.05 : 1.5 }}>{title ? name : "Texto corrido da marca"}</span>
              </div>
            ); })}
          </div>
          <div className="space-y-3">
            <div className="space-y-1.5">{SCALES.map((sc) => <button key={sc.k} onClick={() => T({ scale: sc.k })} className={`w-full text-left chip !rounded-lg !px-3 !py-2 ${ratio === sc.k ? "chip-mint" : ""}`}>{sc.l}</button>)}</div>
            <div><label className="label">Tamanho do texto: {base}px</label><input type="range" min={12} max={20} value={base} onChange={(e) => T({ base: +e.target.value })} className="w-full accent-[var(--color-mint)]" /></div>
            <p className="text-[0.6875rem] text-fog">Cada nível é o anterior multiplicado pela razão. O padrão já serve para a maioria das marcas.</p>
          </div>
        </div>
      </details>
    </div>
  );
}
