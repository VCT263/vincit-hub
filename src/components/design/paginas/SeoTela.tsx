"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { checarTela, slugSeo, type SeoTela as Seo, type Termo } from "@/lib/seo";

/* SEO da tela aberta no estúdio: título, descrição e endereço, prévia do Google e a checagem. */
export default function SeoTela({ seo, html, nome, termos, perfilId, site, onSalvar }: {
  seo?: Seo; html: string; nome: string; termos: Termo[]; perfilId?: string | null; site?: string; onSalvar: (s: Seo) => Promise<void>;
}) {
  const [s, setS] = useState<Seo>(seo || {});
  const [sujo, setSujo] = useState(false);
  useEffect(() => { setS(seo || {}); setSujo(false); }, [seo, nome]);
  const muda = (p: Partial<Seo>) => { setS({ ...s, ...p }); setSujo(true); };
  const itens = checarTela(s, html, termos);
  const dominio = (site || "seusite.com.br").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const conta = (n: number, min: number, max: number) => <span className={n >= min && n <= max ? "text-mint" : "text-fog"}>{n}/{max}</span>;

  return (
    <div>
      <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase mb-2 flex justify-between">SEO da tela<span>{itens.filter((i) => i.ok).length}/{itens.length}</span></p>
      <div className="rounded-xl bg-white text-[#202124] p-3 mb-3 text-left" aria-label="Prévia no Google">
        <p className="text-[0.75rem] text-[#4d5156] truncate">{dominio}{s.endereco ? ` › ${s.endereco}` : ""}</p>
        <p className="text-[1rem] leading-snug text-[#1a0dab] line-clamp-2">{s.titulo || nome}</p>
        <p className="text-[0.7812rem] leading-snug text-[#4d5156] line-clamp-3 mt-0.5">{s.descricao || "Sem descrição: o Google escolhe um trecho da página."}</p>
      </div>
      <label className="block mb-2"><span className="label flex justify-between">Título para o Google {conta((s.titulo || "").length, 25, 60)}</span>
        <input className="input" value={s.titulo || ""} onChange={(e) => muda({ titulo: e.target.value })} placeholder="Termo principal · Marca" /></label>
      <label className="block mb-2"><span className="label flex justify-between">Descrição {conta((s.descricao || "").length, 70, 160)}</span>
        <textarea className="input !min-h-[4.375rem]" value={s.descricao || ""} onChange={(e) => muda({ descricao: e.target.value })} placeholder="O que a pessoa encontra aqui e uma chamada" /></label>
      <label className="block mb-2"><span className="label">Endereço</span>
        <input className="input" value={s.endereco || ""} onChange={(e) => muda({ endereco: slugSeo(e.target.value) })} placeholder="vestido-de-festa" /></label>
      <label className="flex items-center gap-2 text-[0.8125rem] mb-3"><input type="checkbox" className="accent-[var(--color-mint)]" checked={s.indexar !== false} onChange={(e) => muda({ indexar: e.target.checked })} />Aparecer no Google</label>
      <button onClick={async () => { await onSalvar(s); setSujo(false); }} disabled={!sujo} className="btn btn-mint btn-sm w-full mb-3">{sujo ? "Salvar SEO" : "SEO salvo"}</button>
      <ul className="flex flex-col gap-1.5">
        {itens.map((it) => (
          <li key={it.id} className="text-[0.7812rem] flex gap-2 items-start">
            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${it.ok ? "bg-mint" : "bg-[#f2c46d]"}`} />
            <span className={it.ok ? "" : "text-fog"}>{it.texto}{!it.ok && it.dica && <span className="block text-[0.6875rem] text-fog/80">{it.dica}</span>}</span>
          </li>
        ))}
      </ul>
      {!termos.length && <p className="text-[0.6875rem] text-fog mt-2">Sem termos de busca no perfil. <Link className="text-mint" href={`/design/seo${perfilId ? `?perfil=${perfilId}` : ""}`}>Montar a ficha de busca</Link></p>}
    </div>
  );
}
