"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { principais, type Termo } from "@/lib/seo";

const norm = (s: any) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* Termo de busca do card: vem da ficha de Busca e SEO do perfil e confere gancho e 1ª linha da legenda. */
export default function TermoBusca({ f, set }: { f: any; set: (k: string, v: any) => void }) {
  const [termos, setTermos] = useState<Termo[] | null>(null);
  useEffect(() => {
    if (!f.account_id) { setTermos(null); return; }
    createClient().from("seo_fichas").select("termos").eq("account_id", f.account_id).maybeSingle()
      .then(({ data }) => setTermos(principais({ termos: (data?.termos as Termo[]) || [] })));
  }, [f.account_id]);
  if (!f.account_id) return null;
  const t = (f.termo_busca || "").trim();
  const linha1 = String(f.caption || "").split("\n")[0];
  const checks = t ? [
    { ok: norm(f.hook).includes(norm(t)), l: "no gancho" },
    { ok: norm(linha1).includes(norm(t)), l: "na 1ª linha da legenda" },
  ] : [];
  return (
    <div className="mt-3">
      <label className="label">Termo de busca <span className="normal-case tracking-normal text-fog">· como as pessoas digitam</span></label>
      <input className="input" list="cd-termos" value={f.termo_busca || ""} onChange={(e) => set("termo_busca", e.target.value || null)} placeholder={termos?.length ? `ex.: ${termos[0].termo}` : "Sem ficha de busca neste perfil"} />
      <datalist id="cd-termos">{(termos || []).map((x) => <option key={x.termo} value={x.termo} />)}</datalist>
      {t ? (
        <p className="text-xs mt-1.5 flex flex-wrap gap-x-3">
          {checks.map((c) => <span key={c.l} className={c.ok ? "text-mint" : "text-fog"}>{c.ok ? "✓" : "○"} {c.l}</span>)}
        </p>
      ) : termos && !termos.length ? (
        <p className="text-xs text-fog mt-1.5"><Link className="text-mint" href={`/design/seo?perfil=${f.account_id}`}>Montar a ficha de busca</Link> para sugerir termos aqui.</p>
      ) : null}
    </div>
  );
}
