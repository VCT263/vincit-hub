"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { I } from "@/components/icons";
import { checklistDaMarca, grafiaPares, paresUnicos, razaoBR, regrasDe, type Regras } from "@/lib/regrasMarca";
import { REGRAS_MODELO, lerAprendizado, metasDoPerfil, modeloDoPerfil } from "@/lib/regrasMarketing";
import type { StepProps } from "./types";

/* Etapa "Regras de uso": o kit de trabalho da marca num lugar só. A parte do perfil (modelo, metas,
   regras duras, grafia, ângulos, aprendizados) mora no briefing e aparece aqui só para leitura; a parte
   da marca (montagem da peça e itens do checklist) se edita aqui, em data.regras. O checklist sai das duas. */

function Lista({ items, onChange, add, ph }: { items: string[]; onChange: (v: string[]) => void; add: string; ph?: string }) {
  return (
    <div className="space-y-2">
      {items.map((t, i) => (
        <div key={i} className="flex gap-2 items-center">
          <span className="font-mono text-[0.625rem] text-fog w-5 shrink-0">{String(i + 1).padStart(2, "0")}</span>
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
    <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">{n} · {t}</p>
    <p className="text-xs text-fog mt-1 mb-4 max-w-2xl">{d}</p>
    {children}
  </section>
);

export default function RulesStep({ d, set, go }: StepProps) {
  const r = regrasDe(d);
  const up = (patch: Partial<Regras>) => set({ regras: { ...r, ...patch, atualizado: new Date().toISOString().slice(0, 10) } });
  const [perfil, setPerfil] = useState<any>(null);
  const [modeloCli, setModeloCli] = useState<string | null>(null);
  useEffect(() => {
    if (!d.perfil_id) { setPerfil(null); return; }
    const sb = createClient();
    sb.from("ig_accounts").select("id,username,briefing,client_id").eq("id", d.perfil_id).maybeSingle().then(async ({ data }) => {
      setPerfil(data || null);
      if (data?.client_id) { const { data: c } = await sb.from("ag_clients").select("modelo").eq("id", data.client_id).maybeSingle(); setModeloCli((c as any)?.modelo || null); }
    });
  }, [d.perfil_id]);
  const b = perfil?.briefing || {};
  const modelo = perfil ? modeloDoPerfil(b, modeloCli) : null;
  const metas = perfil ? metasDoPerfil(b, modelo) : [];
  const duras = [...(modelo ? REGRAS_MODELO[modelo].regras_duras : []), ...(Array.isArray(b.regras_duras) ? b.regras_duras : [])];
  const graf = grafiaPares(b.grafia);
  const angulos: string[] = Array.isArray(b.angulos) ? b.angulos : [];
  const aprend = (Array.isArray(b.aprendizados) ? b.aprendizados : []).map(lerAprendizado);
  const pares = paresUnicos(d.palette);
  const check = checklistDaMarca(d, perfil ? b : undefined);
  const [copiou, setCopiou] = useState(false);
  const nome = d.brief?.nome || "a marca";
  const editar = perfil ? `/creator/perfis?tab=briefing&perfil=${perfil.id}` : "";

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-5 items-start">
      <div className="space-y-5">
        <Sec n="01" t="Do perfil" d={perfil ? `Vem do briefing de @${perfil.username} (Metas & regras e Aprendizados). Toda IA do HUB e o Claude seguem; edite lá para não ter duas cópias.` : "Ligue esta marca a um perfil na Apresentação (Direcionamento para IA) para trazer as metas, as regras duras, a grafia e os aprendizados do briefing."}>
          {perfil ? (
            <div className="space-y-4 text-sm">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="label">Modelo e metas</p>
                  <p className="text-fog text-xs mb-2">{modelo ? REGRAS_MODELO[modelo].nome : "Sem modelo de negócio"}</p>
                  {metas.map((m) => <p key={m.k} className="flex justify-between gap-2 border-b border-line/60 py-1"><span>{m.l}</span><span className={m.alvoTexto ? "text-mint" : "text-fog"}>{m.alvoTexto || "sem alvo"}</span></p>)}
                </div>
                <div>
                  <p className="label">Grafia certa → errada</p>
                  {graf.length ? graf.map((g, i) => <p key={i} className="border-b border-line/60 py-1"><b>{g.certo}</b>{g.errados.length > 0 && <span className="text-fog line-through ml-2">{g.errados.join(", ")}</span>}</p>) : <p className="text-fog text-xs">Nenhuma ainda.</p>}
                </div>
              </div>
              <div>
                <p className="label">Regras duras</p>
                {duras.length ? <ul className="space-y-1">{duras.map((x, i) => <li key={i} className="flex gap-2"><span className="text-danger">✕</span>{x}</li>)}</ul> : <p className="text-fog text-xs">Nenhuma ainda.</p>}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="label">O que os números ensinaram</p>
                  {aprend.length ? aprend.slice(0, 8).map((a: any, i: number) => <p key={i} className="py-1 border-b border-line/60"><span className={`chip !text-[0.625rem] !px-2 !py-0.5 mr-2 ${a.status === "firme" ? "chip-mint" : "!text-amber-300"}`}>{a.status === "firme" ? "firme" : "hipótese"}</span>{a.regra}{a.prova && <span className="block text-[0.6875rem] text-fog mt-0.5">prova: {a.prova}</span>}</p>) : <p className="text-fog text-xs">Nenhum ainda.</p>}
                </div>
                <div>
                  <p className="label">Ângulos que o público já respondeu</p>
                  {angulos.length ? angulos.map((a, i) => <p key={i} className="py-1 border-b border-line/60">{a}</p>) : <p className="text-fog text-xs">Nenhum ainda.</p>}
                </div>
              </div>
              <Link href={editar} className="btn btn-ghost btn-sm"><I.pen className="w-3.5 h-3.5" />Editar no briefing do perfil</Link>
            </div>
          ) : null}
        </Sec>

        <Sec n="02" t="Montagem da peça" d="A ordem fixa de um post ou carrossel desta marca, de cima para baixo. As peças do Design e o Claude seguem.">
          <Lista items={r.montagem || []} onChange={(v) => up({ montagem: v })} add="Passo" ph="Ex.: Nome da peça em Playfair no topo" />
        </Sec>

        <Sec n="03" t="Itens extras do checklist" d="O checklist antes de publicar já sai do manual e do perfil (cor, letras, contraste, grafia, regras duras). Acrescente aqui o que for só desta marca.">
          <Lista items={r.checklist || []} onChange={(v) => up({ checklist: v })} add="Item" ph="Ex.: Nome da peça na primeira linha da legenda" />
        </Sec>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-24">
        <section className="card p-5 rise">
          <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">Checklist antes de publicar</p>
          <p className="text-xs text-fog mt-1 mb-3">Sai sozinho do manual e do perfil. Vai junto de todo pedido de IA de {nome} e aparece ao agendar o post.</p>
          <ul className="space-y-2">{check.map((c, i) => <li key={i} className="text-sm flex gap-2"><span className="text-mint shrink-0">☐</span><span>{c}</span></li>)}</ul>
          <button type="button" onClick={() => { navigator.clipboard?.writeText(check.map((c) => `☐ ${c}`).join("\n")).then(() => { setCopiou(true); setTimeout(() => setCopiou(false), 1500); }, () => {}); }} className="btn btn-ghost btn-sm mt-4"><I.copy className="w-3.5 h-3.5" />{copiou ? "Copiado" : "Copiar checklist"}</button>
        </section>

        {pares.length > 0 && (() => {
          const ruins = pares.filter((p) => p.uso === "Nunca");
          return (
            <section className="card p-5 rise">
              <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">Contraste</p>
              {ruins.length ? (
                <>
                  <p className="text-xs text-fog mt-1 mb-3">Combinações da paleta que não dão leitura. Evite ou ajuste em <button type="button" onClick={() => go("cores")} className="text-mint">Cores</button>.</p>
                  <div className="space-y-1.5">
                    {ruins.slice(0, 8).map((p, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        <span className="w-14 h-7 rounded-md grid place-items-center font-semibold shrink-0 border border-line" style={{ background: p.bg.hex, color: p.fg.hex }}>Aa</span>
                        <span className="flex-1 min-w-0 truncate">{p.fg.nome} com {p.bg.nome}</span>
                        <span className="font-mono text-fog">{razaoBR(p.razao)}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : <p className="text-xs text-fog mt-1">Todas as combinações da paleta dão leitura. O detalhe fica em <button type="button" onClick={() => go("cores")} className="text-mint">Cores</button>.</p>}
            </section>
          );
        })()}

        <section className="card p-5 rise text-sm space-y-2">
          <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">Onde mais mora</p>
          <p className="text-fog text-xs">Fotografia (luz, faça e evite) fica na página de fotografia do manual; o técnico de vídeo (cortes, legenda, LUFS, som) fica no Kit de estilo, que já recebe a grafia do perfil.</p>
          <Link href={d.kit_id ? `/audiovisual/kit?kit=${d.kit_id}` : "/audiovisual/kit"} className="chip inline-flex">Kit de estilo</Link>
        </section>
      </aside>
    </div>
  );
}
