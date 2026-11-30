"use client";
import type { CSSProperties, ReactNode } from "react";

/* Capítulo Narrativa do manual (issue #216, método Vinci Society + StoryBrand + Neumeier):
   a marca como história antes da forma. Páginas: atributo e unicidade, jornada do herói
   (o cliente é o herói, a marca é o guia), personagem e regras do universo, flywheel e
   arquitetura de marcas. Leem data.brief; sem dado, sem página. */

type X = { W: number; H: number; ink: string; paper: string; acc: string; name: string; T: (s?: CSSProperties) => CSSProperties; B: (s?: CSSProperties) => CSSProperties };

const arr = (v: any): string[] => (Array.isArray(v) ? v.map(String).map((s) => s.trim()).filter(Boolean) : typeof v === "string" && v.trim() ? v.split(/\n+/).map((s) => s.trim()).filter(Boolean) : []);
const txt = (v: any) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : Array.isArray(v) ? v.join("; ") : "");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, "")}…` : s);
const fit = (s: string, big: number, small: number, from = 80, to = 360) => { const l = s.length; if (l <= from) return big; if (l >= to) return small; return Math.round(big - ((l - from) / (to - from)) * (big - small)); };
const Label = ({ x, children, style }: { x: X; children: ReactNode; style?: CSSProperties }) => <p style={x.B({ fontSize: 12, letterSpacing: ".26em", textTransform: "uppercase", fontWeight: 600, opacity: .6, ...style })}>{children}</p>;

/* ── jornada do herói: "Herói: …" uma parte por linha ── */
const PARTES = ["Herói", "Mundo comum", "Vilão", "Guia", "Plano", "Chamado à ação", "Sucesso", "Fracasso evitado"];
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export function jornadaDe(b: any): { p: string; t: string }[] {
  const fonte = txt(b?.jornada) ? b.jornada : /her[oó]i\s*:/i.test(b?.narrativa || "") ? b.narrativa : "";
  const out: { p: string; t: string }[] = [];
  for (const l of String(fonte || "").split(/\n+/)) {
    const m = l.match(/^\s*([^:]{2,24}):\s*(.+)$/);
    if (!m) continue;
    const p = PARTES.find((x) => norm(x) === norm(m[1].trim()));
    if (p) out.push({ p, t: m[2].trim() });
  }
  return out;
}
export const temJornada = (b: any) => jornadaDe(b).length >= 4;
export const temUnico = (b: any) => !!(txt(b?.atributo) || txt(b?.posicionamento) || txt(b?.vilao) || txt(b?.dor_cultural));
export const temUniverso = (b: any) => !!(txt(b?.personagem) || arr(b?.universo_valoriza).length || arr(b?.universo_rejeita).length);
export const temFlywheel = (b: any) => passosFlywheel(b?.flywheel).length >= 3;
export const temArquitetura = (b: any) => !!txt(b?.arquitetura);

/** Narrativa · atributo, unicidade, vilão e dor cultural */
export function UniqueSlide({ x, b }: { x: X; b: any }) {
  const tall = x.H > x.W;
  const at = txt(b.atributo); const [palavra, ...resto] = at.split(/[:.]\s*/);
  const pos = txt(b.posicionamento);
  // sem campo próprio, o vilão vem da jornada e a dor cultural do parágrafo dela dentro do problema
  const vilao = txt(b.vilao) || jornadaDe(b).find((j) => j.p === "Vilão")?.t || "";
  const dor = txt(b.dor_cultural) || (String(b.problema || "").split(/\n\s*\n/).find((p) => /dor cultural/i.test(p)) || "").replace(/^[^:]*dor cultural[^:]*:\s*/i, "").trim();
  const problema = !vilao && !dor ? txt(b.problema) : "";
  const cols = [["Vilão", vilao], ["Dor cultural", dor], ["O que o mercado erra", problema], ["Como o cliente quer ser visto", txt(b.identidade_cliente)]].filter(([, v]) => v) as [string, string][];
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: tall ? 22 : 30 }}>
      {palavra && (
        <div style={{ display: "grid", gridTemplateColumns: tall ? "1fr" : "auto 1fr", gap: tall ? 10 : 48, alignItems: "end", borderBottom: `2px solid ${x.ink}`, paddingBottom: 18 }}>
          <div><Label x={x}>Atributo único</Label><h2 style={x.T({ fontSize: tall ? 88 : 128, textTransform: "uppercase", lineHeight: .9, marginTop: 10, color: x.acc })}>{clip(palavra, 18)}</h2></div>
          {resto.length > 0 && <p style={x.B({ fontSize: 24, lineHeight: 1.4, maxWidth: 760 })}>{clip(resto.join(". "), 220)}</p>}
        </div>
      )}
      {pos && <div><Label x={x} style={{ marginBottom: 10 }}>Posicionamento</Label><p style={x.T({ fontSize: fit(pos, tall ? 36 : 44, tall ? 22 : 26, 90, 320), lineHeight: 1.12 })}>{clip(pos, 340)}</p></div>}
      {cols.length > 0 && (
        <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: tall ? "1fr" : `repeat(${cols.length}, 1fr)`, gap: tall ? 14 : 36 }}>
          {cols.map(([l, v]) => <div key={l} style={{ borderTop: `1px solid ${x.ink}40`, paddingTop: 12 }}><Label x={x} style={{ marginBottom: 8 }}>{l}</Label><p style={x.B({ fontSize: fit(v, 21, 15, 100, 300), lineHeight: 1.45 })}>{clip(v, tall ? 200 : 300)}</p></div>)}
        </div>
      )}
    </div>
  );
}

/** Narrativa · jornada do herói, com o cliente como herói e a marca como guia */
export function JourneySlide({ x, b }: { x: X; b: any }) {
  const tall = x.H > x.W;
  const j = jornadaDe(b).slice(0, 8);
  const guia = (p: string) => p === "Guia" || p === "Plano";
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", borderBottom: `2px solid ${x.ink}`, paddingBottom: 14 }}>
        <h2 style={x.T({ fontSize: tall ? 48 : 64, textTransform: "uppercase", lineHeight: .95 })}>Jornada do herói</h2>
        {!tall && <p style={x.B({ fontSize: 13, opacity: .6, textAlign: "right", maxWidth: 340 })}>O cliente é o herói. A {x.name} é o guia que já passou por isso e entrega o plano.</p>}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: tall ? "1fr 1fr" : "repeat(4, 1fr)", gridAutoRows: "1fr", gap: 10 }}>
        {j.map((s, i) => (
          <div key={s.p} style={{ background: guia(s.p) ? x.ink : `${x.ink}0d`, color: guia(s.p) ? x.paper : x.ink, borderRadius: 10, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 6, minHeight: 0, overflow: "hidden" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <p style={x.B({ fontSize: 11, letterSpacing: ".14em", lineHeight: 1.2, whiteSpace: "nowrap", textTransform: "uppercase", fontWeight: 700, color: guia(s.p) ? x.paper : x.acc })}>{s.p}</p>
              <span style={x.T({ fontSize: 16, opacity: .5 })}>{String(i + 1).padStart(2, "0")}</span>
            </div>
            <p style={x.B({ fontSize: fit(s.t, 21, 15, 60, 220), lineHeight: 1.35, color: "inherit", marginTop: 4 })}>{clip(s.t, tall ? 150 : 210)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Narrativa · personagem e regras do universo */
export function CharacterSlide({ x, b }: { x: X; b: any }) {
  const tall = x.H > x.W;
  const pers = txt(b.personagem);
  const val = arr(b.universo_valoriza).slice(0, 6), rej = arr(b.universo_rejeita).slice(0, 6);
  const est = txt(b.universo_estranho);
  const lista = (l: string, xs: string[], riscado = false) => (
    <div style={{ borderTop: `2px solid ${x.ink}`, paddingTop: 12 }}>
      <Label x={x} style={{ marginBottom: 14 }}>{l}</Label>
      {xs.map((t) => <p key={t} style={x.T({ fontSize: tall ? 26 : 32, lineHeight: 1.15, padding: "12px 0", borderBottom: `1px solid ${x.ink}1f`, textDecoration: riscado ? "line-through" : "none", opacity: riscado ? .7 : 1 })}>{clip(t, 42)}</p>)}
    </div>
  );
  return (
    <div style={{ height: "100%", display: "grid", gridTemplateColumns: tall ? "1fr" : "1.1fr 1fr 1fr", gap: tall ? 18 : 40 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, minHeight: 0 }}>
        <h2 style={x.T({ fontSize: tall ? 52 : 72, textTransform: "uppercase", lineHeight: .92 })}>O perso&shy;nagem</h2>
        {pers && <p style={x.B({ fontSize: fit(pers, 24, 18, 140, 420), lineHeight: 1.5 })}>{clip(pers, 420)}</p>}
        {est && <div style={{ marginTop: "auto", background: `${x.ink}0d`, borderRadius: 10, padding: "12px 14px" }}><Label x={x} style={{ marginBottom: 6, fontSize: 10 }}>Estranho e natural</Label><p style={x.B({ fontSize: fit(est, 18, 14, 120, 360), lineHeight: 1.45 })}>{clip(est, 320)}</p></div>}
      </div>
      {val.length > 0 && lista("No universo se valoriza", val)}
      {rej.length > 0 && lista("E se rejeita", rej, true)}
    </div>
  );
}

/** passos do flywheel: "A → B → C → A" */
export function passosFlywheel(f: any): string[] {
  const p = String(f || "").replace(/\.$/, "").split(/\s*(?:→|->)\s*/).map((s) => s.trim()).filter(Boolean);
  if (p.length > 2 && norm(p[p.length - 1]) === norm(p[0])) p.pop();
  return p.slice(0, 8);
}

/** Narrativa · flywheel em roda */
export function FlywheelSlide({ x, b }: { x: X; b: any }) {
  const tall = x.H > x.W;
  const ps = passosFlywheel(b.flywheel);
  const R = 42, n = ps.length;
  return (
    <div style={{ height: "100%", display: "grid", gridTemplateColumns: tall ? "1fr" : "0.8fr 1.4fr", gap: tall ? 18 : 48, alignItems: "center" }}>
      <div>
        <h2 style={x.T({ fontSize: tall ? 56 : 84, textTransform: "uppercase", lineHeight: .92 })}>Fly&shy;wheel</h2>
        <p style={x.B({ fontSize: 17, lineHeight: 1.5, marginTop: 18, maxWidth: 420, opacity: .8 })}>O ciclo que faz a {x.name} crescer com menos esforço a cada volta. Cada passo empurra o seguinte.</p>
      </div>
      <div style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", maxHeight: tall ? x.H * .5 : x.H * .62, margin: "0 auto" }}>
        <div style={{ position: "absolute", inset: "8%", borderRadius: "50%", border: `2px dashed ${x.ink}40` }} />
        {ps.map((p, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          return (
            <div key={i} style={{ position: "absolute", left: `${50 + R * Math.cos(a)}%`, top: `${50 + R * Math.sin(a)}%`, transform: "translate(-50%,-50%)", width: "30%", textAlign: "center" }}>
              <span style={x.T({ display: "inline-grid", placeItems: "center", width: 34, height: 34, borderRadius: 99, background: i === 0 ? x.acc : x.ink, color: x.paper, fontSize: 16 })}>{i + 1}</span>
              <p style={x.B({ fontSize: fit(p, 15, 12, 30, 90), lineHeight: 1.3, marginTop: 6, background: x.paper, padding: "2px 4px" })}>{clip(p, 80)}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Narrativa · arquitetura de marcas */
export function ArchitectureSlide({ x, b }: { x: X; b: any }) {
  const tall = x.H > x.W;
  const t = txt(b.arquitetura);
  const frases = t.split(/(?<=\.)\s+/).filter(Boolean);
  return (
    <div style={{ height: "100%", display: "grid", gridTemplateColumns: tall ? "1fr" : "0.8fr 1.4fr", gap: tall ? 18 : 56, alignItems: "center" }}>
      <h2 style={x.T({ fontSize: tall ? 52 : 80, textTransform: "uppercase", lineHeight: .92 })}>Arquite&shy;tura de marcas</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {frases.slice(0, 6).map((f, i) => <p key={i} style={x.B({ fontSize: fit(t, 21, 15, 160, 600), lineHeight: 1.45, borderTop: `1px solid ${x.ink}30`, paddingTop: 10, fontWeight: i === 0 ? 700 : 400 })}>{clip(f, 220)}</p>)}
      </div>
    </div>
  );
}
