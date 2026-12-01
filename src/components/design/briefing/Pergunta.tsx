"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { shrink, uid } from "@/lib/design";
import { CORES, EIXOS_CLIENTE, ESTILOS, TIPOS_LOGO, type Q, type RefImg } from "@/lib/briefing-cliente";
import { Arquetipo, LetraEixos, Letras, Roda } from "./Visuais";

/* Campos do briefing público, em tema claro editorial (papel + tinta), feitos para o dedo no celular. */

const box = "w-full bg-white/70 border border-[#d9d4cb] rounded-xl px-4 py-3 text-[1rem] text-[#151515] placeholder:text-[#a39d93] outline-none focus:border-[#151515] transition-colors";
const pill = (on: boolean) => `px-3.5 py-2 rounded-full border text-[0.875rem] transition-colors ${on ? "bg-[#151515] border-[#151515] text-[#f4f2ee]" : "border-[#d0cabf] text-[#3a3733] hover:border-[#151515]"}`;

function Tags({ value, onChange, ph, sugest, max }: { value: string[]; onChange: (v: string[]) => void; ph?: string; sugest?: string[]; max?: number }) {
  const [t, setT] = useState("");
  const full = !!max && value.length >= max;
  const add = (raw: string) => { const v = raw.trim(); if (v && !value.includes(v) && !full) onChange([...value, v]); setT(""); };
  return (
    <div className="space-y-3">
      {!!sugest?.length && (
        <div className="flex flex-wrap gap-2">
          {sugest.map((s) => { const on = value.includes(s); return <button key={s} type="button" onClick={() => (on ? onChange(value.filter((x) => x !== s)) : add(s))} className={pill(on)} disabled={!on && full}>{s}</button>; })}
        </div>
      )}
      <div className={`${box} flex flex-wrap gap-2 items-center !py-2.5`}>
        {value.filter((v) => !sugest?.includes(v)).map((v) => (
          <span key={v} className="inline-flex items-center gap-1.5 max-w-full bg-[#151515] text-[#f4f2ee] rounded-full pl-3 pr-2 py-1 text-[0.875rem]"><span className="truncate">{v}</span><button type="button" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Tirar ${v}`} className="opacity-70 hover:opacity-100 px-1">×</button></span>
        ))}
        <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(t); } }} onBlur={() => add(t)}
          placeholder={full ? `Máximo de ${max}` : sugest?.length ? "Outra? Escreva e aperte Enter" : ph} disabled={full} className="flex-1 min-w-32 bg-transparent outline-none text-[1rem] py-1" enterKeyHint="done" />
      </div>
      {!!max && <p className="text-[0.75rem] text-[#8a847a]">{value.length} de {max}</p>}
    </div>
  );
}

/* Moodboard: dois quadros, como num processo criativo de estúdio. À esquerda o que seguir (gosto),
   à direita o que evitar (não gosto). Cada foto entra presa com fita, levemente torta, com a anotação à mão. */
const FITA = ["-2deg", "1.5deg", "-1deg", "2.5deg", "-2.5deg", "1deg"];
function Imagens({ value, onChange }: { value: RefImg[]; onChange: (v: RefImg[]) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [lado, setLado] = useState<RefImg["tipo"]>("gosto");
  const [busy, setBusy] = useState<RefImg["tipo"] | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  const cheio = value.length >= 16;
  function escolher(t: RefImg["tipo"]) { setLado(t); ref.current?.click(); }
  async function add(files: FileList | null) {
    if (!files) return;
    setBusy(lado);
    const novas: RefImg[] = [];
    for (const f of Array.from(files).filter((x) => x.type.startsWith("image/")).slice(0, Math.max(0, 16 - value.length))) {
      try { novas.push({ id: uid(), img: await shrink(f, 900, .78), tipo: lado }); } catch {}
    }
    onChange([...value, ...novas]); setBusy(null);
  }
  const up = (r: RefImg, p: Partial<RefImg>) => onChange(value.map((x) => (x.id === r.id ? { ...x, ...p } : x)));
  const quadro = (t: RefImg["tipo"]) => {
    const g = t === "gosto";
    const itens = value.filter((r) => r.tipo === t);
    const cor = g ? "#2f5d46" : "#9b2c1f";
    return (
      <div className="rounded-3xl p-3 sm:p-4 min-h-[16.25rem] relative" style={{ background: g ? "#ebe7df" : "#efe6e2", backgroundImage: "radial-gradient(rgba(0,0,0,.05) 1px, transparent 1px)", backgroundSize: "14px 14px" }}>
        <div className="flex items-start justify-between gap-2 mb-3 px-1">
          <div>
            <p className="text-[1.625rem] leading-none" style={{ fontFamily: '"Caveat", cursive', fontWeight: 700, color: cor }}>{g ? "Seguir" : "Evitar"}</p>
            <p className="text-[0.7812rem] mt-1" style={{ color: "#6f685e" }}>{g ? "o que você gosta e quer na marca" : "o que não combina com a marca"}</p>
          </div>
          <button type="button" onClick={() => escolher(t)} disabled={cheio || !!busy} className="shrink-0 rounded-full border px-3.5 py-2 text-[0.8438rem] bg-white/80" style={{ borderColor: cor, color: cor }}>{busy === t ? "Colando…" : "+ Imagens"}</button>
        </div>
        {!itens.length ? (
          <button type="button" onClick={() => escolher(t)} disabled={cheio} className="w-full rounded-2xl border border-dashed py-10 text-center text-[0.8438rem]" style={{ borderColor: "#bdb6aa", color: "#8a847a" }}>
            {g ? "Cole aqui prints, fotos e marcas que você admira" : "Cole aqui o que você não quer de jeito nenhum"}
          </button>
        ) : (
          <div className="columns-2 gap-3 [column-fill:_balance]">
            {itens.map((r, i) => (
              <figure key={r.id} className="inline-block w-full break-inside-avoid mb-3 relative bg-white p-1.5 pb-2 shadow-[0_2px_8px_rgba(0,0,0,.12)]" style={{ transform: `rotate(${FITA[i % FITA.length]})` }}>
                <span aria-hidden className="absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-4 rotate-[-3deg]" style={{ background: g ? "rgba(210,200,160,.75)" : "rgba(220,170,160,.75)" }} />
                <button type="button" onClick={() => setAberta(aberta === r.id ? null : r.id)} className="relative block w-full" aria-label="Anotar ou mover">
                  <img loading="lazy" decoding="async" src={r.img} alt="" className={`block w-full ${g ? "" : "grayscale-[35%]"}`} />
                  {!g && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to top right, transparent calc(50% - 1.5px), rgba(155,44,31,.6) 50%, transparent calc(50% + 1.5px))" }} />}
                </button>
                {r.note && aberta !== r.id && <figcaption className="text-[1.0625rem] leading-tight mt-1.5 px-0.5" style={{ fontFamily: '"Caveat", cursive', color: cor }}>{r.note}</figcaption>}
                {aberta === r.id && (
                  <div className="mt-2 space-y-2">
                    <input autoFocus value={r.note || ""} onChange={(e) => up(r, { note: e.target.value })} placeholder={g ? "O que você gosta aqui?" : "O que incomoda aqui?"} className={`${box} !py-2 !px-2.5 !text-[0.875rem]`} />
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => { up(r, { tipo: g ? "evitar" : "gosto" }); setAberta(null); }} className="flex-1 rounded-lg border border-[#d0cabf] py-1.5 text-[0.7812rem]">{g ? "→ Evitar" : "← Seguir"}</button>
                      <button type="button" onClick={() => { onChange(value.filter((x) => x.id !== r.id)); setAberta(null); }} className="rounded-lg border border-[#d0cabf] px-3 py-1.5 text-[0.7812rem]" aria-label="Tirar imagem">Tirar</button>
                      <button type="button" onClick={() => setAberta(null)} className="rounded-lg bg-[#151515] text-white px-3 py-1.5 text-[0.7812rem]">Ok</button>
                    </div>
                  </div>
                )}
              </figure>
            ))}
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="space-y-3">
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      <div className="grid md:grid-cols-2 gap-3">
        {quadro("gosto")}
        {quadro("evitar")}
      </div>
      <p className="text-[0.7812rem]" style={{ color: "#8a847a" }}>Toque numa imagem para escrever o porquê ou trocar de lado. {value.length} de 16 imagens.</p>
    </div>
  );
}

function Cores({ value, onChange, other }: { value: string[]; onChange: (v: string[]) => void; other?: string[] }) {
  const [t, setT] = useState("");
  const tog = (n: string) => onChange(value.includes(n) ? value.filter((x) => x !== n) : [...value, n]);
  const livres = value.filter((v) => !CORES.some((c) => c.n === v));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
        {CORES.map((c) => { const on = value.includes(c.n); const dis = other?.includes(c.n); return (
          <button key={c.n} type="button" onClick={() => tog(c.n)} disabled={dis} className={`rounded-xl p-1.5 text-left border transition-all ${on ? "border-[#151515] ring-1 ring-[#151515]" : "border-transparent"} ${dis ? "opacity-25" : ""}`} aria-pressed={on}>
            <span className="block h-11 rounded-lg border border-black/10" style={{ background: c.h }} />
            <span className="block text-[0.7188rem] mt-1 leading-tight text-[#3a3733]">{c.n}</span>
          </button>
        ); })}
      </div>
      <div className={`${box} flex flex-wrap gap-2 items-center !py-2.5`}>
        {livres.map((v) => <span key={v} className="inline-flex items-center gap-1.5 max-w-full bg-[#151515] text-[#f4f2ee] rounded-full pl-3 pr-2 py-1 text-[0.875rem]"><span className="truncate">{v}</span><button type="button" onClick={() => tog(v)} className="px-1 opacity-70">×</button></span>)}
        <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (t.trim()) tog(t.trim()); setT(""); } }} onBlur={() => { if (t.trim()) tog(t.trim()); setT(""); }} placeholder="Outra cor ou tom? Escreva" className="flex-1 min-w-32 bg-transparent outline-none text-[1rem] py-1" />
      </div>
    </div>
  );
}

export default function Pergunta({ q, v, set, all }: { q: Q; v: any; set: (v: any) => void; all: any }) {
  const t = q.type || "text";
  return (
    <div>
      <label className="block text-[1.1875rem] md:text-[1.3125rem] leading-snug text-[#151515] font-medium">{q.l}{q.req && <span className="text-[#9b2c1f]"> *</span>}</label>
      {q.help && <p className="text-[0.875rem] text-[#7a746a] mt-1.5 leading-relaxed">{q.help}</p>}
      <div className="mt-4">
        {t === "text" && <input value={v || ""} onChange={(e) => set(e.target.value)} placeholder={q.ph} className={box} />}
        {t === "textarea" && <textarea value={v || ""} onChange={(e) => set(e.target.value)} placeholder={q.ph} rows={4} className={`${box} resize-y leading-relaxed`} />}
        {t === "chips" && <Tags value={v || []} onChange={set} ph={q.ph} sugest={q.sugest} max={q.max} />}
        {t === "multi" && (
          <div className="flex flex-wrap gap-2">{q.options!.map((o) => { const on = (v || []).includes(o); return <button key={o} type="button" onClick={() => set(on ? v.filter((x: string) => x !== o) : [...(v || []), o])} className={pill(on)}>{o}</button>; })}</div>
        )}
        {t === "single" && (
          <div className="grid gap-2">{q.options!.map((o) => <button key={o} type="button" onClick={() => set(v === o ? "" : o)} className={`${pill(v === o)} !rounded-xl text-left !py-3.5 !px-4`}>{o}</button>)}</div>
        )}
        {t === "eixos" && (
          <div className="space-y-6">
            {Object.entries(EIXOS_CLIENTE).map(([k, [a, z]]) => { const n = v?.[k] ?? 50; return (
              <div key={k}>
                <div className="flex justify-between gap-4 text-[0.875rem] mb-2"><span className={n < 40 ? "text-[#151515] font-semibold" : "text-[#8a847a]"}>{a}</span><span className={`text-right ${n > 60 ? "text-[#151515] font-semibold" : "text-[#8a847a]"}`}>{z}</span></div>
                <input type="range" min={0} max={100} value={n} onChange={(e) => set({ ...(v || {}), [k]: +e.target.value })} className="w-full h-8 accent-[#151515]" aria-label={`${a} ou ${z}`} />
              </div>
            ); })}
          </div>
        )}
        {t === "estilos" && (
          <div className="grid grid-cols-2 gap-2.5">
            {ESTILOS.map((e) => { const on = (v || []).includes(e.k); return (
              <button key={e.k} type="button" onClick={() => set(on ? v.filter((x: string) => x !== e.k) : [...(v || []), e.k])} aria-pressed={on}
                className={`rounded-2xl overflow-hidden text-left border-2 transition-all ${on ? "border-[#151515]" : "border-transparent"}`}>
                <span className="block h-24 relative px-3 pt-3" style={{ background: e.bg, color: e.fg }}>
                  <span className="block text-[1.625rem] leading-none" style={{ fontFamily: `"${e.font}"`, fontWeight: e.w, fontStyle: e.it ? "italic" : "normal", textTransform: e.up ? "uppercase" : "none", letterSpacing: e.up ? ".04em" : "-.01em" }}>Marca</span>
                  <span className="absolute left-3 bottom-3 w-7 h-1.5 rounded-full" style={{ background: e.ac }} />
                  {on && <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#151515] text-white grid place-items-center text-[0.8125rem]">✓</span>}
                </span>
                <span className="block bg-white/70 px-3 py-2"><span className="block text-[0.875rem] font-medium text-[#151515]">{e.l}</span><span className="block text-[0.75rem] text-[#8a847a]">{e.d}</span></span>
              </button>
            ); })}
          </div>
        )}
        {t === "logo" && (
          <div className="grid gap-2">
            {TIPOS_LOGO.map((o) => { const on = (v || []).includes(o.k); return (
              <button key={o.k} type="button" onClick={() => set(on ? v.filter((x: string) => x !== o.k) : [...(v || []), o.k])} className={`${pill(on)} !rounded-xl text-left !py-3 !px-4 flex items-center gap-4`}>
                <LogoIcon k={o.k} on={on} />
                <span><span className="block font-medium">{o.l}</span><span className={`block text-[0.7812rem] ${on ? "text-[#d6d1c8]" : "text-[#8a847a]"}`}>{o.d}</span></span>
              </button>
            ); })}
          </div>
        )}
        {t === "cores" && <Cores value={v || []} onChange={set} other={q.k === "cores_evita" ? all.cores_gosta : q.k === "cores_gosta" ? all.cores_evita : undefined} />}
        {t === "imagens" && <Imagens value={v || []} onChange={set} />}
        {t === "arquetipo" && <Arquetipo value={v} onChange={set} />}
        {t === "roda" && <Roda value={v || []} onChange={set} />}
        {t === "letras" && <Letras value={v || []} onChange={set} nome={all.marca_nome} />}
        {t === "letra_eixos" && <LetraEixos value={v || {}} onChange={set} nome={all.marca_nome} />}
      </div>
    </div>
  );
}

function LogoIcon({ k, on }: { k: string; on: boolean }) {
  const c = on ? "#f4f2ee" : "#151515";
  return (
    <svg viewBox="0 0 48 32" className="w-12 h-8 shrink-0" fill="none" stroke={c} strokeWidth="1.6">
      {k === "nome" && <text x="24" y="21" textAnchor="middle" fill={c} stroke="none" fontSize="13" fontFamily="Georgia, serif" fontStyle="italic">Nome</text>}
      {k === "simbolo" && <><circle cx="10" cy="16" r="6" /><path d="M21 13h20M21 19h14" /></>}
      {k === "iniciais" && <text x="24" y="23" textAnchor="middle" fill={c} stroke="none" fontSize="18" fontFamily="Georgia, serif">AG</text>}
      {k === "selo" && <><circle cx="24" cy="16" r="12" /><circle cx="24" cy="16" r="8.5" strokeDasharray="2 2" /></>}
      {k === "aberto" && <text x="24" y="22" textAnchor="middle" fill={c} stroke="none" fontSize="16">?</text>}
    </svg>
  );
}
