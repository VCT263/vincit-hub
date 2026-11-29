"use client";
import type { CSSProperties, ReactNode } from "react";
import { checklistDaMarca, grafiaPares, paresUnicos, razaoBR } from "@/lib/regrasMarca";
import { REGRAS_MODELO, lerAprendizado, metasDoPerfil, modeloDoPerfil } from "@/lib/regrasMarketing";

/* Páginas do manual com as Regras de uso: grafia, regras duras e contraste numa página; metas, aprendizados
   e ângulos em outra; o checklist antes de publicar na última. A parte do perfil vem em d._perfil
   ({ briefing, modelo_cliente }), que a etapa Apresentação junta ao abrir. Sem dado, sem página. */

const perfil = (d: any) => { const b = d?._perfil?.briefing || null; const modelo = b ? modeloDoPerfil(b, d._perfil.modelo_cliente) : null; return { b, modelo }; };
const durasDo = (d: any) => { const { b, modelo } = perfil(d); return [...(modelo ? REGRAS_MODELO[modelo].regras_duras : []), ...(Array.isArray(b?.regras_duras) ? b.regras_duras : [])]; };

type X = { W: number; H: number; ink: string; paper: string; acc: string; name: string; T: (s?: CSSProperties) => CSSProperties; B: (s?: CSSProperties) => CSSProperties };
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, "")}…` : s);
const Label = ({ x, children, style }: { x: X; children: ReactNode; style?: CSSProperties }) => (
  <p style={x.B({ fontSize: 12, letterSpacing: ".26em", textTransform: "uppercase", fontWeight: 600, opacity: .6, ...style })}>{children}</p>
);
const Head = ({ x, t, d }: { x: X; t: string; d: string }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", borderBottom: `2px solid ${x.ink}`, paddingBottom: 14 }}>
    <h2 style={x.T({ fontSize: x.H > x.W ? 46 : 58, textTransform: "uppercase", lineHeight: .95 })}>{t}</h2>
    {x.H <= x.W && <p style={x.B({ fontSize: 13, opacity: .6, textAlign: "right", maxWidth: 340 })}>{d}</p>}
  </div>
);

export const temGrafia = (d: any) => grafiaPares(perfil(d).b?.grafia).length + durasDo(d).length > 0;
export const temNumeros = (d: any) => { const b = perfil(d).b; return !!b && ((b.meta_1 && b.meta_1_alvo) || (b.meta_2 && b.meta_2_alvo) || (b.aprendizados || []).length || (b.angulos || []).length); };

/** Regras de uso · grafia, números oficiais, regras duras e contraste */
export function GrafiaSlide({ x, d }: { x: X; d: any }) {
  const tall = x.H > x.W;
  const graf = grafiaPares(perfil(d).b?.grafia).slice(0, tall ? 7 : 9);
  const duras = durasDo(d).slice(0, 6);
  const nunca = paresUnicos(d.palette).filter((p) => p.uso === "Nunca").slice(-3);
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: tall ? 18 : 24 }}>
      <Head x={x} t="O que não pode sair errado" d={`A grafia e as regras que valem para toda peça da ${x.name}, em qualquer formato.`} />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: tall ? "1fr" : "1.3fr 1fr", gap: tall ? 18 : 40 }}>
        <div style={{ minWidth: 0 }}>
          {graf.length > 0 && <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderBottom: `1px solid ${x.ink}30`, paddingBottom: 6, marginBottom: 4 }}>
              <Label x={x}>Certo</Label><Label x={x}>Errado</Label>
            </div>
            {graf.map((g, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, padding: "8px 0", borderBottom: `1px solid ${x.ink}14` }}>
                <p style={x.T({ fontSize: 19, lineHeight: 1.15 })}>{clip(g.certo, 40)}</p>
                <p style={x.B({ fontSize: 14, opacity: .55, textDecoration: g.errados.length ? "line-through" : "none" })}>{clip(g.errados.join(", "), 50)}</p>
              </div>
            ))}
          </>}
        </div>
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ background: x.ink, color: x.paper, borderRadius: 12, padding: "16px 18px" }}>
            <Label x={x} style={{ color: x.paper, marginBottom: 10 }}>Regras duras</Label>
            {duras.map((t, i) => <p key={i} style={x.B({ fontSize: 13.5, lineHeight: 1.35, color: x.paper, display: "flex", gap: 8, marginTop: i ? 7 : 0 })}><span style={{ color: x.acc }}>✕</span>{clip(t, 90)}</p>)}
          </div>
          {nunca.length > 0 && (
            <div>
              <Label x={x} style={{ marginBottom: 8 }}>Nunca leva texto</Label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {nunca.map((p, i) => <span key={i} style={x.B({ background: p.bg.hex, color: p.fg.hex, borderRadius: 8, padding: "8px 12px", fontSize: 13, fontWeight: 600, border: `1px solid ${x.ink}20` })}>{p.fg.nome} / {p.bg.nome} · {razaoBR(p.razao)}</span>)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Regras de uso · metas e o que os números ensinaram */
export function NumerosSlide({ x, d }: { x: X; d: any }) {
  const tall = x.H > x.W;
  const { b, modelo } = perfil(d);
  const metas = b ? metasDoPerfil(b, modelo).filter((m) => m.alvoTexto).map((m) => ({ nome: m.l, alvo: m.alvoTexto, atual: "" })) : [];
  const mkt = (Array.isArray(b?.aprendizados) ? b.aprendizados : []).map(lerAprendizado).filter((a: any) => a.regra).slice(0, tall ? 5 : 6);
  const ang = (Array.isArray(b?.angulos) ? b.angulos : []).map((t: string) => { const [nome, porque] = String(t).split(/\s*\((.*)\)\s*$/); return { nome, porque }; }).slice(0, 3);
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: tall ? 18 : 24 }}>
      <Head x={x} t="O que os números ensinaram" d="Hipótese é teste; firme é regra. Cada uma é reconferida no fechamento do mês." />
      {metas.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${metas.length}, 1fr)`, gap: 12 }}>
          {metas.map((m, i) => (
            <div key={i} style={{ borderTop: `2px solid ${x.acc}`, paddingTop: 10 }}>
              <Label x={x} style={{ fontSize: 10 }}>Meta · {clip(m.nome, 40)}</Label>
              <p style={x.T({ fontSize: tall ? 34 : 44, lineHeight: 1, marginTop: 6 })}>{clip(m.alvo || "", 14)}</p>
              {m.atual && <p style={x.B({ fontSize: 12, opacity: .6, marginTop: 4 })}>hoje {clip(m.atual, 30)}</p>}
            </div>
          ))}
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: tall || !ang.length ? "1fr" : "1.6fr 1fr", gap: tall ? 16 : 36 }}>
        <div style={{ minWidth: 0 }}>
          {mkt.map((m: any, i: number) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "92px 1fr", gap: 12, alignItems: "baseline", padding: "8px 0", borderBottom: `1px solid ${x.ink}18` }}>
              <span style={x.B({ fontSize: 10, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: m.status === "firme" ? x.acc : x.ink, opacity: m.status === "firme" ? 1 : .55 })}>{m.status === "firme" ? "Firme" : "Hipótese"}</span>
              <div><p style={x.B({ fontSize: 15, lineHeight: 1.35, fontWeight: 600 })}>{clip(m.regra, 110)}</p>{m.prova && !tall && <p style={x.B({ fontSize: 12, opacity: .55, marginTop: 2 })}>{clip(m.prova, 110)}</p>}</div>
            </div>
          ))}
        </div>
        {ang.length > 0 && (
          <div style={{ minWidth: 0 }}>
            <Label x={x} style={{ marginBottom: 10 }}>Ângulos que o público já respondeu</Label>
            {ang.map((a: any, i: number) => <div key={i} style={{ padding: "8px 0", borderBottom: `1px solid ${x.ink}18` }}><p style={x.T({ fontSize: 20, lineHeight: 1.15, color: i === 0 ? x.acc : x.ink })}>{clip(a.nome, 50)}</p>{a.porque && <p style={x.B({ fontSize: 12, opacity: .6, marginTop: 3 })}>{clip(a.porque, 90)}</p>}</div>)}
          </div>
        )}
      </div>
    </div>
  );
}

/** Regras de uso · checklist antes de publicar */
export function ChecklistSlide({ x, d }: { x: X; d: any }) {
  const tall = x.H > x.W;
  const list = checklistDaMarca(d, perfil(d).b || undefined).slice(0, 12);
  const meio = Math.ceil(list.length / 2);
  const col = (items: string[], start: number) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
      {items.map((t, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "30px 1fr", gap: 10, alignItems: "start" }}>
          <span style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${x.acc}`, display: "grid", placeItems: "center", ...x.B({ fontSize: 10, fontWeight: 700, color: x.acc }) }}>{start + i + 1}</span>
          <p style={x.B({ fontSize: 15, lineHeight: 1.35 })}>{clip(t, 120)}</p>
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: tall ? 18 : 26 }}>
      <Head x={x} t="Antes de publicar" d="Toda peça passa por esta lista: post, carrossel, vídeo, motion e anúncio." />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: tall ? "1fr" : "1fr 1fr", gap: tall ? 10 : 40 }}>
        {tall ? col(list, 0) : <>{col(list.slice(0, meio), 0)}{col(list.slice(meio), meio)}</>}
      </div>
    </div>
  );
}
