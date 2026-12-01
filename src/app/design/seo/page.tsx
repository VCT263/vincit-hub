"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import PageHead from "@/components/PageHead";
import CopyButton from "@/components/CopyButton";
import { I } from "@/components/icons";
import { INTENCOES, checarFicha, checarTela, dadosEstruturados, fichaVazia, notaCanal, oportunidades, pedidoSeo, proximosPassos, type Contexto, type Ficha, type Negocio } from "@/lib/seo";

type Perfil = { id: string; username: string; name: string | null };

/* Busca e SEO: ficha de busca por perfil (termos, perguntas, negócio) e o andamento em cada canal. */
export default function Page() {
  return <Suspense fallback={<div className="card h-96 animate-pulse" />}><BuscaSeo /></Suspense>;
}

const CAMPOS: [keyof Negocio, string, string][] = [
  ["nome", "Nome do negócio", "Como aparece no Google e no site"],
  ["categoria", "Categoria", "Ex.: Loja de roupas femininas"],
  ["descricao", "Descrição em uma frase", "Quem é, o que vende, para quem e onde"],
  ["cidade", "Cidade", ""],
  ["area_atendida", "Área atendida", "Ex.: Goiânia e envio para todo o Brasil"],
  ["endereco", "Endereço", "Rua, número, bairro"],
  ["cep", "CEP", ""],
  ["telefone", "Telefone", ""],
  ["whatsapp", "WhatsApp", ""],
  ["email", "E-mail", ""],
  ["horario", "Horário", "Ex.: seg a sex 9h às 18h"],
  ["site", "Site", "https://"],
  ["google_perfil", "Link do Perfil da Empresa no Google", "https://"],
  ["instagram", "Instagram", "https://instagram.com/..."],
];

