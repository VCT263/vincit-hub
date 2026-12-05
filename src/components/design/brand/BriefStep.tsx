"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AXES, BRIEF, BRIEF_IA, briefText } from "@/lib/design";
import { strategyText } from "@/lib/brand-strategy";
import { answersText } from "@/lib/briefing-cliente";
import { useAI } from "@/lib/useAI";
import { Chips } from "../ui";
import type { StepProps } from "./types";

export default function BriefStep({ d, set }: StepProps) {
  const b = d.brief || {};
  const ax = b.eixos || {};
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { createClient().from("ag_clients").select("id,name").order("name").then(({ data }) => setClients((data as any) || [])); }, []);
  const ia: string[] = b._ia || [];
  // mexeu no campo: deixa de ser proposta do Claude
  const up = (k: string, v: any) => set({ brief: { ...b, [k]: v, ...(ia.includes(k) ? { _ia: ia.filter((x) => x !== k) } : {}) } });
  const { run, busy } = useAI();
  const [msg, setMsg] = useState("");
  const vazio = (v: any) => v == null || v === "" || (Array.isArray(v) && !v.length);
  async function gerar(tudo: boolean) {
    setMsg("Pedido enviado ao Claude: ele lê o briefing do cliente, pesquisa o nicho e os concorrentes e preenche a plataforma. Deixe esta tela aberta até ele responder.");
    let respostas = "";
    if (d.cliente?.briefing_id) {
      const { data } = await createClient().from("design_briefings").select("answers").eq("id", d.cliente.briefing_id).maybeSingle();
      if (data?.answers) respostas = answersText(data.answers);
    }
    const r: any = await run("brand_platform", { nome: b.nome || "", respostas, brief: briefText(b), estrategia: strategyText(d) });
    if (!r || !Object.keys(r).length) { setMsg("O Claude não devolveu a plataforma. Tente de novo."); return; }
    const novo: any = { ...b }; const marcados = new Set(ia);
    for (const f of BRIEF_IA()) {
      if (vazio(r[f.k])) continue;
      if (tudo || vazio(b[f.k])) { novo[f.k] = r[f.k]; marcados.add(f.k); }
    }
    set({ brief: { ...novo, _ia: [...marcados] }, ...(tudo ? { _brief_antes: b } : {}) });
    setMsg(`Pronto: ${marcados.size} campos com proposta do Claude, marcados com "revisar". Ao editar um campo, a marca some.`);
  }
  const filled = BRIEF.flatMap((s) => s.fields).filter((f) => { const v = b[f.k]; return Array.isArray(v) ? v.length : !!v; }).length;
  const total = BRIEF.flatMap((s) => s.fields).length;

  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-5 items-start">
      <div className="space-y-5">
        <section className="card p-5 rise space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-sm mr-auto">Plataforma gerada pelo Claude</p>
            <button onClick={() => gerar(false)} disabled={busy} className="btn btn-mint btn-sm">{busy ? "Gerando…" : ia.length ? "Completar o que falta" : "Gerar a plataforma"}</button>
            {(ia.length > 0 || filled > 4) && <button onClick={() => gerar(true)} disabled={busy} className="btn btn-ghost btn-sm">Refazer tudo</button>}
            {d._brief_antes && <button onClick={() => set({ brief: d._brief_antes, _brief_antes: null })} disabled={busy} className="btn btn-ghost btn-sm">Voltar ao anterior</button>}
          </div>
          <p className="text-xs text-fog">{d.cliente?.briefing_id ? "Usa as respostas do cliente no briefing" : "Usa o que já está preenchido aqui"}, pesquisa o nicho e os concorrentes na internet e escreve o resumo e a narrativa da marca e preenche missão, pilares, persona, manifesto, voz e regras. Nome, cores e onde a marca aparece ficam como o cliente marcou. Sua parte é revisar e refinar.</p>
          {msg && <p className="text-xs text-mint">{msg}</p>}
        </section>
        {BRIEF.map((sec, si) => (
          <section key={sec.k} className="card p-5 rise" style={{ animationDelay: `${si * .04}s` }}>
            <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog mb-4">0{si + 1} · {sec.l}</p>
            <div className="grid md:grid-cols-2 gap-4">
              {sec.fields.map((f) => (
                <div key={f.k} className={f.type === "textarea" || f.type === "multi" || f.type === "chips" ? "md:col-span-2" : ""}>
                  <label className="label">{f.l}{ia.includes(f.k) && <span className="ml-2 text-[0.625rem] uppercase tracking-wider text-mint">Claude · revisar</span>}</label>
                  {f.type === "textarea" ? <textarea value={b[f.k] || ""} onChange={(e) => up(f.k, e.target.value)} placeholder={f.ph} rows={["narrativa", "manifesto", "pesquisa"].includes(f.k) ? 8 : ["resumo"].includes(f.k) ? 4 : 2} className="input resize-y" />
                    : f.type === "chips" ? <Chips value={b[f.k] || []} onChange={(v) => up(f.k, v)} ph={f.ph} />
                    : f.type === "multi" ? (
                      <div className="flex flex-wrap gap-2">
                        {f.options!.map((o) => { const on = (b[f.k] || []).includes(o); return (
                          <button key={o} type="button" onClick={() => up(f.k, on ? b[f.k].filter((x: string) => x !== o) : [...(b[f.k] || []), o])} className={`chip !text-xs !px-3 !py-1.5 ${on ? "chip-mint" : "hover:text-paper"}`}>{o}</button>
                        ); })}
                      </div>
                    ) : <input value={b[f.k] || ""} onChange={(e) => up(f.k, e.target.value)} placeholder={f.ph} className="input" />}
                </div>
              ))}
              {sec.k === "essencia" && clients.length > 0 && (
                <div>
                  <label className="label">Cliente (opcional)</label>
                  <select value={d.client_id || ""} onChange={(e) => set({ client_id: e.target.value || null })} className="input">
                    <option value="">Sem cliente</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      <aside className="card p-5 lg:sticky lg:top-24 rise">
        <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">Personalidade</p>
        <p className="text-xs text-fog mt-1 mb-4">Arraste para onde a marca está. Isso guia o Claude e as sugestões de cor e fonte.</p>
        <div className="space-y-4">
          {AXES.map(([k, a, z]) => (
            <div key={k}>
              <div className="flex justify-between text-xs mb-1"><span className={(ax[k] ?? 50) < 40 ? "text-paper font-semibold" : "text-fog"}>{a}</span><span className={(ax[k] ?? 50) > 60 ? "text-paper font-semibold" : "text-fog"}>{z}</span></div>
              <input type="range" min={0} max={100} value={ax[k] ?? 50} onChange={(e) => up("eixos", { ...ax, [k]: +e.target.value })} className="w-full accent-[var(--color-mint)]" aria-label={`${a} ou ${z}`} />
            </div>
          ))}
        </div>
        <div className="mt-5 pt-4 border-t border-line">
          <div className="flex justify-between text-xs text-fog mb-1.5"><span>Briefing preenchido</span><span>{filled} de {total}</span></div>
          <div className="h-1.5 bg-line rounded-full overflow-hidden"><div className="h-full bg-mint transition-all" style={{ width: `${(filled / total) * 100}%` }} /></div>
          <p className="text-[0.6875rem] text-fog mt-2">Nome, o que faz, público e as palavras-chave já bastam para começar.</p>
        </div>
      </aside>
    </div>
  );
}
