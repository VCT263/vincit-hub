"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import PageHead from "@/components/PageHead";
import { I } from "@/components/icons";
import { CAROUSEL_TEMPLATES, STATIC_TEMPLATES, timeAgo, uid } from "@/lib/design";
import { MODA_CARROSSEIS, MODA_ESTATICOS, fotosDaMarca } from "@/lib/pecasModa";
import { confirmarExclusao } from "@/lib/lixeira";
import Lixeira from "@/components/lixeira/Lixeira";

export default function Pecas() {
  const router = useRouter();
  const [rows, setRows] = useState<any[] | null>(null);
  const [busy, setBusy] = useState("");
  const [trash, setTrash] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [marca, setMarca] = useState("");
  useEffect(() => {
    createClient().from("design_projects").select("id,title,data").eq("kind", "marca").is("archived_at", null).order("updated_at", { ascending: false })
      .then(({ data }) => {
        const bs = data || []; setBrands(bs);
        let salva = ""; try { salva = localStorage.getItem("pecas-marca") || ""; } catch {}
        setMarca(bs.some((b) => b.id === salva) ? salva : bs[0]?.id || "");
      });
  }, []);
  const escolher = (id: string) => { setMarca(id); try { localStorage.setItem("pecas-marca", id); } catch {} };
  useEffect(() => {
    createClient().from("design_projects").select("id,kind,title,preview,updated_at,data,archived_at").in("kind", ["carrossel", "peca"]).order("updated_at", { ascending: false })
      .then(({ data }) => { setRows((data || []).filter((r) => !r.archived_at)); setTrash((data || []).filter((r) => r.archived_at)); });
  }, []);

  async function start(kind: "carrossel" | "peca", key: string) {
    setBusy(key);
    const ct = [...MODA_CARROSSEIS, ...CAROUSEL_TEMPLATES].find((t) => t.k === key), st = [...MODA_ESTATICOS, ...STATIC_TEMPLATES].find((t) => t.k === key);
    const slides: any[] = kind === "carrossel" ? (ct?.slides || [{ layout: "capa", title: "Título da capa", bg: "primaria" }]) : [st?.slide || { layout: "capa", title: "Título", bg: "primaria" }];
    // modelos de moda já saem com as fotos que a marca tem no Design (dá para trocar depois)
    const pool = fotosDaMarca(brands.find((b) => b.id === marca)).map((f) => f.url); let k = 0;
    const cheias = slides.map((s) => ({ ...s, id: uid(), ...(s.imgs ? { imgs: s.imgs.map(() => (pool.length ? pool[k++ % pool.length] : "")) } : {}) }));
    const { data } = await createClient().from("design_projects").insert({
      kind, step: "edicao", brand_id: marca || null, title: kind === "carrossel" ? `Carrossel · ${ct?.l || "em branco"}` : `Peça · ${st?.l || "em branco"}`,
      data: { size: st?.size || "4x5", slides: cheias },
    }).select("id").single();
    if (data) router.push(`/design/pecas/${data.id}`); else setBusy("");
  }

  // excluir: senha + lixeira por 15 dias (o cron hub-lixeira apaga de vez depois)
  async function remove(r: any) {
    if (!(await confirmarExclusao(`a peça "${r.title}"`))) return;
    const at = new Date().toISOString();
    const { error } = await createClient().from("design_projects").update({ archived_at: at }).eq("id", r.id);
    if (error) return;
    setRows((x) => x && x.filter((y) => y.id !== r.id));
    setTrash((t) => [{ ...r, archived_at: at }, ...t]);
  }
  async function recuperar(id: string) {
    const { error } = await createClient().from("design_projects").update({ archived_at: null }).eq("id", id);
    if (error) return;
    const r = trash.find((x) => x.id === id);
    setTrash((t) => t.filter((x) => x.id !== id));
    if (r) setRows((x) => [{ ...r, archived_at: null }, ...(x || [])]);
  }

  return (
    <>
      <PageHead kicker="Design · 02 Peças" title="Carrosséis e peças" desc="Escolha um modelo, troque os textos e as fotos e exporte em PNG. As cores, fontes e logo vêm da marca que você escolher.">
        <button onClick={() => start("carrossel", "branco")} disabled={!!busy} className="btn btn-mint"><I.plus className="w-4 h-4" />Carrossel em branco</button>
      </PageHead>

      <div className="card p-3 mb-5 flex flex-wrap items-center gap-2">
        <label className="text-sm text-fog" htmlFor="marca-pecas">Marca das peças novas</label>
        <select id="marca-pecas" value={marca} onChange={(e) => escolher(e.target.value)} className="input !w-auto !py-1.5 text-sm">
          <option value="">Kit padrão VINCIT</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.data?.brief?.nome || b.title}</option>)}
        </select>
        <span className="text-xs text-fog">Cores, letras, logo e fotos da marca entram no modelo.</span>
      </div>

      <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase mb-1">Moda e varejo</p>
      <p className="text-xs text-fog mb-3">Coleção, peças novas e vendas. Troque as fotos, edite a cor e o enquadramento e escreva o texto. Preço e condição sempre os da loja.</p>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-3">
        {MODA_CARROSSEIS.map((t, i) => (
          <button key={t.k} onClick={() => start("carrossel", t.k)} disabled={!!busy} className="card p-4 text-left hover:border-mint transition-colors rise" style={{ animationDelay: `${i * .03}s` }}>
            <div className="flex gap-1 h-16 mb-3">{t.slides.slice(0, 4).map((s, j) => <Mini key={j} l={s.layout} />)}</div>
            <p className="font-semibold text-sm">{busy === t.k ? "Criando…" : t.l}</p>
            <p className="text-xs text-fog mt-1">{t.d} · {t.slides.length} páginas</p>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-8">
        {MODA_ESTATICOS.map((t) => (
          <button key={t.k} onClick={() => start("peca", t.k)} disabled={!!busy} className="card p-4 text-left hover:border-mint transition-colors flex gap-3 items-start">
            <div className={`${t.size === "9x16" ? "w-8" : "w-10"} h-12 shrink-0 flex`}><Mini l={t.slide.layout} /></div>
            <div><p className="font-mono text-[0.625rem] text-mint">{t.size.replace("x", ":")} · post</p>
            <p className="font-semibold text-sm mt-0.5">{busy === t.k ? "Criando…" : t.l}</p>
            <p className="text-xs text-fog mt-1">{t.d}</p></div>
          </button>
        ))}
      </div>

      <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase mb-3">Modelos de carrossel</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {CAROUSEL_TEMPLATES.map((t, i) => (
          <button key={t.k} onClick={() => start("carrossel", t.k)} disabled={!!busy} className="card p-4 text-left hover:border-mint transition-colors rise" style={{ animationDelay: `${i * .03}s` }}>
            <div className="flex gap-1 h-16 mb-3">{t.slides.slice(0, 4).map((s, j) => <span key={j} className="flex-1 rounded-md" style={{ background: s.bg === "primaria" ? "var(--color-mint)" : s.bg === "escuro" ? "#0c0c0d" : s.bg === "destaque" ? "#f5c84c" : s.bg === "imagem" ? "linear-gradient(160deg,#3d525a,#0c0c0d)" : "#f1f1f1", border: "1px solid var(--color-line)" }} />)}</div>
            <p className="font-semibold text-sm">{busy === t.k ? "Criando…" : t.l}</p>
            <p className="text-xs text-fog mt-1">{t.d} · {t.slides.length} páginas</p>
          </button>
        ))}
      </div>

      <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase mb-3">Peças estáticas</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        {STATIC_TEMPLATES.map((t) => (
          <button key={t.k} onClick={() => start("peca", t.k)} disabled={!!busy} className="card p-4 text-left hover:border-mint transition-colors">
            <p className="font-mono text-[0.625rem] text-mint">{t.size.replace("x", ":")}</p>
            <p className="font-semibold text-sm mt-1">{busy === t.k ? "Criando…" : t.l}</p>
            <p className="text-xs text-fog mt-1">{t.d}</p>
          </button>
        ))}
      </div>

      <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase mb-3">Suas peças{rows ? ` · ${rows.length}` : ""}</p>
      {rows === null ? <div className="card h-40 animate-pulse" /> : !rows.length ? (
        <p className="text-sm text-fog py-8 text-center card">Nenhuma peça ainda. Comece por um modelo acima.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {rows.map((r) => (
            <div key={r.id} className="card overflow-hidden group relative">
              <Link href={`/design/pecas/${r.id}`} className="block">
                <div className="aspect-[4/5] bg-panel2">{r.preview && <img loading="lazy" decoding="async" src={r.preview} alt="" className="w-full h-full object-cover" />}</div>
                <div className="p-3"><p className="font-semibold text-sm truncate">{r.title}</p><p className="text-[0.6875rem] text-fog">{r.kind === "carrossel" ? `${(r.data?.slides || []).length} páginas` : "estática"} · {timeAgo(r.updated_at)}</p></div>
              </Link>
              <button onClick={() => remove(r)} className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-ink/80 text-fog hover:text-danger grid place-items-center sm:opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Excluir peça"><I.trash className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      )}
      <Lixeira nome="Peças" itens={trash.map((r) => ({ id: r.id, titulo: r.title, sub: r.kind === "carrossel" ? "Carrossel" : "Peça", at: r.archived_at }))} onRecuperar={recuperar} />
    </>
  );
}

/** desenho mínimo do layout no cartão do modelo */
function Mini({ l }: { l: string }) {
  const f = "linear-gradient(160deg,#8a8f93,#3d4448)";
  const box = "flex-1 h-full rounded-md overflow-hidden border border-line bg-[#f1ece4] relative";
  if (l === "editorial") return <span className={box} style={{ background: f }}><span className="absolute left-1.5 right-4 bottom-1.5 h-1.5 rounded bg-white/80" /></span>;
  if (l === "moldura") return <span className={`${box} p-1 flex flex-col gap-1`}><span className="flex-1 rounded-sm" style={{ background: f }} /><span className="h-1 mx-2 rounded bg-black/40" /></span>;
  if (l === "dividido") return <span className={`${box} flex`}><span className="w-1/2 h-full" style={{ background: f }} /><span className="flex-1 flex flex-col justify-center gap-1 px-1"><span className="h-1 rounded bg-black/40" /><span className="h-1 w-2/3 rounded bg-black/20" /></span></span>;
  if (l === "grade") return <span className={`${box} grid grid-cols-2 gap-px p-px`}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ background: f }} />)}</span>;
  if (l === "ficha") return <span className={`${box} p-1 flex flex-col gap-1`}><span className="flex-1 rounded-sm" style={{ background: f }} /><span className="h-1 w-2/3 rounded bg-black/40" /><span className="flex justify-between"><span className="h-1 w-1/3 rounded bg-black/20" /><span className="h-1 w-1/4 rounded bg-[#cc261b]" /></span></span>;
  return <span className={box} style={{ background: l === "cta" ? "#0c0c0d" : "#f1f1f1" }}><span className="absolute left-1.5 right-3 top-1/2 h-1.5 rounded bg-black/30" /></span>;
}