function BuscaSeo() {
  const sp = useSearchParams();
  const router = useRouter();
  const [perfis, setPerfis] = useState<Perfil[] | null>(null);
  const [pid, setPid] = useState(sp.get("perfil") || "");
  const [f, setF] = useState<Ficha | null>(null);
  const [ctx, setCtx] = useState<Contexto>({});
  const [sujo, setSujo] = useState(false);
  const [msg, setMsg] = useState("");
  const [aba, setAba] = useState<"termos" | "perguntas" | "negocio">("termos");
  const [sc, setSc] = useState<{ busy?: boolean; erro?: string; conectar?: string }>({});

  useEffect(() => {
    createClient().from("ig_accounts").select("id, username, name").order("created_at").then(({ data }) => {
      const l = (data as Perfil[]) || [];
      setPerfis(l);
      if (!pid && l[0]) setPid(l[0].id);
    });
  }, []);

  useEffect(() => {
    if (!pid) return;
    setF(null); setSujo(false); setMsg("");
    const sb = createClient();
    const perfil = perfis?.find((p) => p.id === pid) || null;
    Promise.all([
      sb.from("seo_fichas").select("*").eq("account_id", pid).maybeSingle(),
      sb.from("web_pages").select("id, title, seo, versions").eq("account_id", pid).is("archived_at", null),
      sb.from("ig_posts").select("caption").eq("account_id", pid).order("posted_at", { ascending: false }).limit(20),
    ]).then(([fi, pg, po]) => {
      setF((fi.data as any) || fichaVazia(pid));
      setCtx({
        perfil,
        paginas: ((pg.data as any[]) || []).map((p) => ({ id: p.id, title: p.title, seo: p.seo || {}, telas: (p.versions || []).at(-1)?.telas || [] })),
        legendas: ((po.data as any[]) || []).map((x) => x.caption || ""),
      });
    });
    router.replace(`/design/seo?perfil=${pid}`, { scroll: false });
  }, [pid, perfis]);

  const check = useMemo(() => (f ? checarFicha(f, ctx) : null), [f, ctx]);
  const perfil = perfis?.find((p) => p.id === pid);

  async function atualizarConsole() {
    if (!f) return;
    if (sujo) await salvar();
    setSc({ busy: true });
    const r = await fetch("/api/seo/console", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account_id: pid }) });
    const j = await r.json().catch(() => ({}));
    if (j.console) { setF((x) => (x ? { ...x, console: j.console } : x)); setSc({}); }
    else setSc({ erro: j.erro || "Não deu para ler o Search Console.", conectar: j.conectar });
  }
  function muda(patch: Partial<Ficha>) { if (!f) return; setF({ ...f, ...patch }); setSujo(true); }
  async function salvar(ficha = f) {
    if (!ficha) return;
    const { id, updated_at, ...row } = ficha as any;
    const limpo = { ...row, termos: ficha.termos.filter((t) => t.termo?.trim()), perguntas: ficha.perguntas.filter((p) => p.pergunta?.trim()) };
    const { data, error } = await createClient().from("seo_fichas").upsert(limpo, { onConflict: "account_id" }).select("*").single();
    if (error) { setMsg("Não deu para salvar: " + error.message); return; }
    setF(data as any); setSujo(false); setMsg("Ficha salva.");
  }
  async function marcar(canal: string, item: string, v: boolean) {
    if (!f) return;
    const nova = { ...f, canais: { ...f.canais, [canal]: { ...(f.canais?.[canal] || {}), [item]: v } } };
    setF(nova); await salvar(nova);
  }

  if (perfis && !perfis.length) return (
    <>
      <PageHead kicker="03 · PÁGINAS" title="Busca e SEO" desc="Conecte um perfil no Creator para montar a ficha de busca." />
      <Link href="/creator/perfis" className="btn btn-mint">Ir para Perfis</Link>
    </>
  );

  return (
    <>
      <PageHead kicker="03 · PÁGINAS" title="Busca e SEO" desc="Os termos e perguntas que o cliente usa para procurar, num lugar só. Eles alimentam o site, o Google, a busca do Instagram e as respostas das IAs. O Claude monta e preenche pela sua assinatura.">
        {perfil && <CopyButton text={pedidoSeo(perfil)} label="Pedir ao Claude" />}
      </PageHead>

      <div className="flex flex-wrap gap-2 mb-5">
        {(perfis || []).map((p) => (
          <button key={p.id} onClick={() => setPid(p.id)} className={`chip !text-sm !px-3 !py-1.5 ${p.id === pid ? "chip-mint" : ""}`}>@{p.username}</button>
        ))}
      </div>

      {!f || !check ? <div className="card h-80 animate-pulse" /> : (
        <>
          <section className="grid gap-3 md:grid-cols-[11.25rem_1fr] mb-5">
            <div className="card p-5 flex flex-col justify-center">
              <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">Ficha em dia</p>
              <p className="font-display font-bold text-5xl mt-1">{check.nota}<span className="text-2xl text-fog">%</span></p>
              <p className="text-xs text-fog mt-1">{f.updated_at ? "Conta só o que já está feito" : "Ficha ainda não salva"}</p>
            </div>
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {check.canais.map((c) => {
                const n = notaCanal(c);
                return (
                  <div key={c.k} className="card p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold">{c.nome}</p>
                      <span className={`font-mono text-sm ${n >= 80 ? "text-mint" : "text-fog"}`}>{n}%</span>
                    </div>
                    <div className="h-1 rounded-full bg-panel2 mt-2 overflow-hidden"><div className="h-full bg-mint" style={{ width: `${n}%` }} /></div>
                    <p className="text-xs text-fog mt-2">{c.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {(() => {
            const passos = proximosPassos(check.canais, f.negocio);
            if (!passos.length) return null;
            return (
              <section className="card p-4 sm:p-5 mb-5">
                <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase mb-3">Próximos passos · o que mais pesa primeiro</p>
                <ol className="grid md:grid-cols-3 gap-3">
                  {passos.map((x, i) => (
                    <li key={x.canal + x.id} className="rounded-xl bg-panel2 p-3">
                      <p className="font-mono text-[0.6875rem] text-mint">0{i + 1} · {x.canal}</p>
                      <p className="text-sm font-medium mt-1">{x.texto}</p>
                      {x.dica && <p className="text-xs text-fog mt-1">{x.dica}</p>}
                    </li>
                  ))}
                </ol>
              </section>
            );
          })()}

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
            <section className="card p-4 sm:p-5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <div className="inline-flex bg-panel2 rounded-lg p-0.5">
                  {([["termos", `Termos · ${f.termos.length}`], ["perguntas", `Perguntas · ${f.perguntas.length}`], ["negocio", "Negócio"]] as const).map(([k, l]) => (
                    <button key={k} onClick={() => setAba(k)} className={`px-3 py-1.5 rounded-md text-xs font-medium ${aba === k ? "bg-ink text-white" : "text-fog"}`}>{l}</button>
                  ))}
                </div>
                <span className="ml-auto text-xs text-fog">{msg}</span>
                <button onClick={() => salvar()} disabled={!sujo} className="btn btn-mint btn-sm">{sujo ? "Salvar ficha" : "Salvo"}</button>
              </div>

              {aba === "termos" && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm text-fog mb-1">Escreva como a pessoa digita no Google ou no Instagram. Prioridade 1 é o termo principal.</p>
                  {f.termos.map((t, i) => (
                    <div key={i} className="grid grid-cols-[1fr_auto_auto_auto] gap-2 items-center">
                      <input className="input" value={t.termo} placeholder="ex.: vestido de festa plus size" onChange={(e) => muda({ termos: f.termos.map((x, j) => (j === i ? { ...x, termo: e.target.value } : x)) })} />
                      <select className="input !w-auto" value={t.intencao || "comprar"} onChange={(e) => muda({ termos: f.termos.map((x, j) => (j === i ? { ...x, intencao: e.target.value as any } : x)) })}>
                        {INTENCOES.map((x) => <option key={x.k} value={x.k}>{x.l}</option>)}
                      </select>
                      <select className="input !w-auto" value={t.prioridade || 2} aria-label="Prioridade" onChange={(e) => muda({ termos: f.termos.map((x, j) => (j === i ? { ...x, prioridade: Number(e.target.value) as any } : x)) })}>
                        {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                      <button onClick={() => muda({ termos: f.termos.filter((_, j) => j !== i) })} className="text-fog hover:text-white px-2" aria-label="Tirar termo"><I.trash className="w-4 h-4" /></button>
                    </div>
                  ))}
                  <button onClick={() => muda({ termos: [...f.termos, { termo: "", intencao: "comprar", prioridade: 2 }] })} className="btn btn-ghost btn-sm self-start"><I.plus className="w-3.5 h-3.5" />Termo</button>
                </div>
              )}

              {aba === "perguntas" && (
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-fog mb-1">Perguntas reais de cliente. Viram a ajuda do site, as perguntas do Google e a base para as IAs citarem o negócio.</p>
                  {f.perguntas.map((p, i) => (
                    <div key={i} className="rounded-xl bg-panel2 p-3 flex flex-col gap-2">
                      <div className="flex gap-2">
                        <input className="input" value={p.pergunta} placeholder="Pergunta" onChange={(e) => muda({ perguntas: f.perguntas.map((x, j) => (j === i ? { ...x, pergunta: e.target.value } : x)) })} />
                        <button onClick={() => muda({ perguntas: f.perguntas.filter((_, j) => j !== i) })} className="text-fog hover:text-white px-2" aria-label="Tirar pergunta"><I.trash className="w-4 h-4" /></button>
                      </div>
                      <textarea className="input !min-h-[4.375rem]" value={p.resposta || ""} placeholder="Resposta de 2 a 4 frases, com dado concreto" onChange={(e) => muda({ perguntas: f.perguntas.map((x, j) => (j === i ? { ...x, resposta: e.target.value } : x)) })} />
                    </div>
                  ))}
                  <button onClick={() => muda({ perguntas: [...f.perguntas, { pergunta: "", resposta: "" }] })} className="btn btn-ghost btn-sm self-start"><I.plus className="w-3.5 h-3.5" />Pergunta</button>
                </div>
              )}

              {aba === "negocio" && (
                <div>
                  <p className="text-sm text-fog mb-3">Os mesmos dados em todo lugar: site, Google, Instagram. Deixe em branco o que não existe.</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {CAMPOS.map(([k, l, ph]) => (
                      <label key={k} className={k === "descricao" ? "sm:col-span-2" : ""}>
                        <span className="label">{l}</span>
                        <input className="input" value={f.negocio?.[k] || ""} placeholder={ph} onChange={(e) => muda({ negocio: { ...f.negocio, [k]: e.target.value } })} />
                      </label>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 items-center">
                    <CopyButton text={dadosEstruturados(f)} label="Copiar dados estruturados" />
                    <span className="text-xs text-fog">Cole no &lt;head&gt; do site ou na ajuda da loja. Ajuda o Google e as IAs a lerem o negócio.</span>
                  </div>
                </div>
              )}
            </section>

            <aside className="flex flex-col gap-3 min-w-0">
              {check.canais.map((c) => (
                <div key={c.k} className="card p-4">
                  <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase mb-2">{c.nome}</p>
                  <ul className="flex flex-col gap-1.5">
                    {c.itens.map((it) => (
                      <li key={it.id} className="text-[0.8125rem] flex gap-2 items-start" title={it.dica}>
                        {it.manual
                          ? <input type="checkbox" className="mt-0.5 accent-[var(--color-mint)]" checked={it.ok} onChange={(e) => marcar(c.k, it.id, e.target.checked)} aria-label={it.texto} />
                          : <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${it.ok ? "bg-mint" : "bg-[#f2c46d]"}`} />}
                        <span className={it.ok ? "" : "text-fog"}>{it.texto}{it.dica && !it.ok && <span className="block text-[0.6875rem] text-fog/80">{it.dica}</span>}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="card p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase">Search Console</p>
                  <button onClick={atualizarConsole} disabled={sc.busy || !f.negocio?.site} className="btn btn-ghost btn-sm">{sc.busy ? "Lendo…" : "Atualizar"}</button>
                </div>
                {sc.erro && <p className="text-xs text-[#f2c46d] mb-2">{sc.erro} {sc.conectar && <a href={sc.conectar} className="text-mint underline">Conectar</a>}</p>}
                {!f.negocio?.site ? <p className="text-sm text-fog">Salve o site na aba Negócio para ler as buscas do Google.</p>
                  : !f.console ? <p className="text-sm text-fog">Mostra por quais buscas o site aparece, em que posição e quantos cliques teve. Grátis.</p> : (() => {
                    const op = oportunidades(f.console);
                    const linha = (x: any) => <li key={x.termo} className="flex justify-between gap-2 text-[0.7812rem]"><span className="truncate">{x.termo}</span><span className="font-mono text-fog shrink-0">{x.impressoes} imp · pos {x.posicao}</span></li>;
                    return (
                      <div className="flex flex-col gap-3">
                        <p className="text-[0.6875rem] text-fog">{f.console.de} a {f.console.ate} · {f.console.consultas.length} consultas</p>
                        <div><p className="text-xs font-medium mb-1">Mais vistas</p><ul className="flex flex-col gap-0.5">{f.console.consultas.slice(0, 6).map(linha)}</ul></div>
                        {op.quase_no_topo.length > 0 && <div><p className="text-xs font-medium mb-1">Quase no topo (posição 4 a 15)</p><ul className="flex flex-col gap-0.5">{op.quase_no_topo.slice(0, 5).map(linha)}</ul></div>}
                        {op.ctr_baixo.length > 0 && <div><p className="text-xs font-medium mb-1">No topo, mas pouco clique: rever título e descrição</p><ul className="flex flex-col gap-0.5">{op.ctr_baixo.slice(0, 5).map(linha)}</ul></div>}
                      </div>
                    );
                  })()}
              </div>

              <div className="card p-4">
                <p className="font-mono text-[0.6875rem] text-fog tracking-widest uppercase mb-2">Páginas do perfil</p>
                {!ctx.paginas?.length ? <p className="text-sm text-fog">Nenhuma ainda. <Link href="/design/paginas" className="text-mint">Criar página</Link></p> : (
                  <ul className="flex flex-col gap-1">
                    {ctx.paginas.flatMap((p) => p.telas.map((t) => {
                      const its = checarTela(p.seo?.[t.slug], t.html, f.termos), ok = its.filter((x) => x.ok).length;
                      return (
                        <li key={p.id + t.slug}>
                          <Link href={`/design/paginas/${p.id}?tela=${t.slug}`} className="flex justify-between gap-2 text-[0.8125rem] px-2 py-1.5 rounded-lg hover:bg-panel2">
                            <span className="truncate">{p.title} · {t.nome}</span>
                            <span className={`font-mono text-[0.6875rem] ${ok === its.length ? "text-mint" : "text-fog"}`}>{ok}/{its.length}</span>
                          </Link>
                        </li>
                      );
                    }))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
