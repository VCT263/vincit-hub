"use client";
import type { StepProps } from "./types";

/* Aviso de coerência entre etapas (issue #216): quando o território muda depois que símbolo,
   logotipo ou grafismo já foram feitos, cada etapa avisa até a pessoa refazer ou confirmar.
   O registro fica em data.troca_territorio = { de, para, nome, at, ok: [etapas confirmadas] }. */
export function AvisoTerritorio({ d, set, etapa, go }: Pick<StepProps, "d" | "set" | "go"> & { etapa: string }) {
  const tr = d.troca_territorio;
  if (!tr || tr.para !== d.territory_id || (tr.ok || []).includes(etapa)) return null;
  return (
    <div className="card p-4 border-danger/40 bg-danger/[.06] flex flex-wrap items-center gap-3">
      <p className="text-sm flex-1 min-w-60"><b>O território mudou para {tr.nome || "outro"}</b> depois que esta etapa foi feita. A paleta já veio junto; o que está aqui ainda pode ser do conceito antigo. Refaça ou confirme que continua valendo.</p>
      <button onClick={() => go("conceito")} className="btn btn-ghost btn-sm">Ver território</button>
      <button onClick={() => set({ troca_territorio: { ...tr, ok: [...(tr.ok || []), etapa] } })} className="btn btn-mint btn-sm">Continua valendo</button>
    </div>
  );
}
