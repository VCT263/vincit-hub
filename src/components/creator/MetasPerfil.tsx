"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { REGRAS_MODELO, compararMetas, lerAprendizado, metasDoPerfil, modeloDoPerfil } from "@/lib/regrasMarketing";

/**
 * Metas do perfil (29/11): as 2 metas do briefing (ou as padrão do modelo de negócio) contra os números reais
 * do período. É o que a análise, o fechamento e o plano comparam primeiro.
 */
export default function MetasPerfil({ acc, posts, conta, dias }: { acc: any; posts: any[]; conta?: Record<string, any> | null; dias: number }) {
  const [modeloCli, setModeloCli] = useState<string | null>(null);
  useEffect(() => {
    if (!acc?.client_id) { setModeloCli(null); return; }
    createClient().from("ag_clients").select("modelo").eq("id", acc.client_id).maybeSingle().then(({ data }) => setModeloCli(data?.modelo || null));
  }, [acc?.client_id]);

  const modelo = modeloDoPerfil(acc?.briefing, modeloCli);
  const desde = Date.now() - dias * 864e5;
  const doPeriodo = useMemo(() => posts.filter((p) => p.posted_at && new Date(p.posted_at).getTime() >= desde), [posts, desde]);
  const metas = compararMetas(metasDoPerfil(acc?.briefing, modelo), doPeriodo, conta);
  const hoje = new Date().toISOString().slice(0, 10);
  const hip = (Array.isArray(acc?.briefing?.aprendizados) ? acc.briefing.aprendizados : []).map(lerAprendizado).filter((a: any) => a.status === "hipotese");
  const vencidas = hip.filter((a: any) => a.reconferir && a.reconferir <= hoje).length;
  const link = `/creator/perfis?tab=briefing&perfil=${acc.id}`;

  return (
    <section className="mb-8">
      <div className="flex items-end justify-between gap-3 mb-3 flex-wrap">
        <div className="min-w-0">
          <p className="font-mono text-[0.6875rem] text-mint tracking-widest uppercase">Metas do perfil</p>
          <h2 className="font-display text-xl font-bold">O que este perfil precisa bater</h2>
          <p className="text-xs text-fog mt-0.5">{modelo ? REGRAS_MODELO[modelo].nome : "Sem modelo de negócio"} · média dos posts dos últimos {dias} dias</p>
        </div>
        <Link href={link} className="text-xs text-mint underline shrink-0">Ajustar metas e regras</Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {metas.map((m, i) => (
          <div key={i} className="card p-4 min-w-0">
            <p className="text-xs text-fog truncate">{m.meta}</p>
            <div className="flex items-baseline gap-2 mt-1 flex-wrap">
              <p className="font-display text-3xl font-bold">{m.atual}</p>
              {m.alvo_num != null && <span className={`text-xs font-semibold ${m.bateu ? "text-mint" : m.bateu === false ? "text-danger" : "text-fog"}`}>alvo {m.alvo}{m.bateu ? " · bateu" : m.bateu === false ? " · abaixo" : ""}</span>}
            </div>
            <p className="text-[0.6875rem] text-fog mt-1">{m.alvo_num == null ? <>Sem alvo. <Link href={link} className="underline">Definir no briefing</Link></> : m.origem === "briefing" ? "Alvo do briefing" : "Meta padrão do modelo"}</p>
          </div>
        ))}
      </div>
      {hip.length > 0 && (
        <p className="text-xs text-fog mt-2.5">{hip.length} {hip.length === 1 ? "aprendizado em hipótese" : "aprendizados em hipótese"}{vencidas ? <span className="text-[#e3c27a]">, {vencidas} para reconferir</span> : ""}. No fechamento do mês, o Claude sobe para firme ou derruba com os números.</p>
      )}
    </section>
  );
}
