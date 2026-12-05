"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { hexToHsl, hslToHex, readableOn } from "@/lib/design";
import { fontCssUrl } from "@/lib/fonts";
import { TYPE_GROUPS } from "@/lib/brand-knowledge";
import { ARCHETYPES } from "@/lib/brand-strategy";
import { LETRAS, LETRA_EIXOS, QUADRANTES, REGRAS, TRACOS, arqMix, arqPos, paletaDe, type Paleta } from "@/lib/briefing-cliente";

/* Perguntas visuais do briefing público: quadro de arquétipos, roda de cores e tipos de letra.
   Tema claro editorial, feitas para arrastar com o dedo. */

const ink = "#151515", fog = "#8a847a";
const chip = (on: boolean) => `px-3.5 py-2 rounded-full border text-[0.875rem] transition-colors ${on ? "bg-[#151515] border-[#151515] text-[#f4f2ee]" : "border-[#d0cabf] text-[#3a3733] hover:border-[#151515]"}`;

/** arrastar dentro de uma caixa: devolve x, y em 0..1 */
function useDrag(onMove: (x: number, y: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const at = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); onMove(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))); };
  const props = {
    ref,
    onPointerDown: (e: React.PointerEvent) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); at(e); },
    onPointerMove: (e: React.PointerEvent) => { if (e.buttons || e.pointerType === "touch") at(e); },
    style: { touchAction: "none" } as CSSProperties,
  };
  return props;
}

/* ───────── arquétipos ───────── */
export function Arquetipo({ value, onChange }: { value?: { x: number; y: number }; onChange: (v: { x: number; y: number }) => void }) {
  const drag = useDrag((x, y) => onChange({ x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 }));
  const mix = arqMix(value);
  const top = mix[0]?.a;
  const [ver, setVer] = useState<string | null>(null);
  const vendo = ARCHETYPES.find((a) => a.k === ver);
  const tons = ["#ece6dc", "#e6e0d3", "#e9e3d9", "#e3ddd0"];
  return (
    <div className="space-y-4">
      <div {...drag} className="relative w-full aspect-square max-w-[28.75rem] mx-auto rounded-2xl overflow-hidden border border-[#d0cabf] cursor-crosshair select-none">
        {QUADRANTES.map((q, i) => (
          <div key={q.k} className="absolute w-1/2 h-1/2 p-3" style={{ left: `${q.x * 50}%`, top: `${q.y * 50}%`, background: tons[i] }}>
            <p className={`text-[0.6875rem] tracking-[.16em] uppercase text-[#6f685e] ${q.x ? "text-right" : ""} ${q.y ? "absolute bottom-3 left-3 right-3" : ""}`}>{q.l}<span className="block normal-case tracking-normal text-[0.6875rem] text-[#9a9388]">{q.d}</span></p>
          </div>
        ))}
        <div className="absolute inset-x-0 top-1/2 h-px bg-[#cfc8bc]" /><div className="absolute inset-y-0 left-1/2 w-px bg-[#cfc8bc]" />
        <div className="absolute rounded-full border border-dashed border-[#c7c0b3]" style={{ left: "17%", top: "19%", width: "66%", height: "62%" }} />
        {ARCHETYPES.map((a) => {
          const p = arqPos(a.k); const m = mix.find((x) => x.a.k === a.k);
          return <span key={a.k} className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap pointer-events-none transition-all" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, fontSize: m ? 13 + m.pct / 10 : 12, fontWeight: m ? 600 : 400, color: m ? ink : "#9a9388", fontFamily: m ? '"Bodoni Moda", Georgia, serif' : undefined }}>{a.l}</span>;
        })}
        {value ? (
          <span className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={{ left: `${value.x * 100}%`, top: `${value.y * 100}%` }}>
            <span className="block w-9 h-9 rounded-full bg-[#151515] ring-4 ring-white/80 shadow-lg grid place-items-center text-[#f4f2ee] text-[0.625rem] tracking-widest">VOCÊ</span>
          </span>
        ) : <span className="absolute inset-0 grid place-items-center pointer-events-none"><span className="bg-[#151515] text-[#f4f2ee] text-[0.8125rem] rounded-full px-4 py-2">Toque e arraste</span></span>}
      </div>
      {top ? (
        <div className="bg-white/70 border border-[#d9d4cb] rounded-2xl p-4 md:p-5">
          <p className="text-[0.6875rem] tracking-[.18em] uppercase" style={{ color: fog }}>A sua marca hoje parece</p>
          <p className="text-[2rem] leading-tight mt-1" style={{ fontFamily: '"Bodoni Moda", Georgia, serif' }}>{top.l}</p>
          <p className="text-[0.9375rem] text-[#4a463f] mt-1">{top.d} Atrai {top.atracao.charAt(0).toLowerCase() + top.atracao.slice(1)}</p>
          <Tracos k={top.k} />
          <p className="text-[0.8125rem] mt-3" style={{ color: fog }}>Marcas assim: {top.marcas}</p>
          <div className="mt-4 space-y-3">
            {mix.map((m, i) => (
              <div key={m.a.k}>
                <div className="flex justify-between text-[0.8125rem]"><span>{m.a.l}</span><span className="tabular-nums">{m.pct}%</span></div>
                <div className="h-1.5 rounded-full bg-[#e2ddd4] overflow-hidden"><div className="h-full bg-[#151515] transition-all" style={{ width: `${m.pct}%` }} /></div>
                {i > 0 && TRACOS[m.a.k] ? <p className="text-[0.75rem] mt-1" style={{ color: fog }}>Traz um pouco de: {TRACOS[m.a.k].jeito.slice(0, 3).join(", ")}</p> : null}
              </div>
            ))}
          </div>
        </div>
      ) : <p className="text-[0.8125rem]" style={{ color: fog }}>Não precisa acertar: é um ponto de partida para a conversa.</p>}
      <div className="pt-1">
        <p className="text-[0.875rem] text-[#3a3733]">Na dúvida, conheça cada personalidade e veja com qual você se identifica:</p>
        <div className="flex flex-wrap gap-2 mt-2">
          {ARCHETYPES.map((a) => <button key={a.k} type="button" onClick={() => setVer(ver === a.k ? null : a.k)} className={chip(ver === a.k)}>{a.l}</button>)}
        </div>
        {vendo ? (
          <div className="mt-3 bg-white/70 border border-[#d9d4cb] rounded-2xl p-4">
            <p className="text-[1.375rem] leading-tight" style={{ fontFamily: '"Bodoni Moda", Georgia, serif' }}>{vendo.l}</p>
            <p className="text-[0.875rem] text-[#4a463f] mt-1">{vendo.d}</p>
            <Tracos k={vendo.k} />
            <button type="button" onClick={() => { const p = arqPos(vendo.k); onChange({ x: .5 + (p.x - .5) * .8, y: .5 + (p.y - .5) * .8 }); setVer(null); }} className="mt-4 w-full bg-[#151515] text-[#f4f2ee] rounded-full px-4 py-3 text-[0.9375rem]">Sou assim, levar o VOCÊ para cá</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** como é a personalidade: jeito de ser, sinais de que é você e um exemplo de fala */
function Tracos({ k }: { k: string }) {
  const t = TRACOS[k];
  if (!t) return null;
  return (
    <div className="mt-4 pt-4 border-t border-[#e2ddd4]">
      <p className="text-[0.6875rem] tracking-[.18em] uppercase" style={{ color: fog }}>Jeito de ser</p>
      <div className="flex flex-wrap gap-1.5 mt-2">{t.jeito.map((j) => <span key={j} className="px-3 py-1 rounded-full bg-[#ece6dc] text-[0.8125rem] text-[#3a3733]">{j}</span>)}</div>
      <p className="text-[0.6875rem] tracking-[.18em] uppercase mt-4" style={{ color: fog }}>É você se a sua marca</p>
      <ul className="mt-1.5 space-y-1">{t.seVe.map((x) => <li key={x} className="text-[0.875rem] text-[#3a3733] pl-4 relative before:content-['—'] before:absolute before:left-0 before:text-[#9a9388]">{x}</li>)}</ul>
      <p className="text-[1.0625rem] mt-3 italic" style={{ fontFamily: '"Bodoni Moda", Georgia, serif' }}>{t.fala}</p>
    </div>
  );
}

/* ───────── roda de cores ───────── */
export function Roda({ value, onChange }: { value: Paleta[]; onChange: (v: Paleta[]) => void }) {
  const [h, setH] = useState(28), [s, setS] = useState(45), [l, setL] = useState(62);
  const [regra, setRegra] = useState("analoga");
  const base = hslToHex(h, s, l);
  const pal = paletaDe(base, regra);
  const drag = useDrag((x, y) => {
    const dx = x - .5, dy = y - .5; const r = Math.min(.5, Math.hypot(dx, dy));
    setH(((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360); setS(Math.round((r / .5) * 100));
  });
  const pos = (hh: number, ss: number) => { const a = (hh * Math.PI) / 180, r = (Math.min(100, ss) / 100) * 50; return { left: `${50 + r * Math.sin(a)}%`, top: `${50 - r * Math.cos(a)}%` }; };
  const shade = l < 50 ? `rgba(0,0,0,${(50 - l) / 60})` : `rgba(255,255,255,${(l - 50) / 60})`;
  const salvar = () => { if (value.length >= 3) return; onChange([...value, { base, regra, cores: pal.map((x) => x.hex) }]); };
  const surpresa = () => { setH(Math.random() * 360); setS(30 + Math.random() * 60); setL(35 + Math.random() * 35); setRegra(REGRAS[Math.floor(Math.random() * REGRAS.length)].k); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{REGRAS.map((r) => <button key={r.k} type="button" onClick={() => setRegra(r.k)} className={chip(regra === r.k)}>{r.l}</button>)}</div>
      <p className="text-[0.8125rem]" style={{ color: fog }}>{REGRAS.find((r) => r.k === regra)?.d}</p>
      <div className="grid sm:grid-cols-[1fr_1fr] gap-5 items-center">
        <div {...drag} className="relative w-full max-w-[18.75rem] mx-auto aspect-square rounded-full cursor-crosshair select-none shadow-inner"
          style={{ ...drag.style, background: "conic-gradient(hsl(0 90% 55%), hsl(60 90% 55%), hsl(120 90% 45%), hsl(180 90% 45%), hsl(240 90% 60%), hsl(300 90% 55%), hsl(360 90% 55%))" }}>
          <div className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle, #fff 0%, rgba(255,255,255,.85) 18%, rgba(255,255,255,0) 72%)" }} />
          <div className="absolute inset-0 rounded-full" style={{ background: shade }} />
          {pal.slice(1, 3).map((x) => { const [hh, ss] = hexToHsl(x.hex); return <span key={x.role} className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow pointer-events-none" style={{ ...pos(hh, ss), background: x.hex }} />; })}
          <span className="absolute w-8 h-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-lg pointer-events-none" style={{ ...pos(h, s), background: base }} />
        </div>
        <div className="space-y-4">
          <div className="flex h-24 rounded-2xl overflow-hidden border border-black/10">
            {pal.map((x) => <div key={x.role} className="flex-1 flex items-end p-1.5" style={{ background: x.hex, color: readableOn(x.hex) }}><span className="text-[0.625rem] opacity-80 uppercase">{x.hex.slice(1)}</span></div>)}
          </div>
          <div>
            <div className="flex justify-between text-[0.8125rem] mb-1" style={{ color: fog }}><span>Mais escura</span><span>Mais clara</span></div>
            <input type="range" min={15} max={88} value={l} onChange={(e) => setL(+e.target.value)} className="w-full h-8 accent-[#151515]" aria-label="Claridade" />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={salvar} disabled={value.length >= 3} className="flex-1 bg-[#151515] text-[#f4f2ee] rounded-full px-4 py-3 text-[0.9375rem] disabled:opacity-40">{value.length >= 3 ? "3 paletas salvas" : "Salvar esta paleta"}</button>
            <button type="button" onClick={surpresa} className="px-4 py-3 rounded-full border border-[#cfc9be] text-[0.9375rem]">Surpreenda</button>
          </div>
        </div>
      </div>
      {!!value.length && (
        <div className="space-y-2">
          <p className="text-[0.75rem] tracking-[.16em] uppercase" style={{ color: fog }}>Suas paletas</p>
          {value.map((p, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="flex flex-1 h-10 rounded-xl overflow-hidden border border-black/10">{p.cores.map((c, j) => <span key={j} className="flex-1" style={{ background: c }} />)}</div>
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="w-9 h-9 rounded-full border border-[#cfc9be] text-[1.125rem] leading-none" aria-label="Tirar paleta">×</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────── tipos de letra ───────── */
export function Letras({ value, onChange, nome }: { value: string[]; onChange: (v: string[]) => void; nome?: string }) {
  const n = (nome || "").trim() || "Sua marca";
  const tog = (k: string) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  // só o CSS: o navegador baixa o arquivo da letra quando ela aparece na tela
  useEffect(() => {
    if (typeof document === "undefined") return;
    for (const f of LETRAS.flatMap((c) => c.mais || [])) {
      const href = fontCssUrl(f);
      if (document.querySelector(`link[href="${href}"]`)) continue;
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l);
    }
  }, []);
  return (
    <div className="space-y-7">
      {TYPE_GROUPS.map((g) => (
        <div key={g.k}>
          <p className="text-[1rem] font-medium">{g.l}</p>
          <p className="text-[0.8438rem] leading-relaxed mt-0.5" style={{ color: "#6f685e" }}>{g.d}</p>
          <div className="space-y-2.5 mt-3">
            {LETRAS.filter((c) => c.grupo === g.k).map((c) => { const on = value.includes(c.k); return (
              <div key={c.k} className={`rounded-2xl border-2 bg-white/70 transition-all ${on ? "border-[#151515]" : "border-transparent"}`}>
                <button type="button" onClick={() => tog(c.k)} aria-pressed={on} className="w-full text-left p-4 pb-3">
                  <span className="flex items-start justify-between gap-2">
                    <span className="block text-[1.875rem] leading-[1.05] break-words" style={{ fontFamily: `"${c.ex}"`, fontWeight: c.w || 400, fontStyle: c.it ? "italic" : "normal", color: ink }}>{n}</span>
                    <span className={`shrink-0 w-6 h-6 rounded-full grid place-items-center text-[0.8125rem] ${on ? "bg-[#151515] text-white" : "border border-[#cfc9be]"}`}>{on ? "✓" : ""}</span>
                  </span>
                  <span className="block text-[0.875rem] font-medium mt-3">{c.l}</span>
                  <span className="block text-[0.8125rem] mt-0.5" style={{ color: "#6f685e" }}>Passa: {c.sente.charAt(0).toLowerCase() + c.sente.slice(1)}</span>
                  <span className="block text-[0.7812rem] mt-1" style={{ color: fog }}>{c.oque}</span>
                </button>
                {!!c.mais?.length && (
                  <div className="px-4 pb-4">
                    <p className="text-[0.7188rem] uppercase tracking-[.08em] mb-2" style={{ color: fog }}>Outras letras do mesmo tipo</p>
                    <div className="flex gap-2 overflow-x-auto snap-x pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible">
                      {c.mais.map((f) => (
                        <button key={f} type="button" onClick={() => !on && tog(c.k)} className="snap-start shrink-0 w-[42%] sm:w-auto rounded-xl bg-[#efebe4] px-3 py-3 text-left min-w-0">
                          <span className="block text-[1.5rem] leading-[1.1] truncate" style={{ fontFamily: `"${f}"`, color: ink }}>{n}</span>
                          <span className="block text-[0.7188rem] mt-1.5 truncate" style={{ color: fog }}>{f}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ); })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** fonte variável (Google Fonts, OFL): peso, largura, inclinação e espessura dos traços mudam ao vivo */
const FLEX_URL = "https://fonts.googleapis.com/css2?family=Roboto+Flex:opsz,slnt,wdth,wght,XOPQ,YOPQ@8..144,-10..0,25..151,100..1000,27..175,25..135&display=swap";
function useFlex() {
  useEffect(() => {
    if (typeof document === "undefined" || document.querySelector(`link[href="${FLEX_URL}"]`)) return;
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = FLEX_URL; document.head.appendChild(l);
  }, []);
}
/** como a amostra fica em cada ponto do controle (0 = lado esquerdo, 100 = direito) */
function flexStyle(k: string, v: number): { st: CSSProperties; caixa?: "up" | "low" } {
  const t = v / 100;
  const ax: Record<string, number> = { wght: 450, wdth: 100, slnt: 0, XOPQ: 96, YOPQ: 79, opsz: 72 };
  let ls = "normal", caixa: "up" | "low" | undefined;
  if (k === "peso") ax.wght = Math.round(100 + t * 900);
  if (k === "largura") { ax.wdth = Math.round(25 + t * 126); ax.wght = 600; }
  if (k === "contraste") { ax.XOPQ = Math.round(175 - t * 85); ax.YOPQ = Math.round(25 + t * 70); ax.wght = 500; }
  if (k === "inclinacao") ax.slnt = +(-10 * t).toFixed(1);
  if (k === "caixa") { caixa = v < 50 ? "up" : "low"; ls = v < 50 ? `${(0.32 * (50 - v) / 50).toFixed(3)}em` : "normal"; ax.wght = 400; }
  const fvs = Object.entries(ax).map(([a, n]) => `"${a}" ${n}`).join(", ");
  return { st: { fontFamily: `"Roboto Flex", "Jost", sans-serif`, fontVariationSettings: fvs, fontWeight: ax.wght, letterSpacing: ls, color: ink, transform: k === "inclinacao" ? `skewX(${(-6 * t).toFixed(1)}deg)` : undefined }, caixa };
}

export function LetraEixos({ value, onChange, nome }: { value: Record<string, number>; onChange: (v: Record<string, number>) => void; nome?: string }) {
  useFlex();
  const n = ((nome || "").trim() || "Marca").split(" ")[0];
  return (
    <div className="space-y-4">
      {LETRA_EIXOS.map((e) => { const v = value[e.k] ?? 50; const { st, caixa } = flexStyle(e.k, v); const txt = caixa === "up" ? n.toUpperCase() : caixa === "low" ? n.toLowerCase() : n; return (
        <div key={e.k} className="bg-white/70 border border-[#d9d4cb] rounded-2xl p-4">
          <p className="text-[0.9375rem] font-medium">{e.l}</p>
          <p className="text-[0.8125rem] mt-0.5" style={{ color: "#6f685e" }}>{e.d}</p>
          <div className="mt-3 rounded-xl bg-[#efebe4] h-[6.5rem] sm:h-[7.5rem] grid place-items-center overflow-hidden px-3">
            <span className="block leading-none whitespace-nowrap text-[clamp(2.5rem,13vw,4.25rem)] transition-[letter-spacing] duration-75" style={st}>{txt}</span>
          </div>
          <input type="range" min={0} max={100} value={v} onChange={(ev) => onChange({ ...value, [e.k]: +ev.target.value })} className="w-full h-8 mt-2 accent-[#151515]" aria-label={e.l} />
          <div className="flex justify-between gap-2 -mt-1">
            {([["a", e.aL, 0], ["z", e.zL, 100]] as const).map(([side, lab, val]) => { const on = side === "a" ? v < 40 : v > 60; return (
              <button key={side} type="button" onClick={() => onChange({ ...value, [e.k]: val })} className={`px-3 py-1.5 rounded-full border text-[0.7812rem] transition-colors ${on ? "bg-[#151515] border-[#151515] text-[#f4f2ee]" : "border-[#d0cabf] text-[#6f685e]"}`}>{side === "a" ? "← " : ""}{lab}{side === "z" ? " →" : ""}</button>
            ); })}
          </div>
        </div>
      ); })}
      <p className="text-[0.7812rem]" style={{ color: fog }}>Dica: a marca costuma usar duas letras, uma com personalidade para o nome e títulos e uma simples para os textos.</p>
    </div>
  );
}
