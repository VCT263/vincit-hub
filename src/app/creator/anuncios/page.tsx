"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccounts, fmt } from "@/lib/useAccounts";
import PageHead from "@/components/PageHead";
import CopyButton from "@/components/CopyButton";
import { I } from "@/components/icons";
import { apagarComLixeira } from "@/lib/lixeira";
import {
  ANGULOS, DECISOES, ESTRUTURA_TEXTO, FORMATOS_AD, OBJETIVOS, bibliotecaUrl, checarAnuncio, comUtm, custoPorResultado, diversidade,
  nomeNoGerenciador, objetivoDe, proximoCodigo, roas, taxaGancho, ctrLink, type Decisao,
} from "@/lib/anuncio";

/* Central de anúncios (01/12/2026). Um lugar por perfil para a campanha paga: o plano (objetivo, verba, oferta, alvo),
   os anúncios (cards do Quadro com is_ad), a leitura do Gerenciador (gravada pelo Claude, que lê pelo conector oficial
   da Meta em só leitura) e os posts orgânicos que já provaram e podem virar anúncio. Nada aqui chama a API da Meta. */

const vazio = { nome: "", objetivo: "vendas", status: "rascunho", inicio: "", fim: "", verba_diaria: "", verba_total: "", oferta: "", destino_url: "", alvo: "", regiao: "", idade: "", descoberta_pct: "70", notas: "" };
const STATUS: Record<string, { l: string; c: string }> = { rascunho: { l: "Rascunho", c: "#a7a7a7" }, no_ar: { l: "No ar", c: "#18f2b2" }, pausada: { l: "Pausada", c: "#e3c27a" }, encerrada: { l: "Encerrada", c: "#6b6b70" } };
const brl = (v: any) => (v == null || v === "" ? "–" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const pct = (v: number | null) => (v == null ? "–" : `${(v * 100).toFixed(v < 0.1 ? 2 : 1)}%`);
const num = (v: string) => (v === "" || v == null ? null : Number(String(v).replace(",", ".")));

export default function Anuncios() {
  const { accounts } = useAccounts();
  const [perfil, setPerfil] = useState("");
  const [camps, setCamps] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);
  const [leituras, setLeituras] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [termos, setTermos] = useState<string[]>([]);
  const [sel, setSel] = useState<string>("");
  const [form, setForm] = useState<any>(null);
  const [termo, setTermo] = useState("");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const sb = () => createClient();

  useEffect(() => { const q = new URLSearchParams(location.search).get("perfil"); if (q) setPerfil(q); }, []);
  useEffect(() => { if (!perfil && accounts.length) setPerfil(accounts[0].id); }, [accounts, perfil]);
  const acc = accounts.find((a) => a.id === perfil);

  const load = useCallback(async () => {
    if (!perfil) return;
    const since = new Date(Date.now() - 60 * 864e5).toISOString();
    const [c, k, l, p] = await Promise.all([
      sb().from("ad_campaigns").select("*").eq("account_id", perfil).is("archived_at", null).order("created_at", { ascending: false }),
      sb().from("content_ideas").select("id, title, format, hook, planned_for, ad_brief, status_id, content_statuses(name, stage, color)").eq("account_id", perfil).eq("is_ad", true).is("archived_at", null).order("created_at"),
      sb().from("ad_readings").select("*").eq("account_id", perfil).order("created_at", { ascending: false }).limit(12),
      sb().from("ig_posts").select("id, media_type, caption, permalink, thumbnail_url, posted_at, reach, shares, saved, avg_watch_ms").eq("account_id", perfil).gte("posted_at", since).gt("reach", 0).limit(200),
    ]);
    setErro(c.error ? (/ad_campaigns/.test(c.error.message) ? "A central de anúncios ainda não foi ligada no banco." : c.error.message) : "");
    setCamps(c.data || []); setCards(k.data || []); setLeituras(l.data || []);
    setPosts((p.data || []).map((x: any) => ({ ...x, envios: (x.shares || 0) / x.reach, salvos: (x.saved || 0) / x.reach })).sort((a: any, b: any) => b.envios - a.envios).slice(0, 6));
    // termos de busca do perfil (ficha de SEO), quando a tabela existir: viram pesquisa na Biblioteca de Anúncios
    const t = await sb().from("seo_fichas").select("termos").eq("account_id", perfil).maybeSingle();
    setTermos(t.error ? [] : ((t.data?.termos || []) as any[]).sort((a: any, b: any) => (a.prioridade || 3) - (b.prioridade || 3)).map((x: any) => x.termo).filter(Boolean).slice(0, 8));
  }, [perfil]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (camps.length && !camps.some((c) => c.id === sel)) setSel(camps[0].id); if (!camps.length) setSel(""); }, [camps]); // eslint-disable-line react-hooks/exhaustive-deps

  const camp = camps.find((c) => c.id === sel);
  const doCamp = useMemo(() => cards.filter((c) => c.ad_brief?.campanha_id === sel), [cards, sel]);
  const soltos = cards.filter((c) => !c.ad_brief?.campanha_id || !camps.some((x) => x.id === c.ad_brief?.campanha_id));
  const leitura = leituras.find((l) => l.campaign_id === sel) || null;
  const div = diversidade(doCamp);
  const decisaoDo = (id: string) => (leitura?.anuncios || []).find((l: any) => l.conteudo_id === id);

  function editar(c?: any) {
    setForm(c ? { ...vazio, ...c, verba_diaria: c.verba_diaria ?? "", verba_total: c.verba_total ?? "", alvo: c.alvo ?? "", inicio: c.inicio || "", fim: c.fim || "", regiao: c.publico?.regiao || "", idade: c.publico?.idade || "", descoberta_pct: String(c.publico?.descoberta_pct ?? 70), notas: c.notas || "", oferta: c.oferta || "", destino_url: c.destino_url || "" } : { ...vazio });
  }
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const o = objetivoDe(form.objetivo);
    const row: any = {
      account_id: perfil, nome: form.nome.trim(), objetivo: form.objetivo, status: form.status, inicio: form.inicio || null, fim: form.fim || null,
      verba_diaria: num(form.verba_diaria), verba_total: num(form.verba_total), oferta: form.oferta || null, destino_url: form.destino_url || null,
      metrica: o?.metrica || null, alvo: num(form.alvo), notas: form.notas || null,
      publico: { regiao: form.regiao || undefined, idade: form.idade || undefined, descoberta_pct: num(form.descoberta_pct) ?? 70, aquecimento_pct: 100 - (num(form.descoberta_pct) ?? 70) },
      updated_at: new Date().toISOString(),
    };
    const r = form.id ? await sb().from("ad_campaigns").update(row).eq("id", form.id).select("id").single() : await sb().from("ad_campaigns").insert(row).select("id").single();
    setBusy(false);
    if (r.error) { setErro(r.error.message); return; }
    setForm(null); await load(); if (r.data?.id) setSel(r.data.id);
  }
  async function apagar(c: any) { if (await apagarComLixeira({ tabela: "ad_campaigns", filtro: { id: c.id }, oque: `a campanha "${c.nome}"`, rotulo: "Campanha de anúncio", link: "/creator/anuncios" })) load(); }

  /** cria um card de anúncio no Quadro (vazio ou a partir de um post que já provou) e abre o card */
  async function novoAnuncio(post?: any) {
    if (!camp) return;
    setBusy(true);
    const { data: st } = await sb().from("content_statuses").select("id, stage").in("stage", ["roteiro", "ideia"]).order("position");
    const codigo = proximoCodigo(doCamp);
    const linha1 = post ? String(post.caption || "").split("\n")[0].slice(0, 90) : "";
    const brief: any = { campanha_id: camp.id, codigo, objetivo: objetivoDe(camp.objetivo)?.l, botao: objetivoDe(camp.objetivo)?.botao, oferta: camp.oferta || undefined };
    if (camp.destino_url) brief.url_destino = comUtm(camp.destino_url, camp.nome, codigo);
    if (post) { brief.origem_post = post.permalink; brief.conceito = `Post que já provou: ${(post.envios * 100).toFixed(2)}% de envios por alcance`; brief.formato_ad = post.media_type === "VIDEO" || post.media_type === "REELS" ? "video_9x16" : post.media_type === "CAROUSEL_ALBUM" ? "carrossel" : "estatico_4x5"; }
    const { data, error } = await sb().from("content_ideas").insert({
      account_id: perfil, is_ad: true, ad_brief: brief, kind: post ? "copy" : "ideia", title: `${codigo} · ${linha1 || "Anúncio novo"}`,
      format: brief.formato_ad === "video_9x16" ? "Reels" : brief.formato_ad === "carrossel" ? "Carrossel" : post ? "Foto" : null, hook: linha1 || null, pillar: camp.nome,
      funcao: ["engajamento", "reconhecimento"].includes(camp.objetivo) ? "alcancar" : "proximo_passo",
      body: post ? `**Anúncio ${codigo}** a partir do post ${post.permalink}\n\n**Legenda original:**\n${post.caption || "-"}` : `**Anúncio ${codigo}** · ${camp.nome}`,
      status_id: (post ? st?.find((x: any) => x.stage === "roteiro") : st?.find((x: any) => x.stage === "ideia"))?.id || st?.[0]?.id || null,
    }).select("id").single();
    setBusy(false);
    if (error) { setErro(error.message); return; }
    location.href = `/creator/producao?c=${data!.id}`;
  }

  const handle = acc ? `@${acc.username}` : "o perfil";
  const pedirPlano = `Use o prompt "Plano de anúncios" do conector VINCIT HUB para ${handle}${camp ? `, campanha "${camp.nome}" (id ${camp.id})` : ""}. Leia ler_anuncios e ler_desempenho, proponha 3 a 5 anúncios com ângulos e formatos diferentes, começando pelos posts com mais envios por alcance, e grave com enviar_anuncios depois do meu ok.`;
  const pedirLeitura = `Use o prompt "Leitura de anúncios" do conector VINCIT HUB para ${handle}${camp ? `, campanha "${camp.nome}" (id ${camp.id})` : ""}, últimos 7 dias. Leia o Gerenciador pelo conector oficial da Meta (só leitura), compare com a semana anterior e com o alvo, e grave com salvar_leitura_anuncios depois do meu ok.`;

  return (
    <>
      <PageHead kicker="Creator · 03 Publicação" title="Central de anúncios" acento="anúncios" desc="A campanha paga de cada perfil num lugar só: o plano, os anúncios do Quadro, a leitura do Gerenciador e os posts que já provaram e podem virar anúncio. O Claude lê o Gerenciador pelo conector oficial da Meta, só leitura.">
        <select className="input w-auto" value={perfil} onChange={(e) => { setPerfil(e.target.value); history.replaceState(null, "", `?perfil=${e.target.value}`); }}>{accounts.map((a) => <option key={a.id} value={a.id}>@{a.username}</option>)}</select>
      </PageHead>
      {erro && <p className="card p-3 mb-4 text-sm text-danger">{erro}</p>}

      {/* o ciclo da semana, com o estado de cada etapa */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-6">
        {[
          { n: "1", t: "Plano", d: camp ? `${objetivoDe(camp.objetivo)?.l}` : "crie a campanha", ok: !!camp },
          { n: "2", t: "Anúncios", d: `${doCamp.length} no Quadro`, ok: doCamp.length >= 3 },
          { n: "3", t: "Variedade", d: `${div.angulos} ângulos · ${div.formatos} formatos`, ok: div.angulos >= 2 && div.formatos >= 2 },
          { n: "4", t: "No ar", d: camp ? STATUS[camp.status]?.l : "–", ok: camp?.status === "no_ar" },
          { n: "5", t: "Leitura", d: leitura ? `até ${new Date((leitura.ate || leitura.created_at) + (leitura.ate ? "T12:00" : "")).toLocaleDateString("pt-BR")}` : "nenhuma ainda", ok: !!leitura && Date.now() - new Date(leitura.created_at).getTime() < 8 * 864e5 },
          { n: "6", t: "Reposição", d: "toda segunda", ok: false },
        ].map((x) => (
          <div key={x.n} className={`card p-3 ${x.ok ? "border-mint-dim" : ""}`}>
            <p className="font-mono text-[0.625rem] uppercase tracking-widest text-fog">{x.n} · {x.t}</p>
            <p className={`text-sm mt-1 ${x.ok ? "text-mint" : "text-paper"}`}>{x.d}</p>
          </div>
        ))}
      </div>

      {/* campanhas */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h2 className="font-display font-bold text-xl mr-auto">Campanhas</h2>
        <button onClick={() => editar()} className="btn btn-mint btn-sm"><I.plus className="w-4 h-4" />Nova campanha</button>
      </div>
      {!camps.length && !form && <p className="card p-4 text-sm text-fog mb-6">Nenhuma campanha paga neste perfil. Crie uma aqui ou peça ao Claude o <b className="text-paper">Plano de anúncios</b> (abaixo).</p>}
      {camps.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
          {camps.map((c) => (
            <button key={c.id} onClick={() => setSel(c.id)} className={`shrink-0 text-left rounded-xl border px-3 py-2 min-w-[11.25rem] ${c.id === sel ? "border-mint bg-mint/5" : "border-line hover:border-fog"}`}>
              <p className="text-sm font-semibold truncate">{c.nome}</p>
              <p className="text-[0.6875rem] text-fog"><span style={{ color: STATUS[c.status]?.c }}>● </span>{STATUS[c.status]?.l} · {objetivoDe(c.objetivo)?.l}</p>
            </button>
          ))}
        </div>
      )}

      {form && (
        <form onSubmit={salvar} className="card p-4 sm:p-5 mb-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 border-mint-dim rise">
          <div className="sm:col-span-2"><label className="label">Nome</label><input required className="input" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Natal 2026" /></div>
          <div><label className="label">Objetivo</label><select className="input" value={form.objetivo} onChange={(e) => setForm({ ...form, objetivo: e.target.value })}>{OBJETIVOS.map((o) => <option key={o.k} value={o.k}>{o.l}</option>)}</select></div>
          <div><label className="label">Status</label><select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select></div>
          <p className="sm:col-span-2 lg:col-span-4 text-xs text-fog -mt-1">No Gerenciador: objetivo <b className="text-paper">{objetivoDe(form.objetivo)?.meta}</b>. Decide por {objetivoDe(form.objetivo)?.decide}.</p>
          <div><label className="label">Início</label><input type="date" className="input" value={form.inicio} onChange={(e) => setForm({ ...form, inicio: e.target.value })} /></div>
          <div><label className="label">Fim</label><input type="date" className="input" value={form.fim} onChange={(e) => setForm({ ...form, fim: e.target.value })} /></div>
          <div><label className="label">Verba por dia (R$)</label><input inputMode="decimal" className="input" value={form.verba_diaria} onChange={(e) => setForm({ ...form, verba_diaria: e.target.value })} /></div>
          <div><label className="label">Verba total (R$)</label><input inputMode="decimal" className="input" value={form.verba_total} onChange={(e) => setForm({ ...form, verba_total: e.target.value })} /></div>
          <div className="sm:col-span-2"><label className="label">Oferta e motivo (real, da loja)</label><input className="input" value={form.oferta} onChange={(e) => setForm({ ...form, oferta: e.target.value })} placeholder="Ex.: frete grátis até 20/12" /></div>
          <div className="sm:col-span-2"><label className="label">Link de destino</label><input className="input" value={form.destino_url} onChange={(e) => setForm({ ...form, destino_url: e.target.value })} placeholder="Loja, página do HUB ou WhatsApp" /></div>
          <div><label className="label">Alvo de custo por resultado (R$)</label><input inputMode="decimal" className="input" value={form.alvo} onChange={(e) => setForm({ ...form, alvo: e.target.value })} placeholder="Ex.: 40" /></div>
          <div><label className="label">Região</label><input className="input" value={form.regiao} onChange={(e) => setForm({ ...form, regiao: e.target.value })} placeholder="Ex.: Goiânia + 40 km" /></div>
          <div><label className="label">Idade</label><input className="input" value={form.idade} onChange={(e) => setForm({ ...form, idade: e.target.value })} placeholder="Ex.: 25-55" /></div>
          <div><label className="label">% para quem não conhece</label><input inputMode="numeric" className="input" value={form.descoberta_pct} onChange={(e) => setForm({ ...form, descoberta_pct: e.target.value })} /></div>
          <div className="sm:col-span-2 lg:col-span-4"><label className="label">Notas</label><textarea className="input min-h-[3.75rem]" value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} /></div>
          <div className="sm:col-span-2 lg:col-span-4 flex gap-2 justify-end"><button type="button" onClick={() => setForm(null)} className="btn btn-ghost">Cancelar</button><button disabled={busy} className="btn btn-mint">{busy ? "Salvando…" : "Salvar campanha"}</button></div>
        </form>
      )}

      {camp && !form && (
        <div className="card p-4 sm:p-5 mb-6">
          <div className="flex flex-wrap items-start gap-3">
            <div className="mr-auto min-w-0">
              <p className="font-display font-bold text-lg">{camp.nome}</p>
              <p className="text-xs text-fog mt-0.5">{objetivoDe(camp.objetivo)?.meta} · decide por {objetivoDe(camp.objetivo)?.decide}{camp.alvo ? ` · alvo ${brl(camp.alvo)}` : ""}</p>
            </div>
            <button onClick={() => editar(camp)} className="btn btn-ghost btn-sm"><I.pen className="w-4 h-4" />Editar</button>
            <button onClick={() => apagar(camp)} className="btn btn-ghost btn-sm"><I.trash className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm">
            <div><p className="label">Verba</p><p>{brl(camp.verba_diaria)}/dia · {brl(camp.verba_total)}</p></div>
            <div><p className="label">Período</p><p>{camp.inicio ? new Date(camp.inicio + "T12:00").toLocaleDateString("pt-BR") : "–"} a {camp.fim ? new Date(camp.fim + "T12:00").toLocaleDateString("pt-BR") : "–"}</p></div>
            <div><p className="label">Público</p><p className="truncate">{[camp.publico?.regiao, camp.publico?.idade].filter(Boolean).join(" · ") || "amplo"} · {camp.publico?.descoberta_pct ?? 70}/{camp.publico?.aquecimento_pct ?? 30}</p></div>
            <div><p className="label">Oferta</p><p className="truncate" title={camp.oferta || ""}>{camp.oferta || "–"}</p></div>
          </div>
          {camp.destino_url && <p className="text-[0.6875rem] text-fog mt-3 break-all">Destino: {comUtm(camp.destino_url, camp.nome)}</p>}
        </div>
      )}

      {/* anúncios da campanha */}
      {camp && (
        <section className="mb-8">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <h2 className="font-display font-bold text-xl mr-auto">Anúncios</h2>
            <CopyButton text={pedirPlano} label="Pedido ao Claude" />
            <button disabled={busy} onClick={() => novoAnuncio()} className="btn btn-mint btn-sm"><I.plus className="w-4 h-4" />Novo anúncio</button>
          </div>
          {div.avisos.map((a) => <p key={a} className="text-xs text-[#e3c27a] mb-2">⚠ {a}</p>)}
          {!doCamp.length ? <p className="card p-4 text-sm text-fog">Nenhum anúncio nesta campanha. Use um post que já provou (abaixo), crie um card ou copie o pedido ao Claude.</p> : (
            <div className="grid md:grid-cols-2 gap-3">
              {doCamp.map((c) => {
                const ck = checarAnuncio(c); const d = decisaoDo(c.id); const dec = d ? DECISOES[d.decisao as Decisao] : null;
                return (
                  <Link key={c.id} href={`/creator/producao?c=${c.id}`} className="card p-3 hover:border-mint transition-colors block">
                    <div className="flex items-start gap-2">
                      <span className="font-mono text-xs text-mint shrink-0 mt-0.5">{c.ad_brief?.codigo || "–"}</span>
                      <p className="text-sm font-semibold leading-snug mr-auto">{String(c.title || "").replace(/^A\d+\s·\s/, "")}</p>
                      {dec && <span className="text-[0.625rem] rounded-full px-2 py-0.5 shrink-0" style={{ background: dec.c + "22", color: dec.c }}>{dec.l}</span>}
                    </div>
                    <p className="text-[0.6875rem] text-fog mt-1.5">
                      {ANGULOS.find((x) => x.k === c.ad_brief?.angulo)?.l || "sem ângulo"} · {FORMATOS_AD.find((x) => x.k === c.ad_brief?.formato_ad)?.l || "sem formato"} · <span style={{ color: c.content_statuses?.color }}>{c.content_statuses?.name || "sem etapa"}</span>
                    </p>
                    <div className="flex items-center gap-2 mt-2"><div className="h-1 flex-1 rounded bg-panel2 overflow-hidden"><div className="h-full bg-mint" style={{ width: `${(ck.ok / ck.total) * 100}%` }} /></div><span className="text-[0.625rem] text-fog">{ck.ok}/{ck.total} regras</span></div>
                    {d?.motivo && <p className="text-[0.6875rem] text-fog mt-1.5">{d.motivo}</p>}
                    {acc && <p className="text-[0.625rem] text-fog/70 mt-1 truncate">No Gerenciador: {nomeNoGerenciador(acc.username, camp.nome, c.ad_brief || {})}</p>}
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* leitura do Gerenciador */}
      {camp && (
        <section className="mb-8">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <h2 className="font-display font-bold text-xl mr-auto">Leitura do Gerenciador</h2>
            <CopyButton text={pedirLeitura} label="Pedir leitura ao Claude" />
          </div>
          {!leitura ? (
            <p className="card p-4 text-sm text-fog">Ainda sem leitura. Com a campanha no ar, peça a leitura ao Claude: ele lê o Gerenciador pelo conector oficial da Meta (só leitura) e grava aqui o que escalar, manter, trocar ou pausar.</p>
          ) : (
            <div className="card p-4 sm:p-5">
              <p className="text-xs text-fog mb-3">{leitura.de && leitura.ate ? `${new Date(leitura.de + "T12:00").toLocaleDateString("pt-BR")} a ${new Date(leitura.ate + "T12:00").toLocaleDateString("pt-BR")}` : new Date(leitura.created_at).toLocaleDateString("pt-BR")} · fonte: {leitura.fonte === "meta_mcp" ? "Gerenciador (conector da Meta)" : leitura.fonte === "exportacao" ? "exportação do Gerenciador" : "manual"}</p>
              {leitura.totais && Object.keys(leitura.totais).length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 text-sm">
                  <div><p className="label">Gasto</p><p>{brl(leitura.totais.gasto)}</p></div>
                  <div><p className="label">Alcance</p><p>{fmt(leitura.totais.alcance)}</p></div>
                  <div><p className="label">Resultado</p><p>{fmt(camp.objetivo === "mensagens" ? leitura.totais.conversas : camp.objetivo === "cadastros" ? leitura.totais.cadastros : leitura.totais.compras)}</p></div>
                  <div><p className="label">Custo por resultado</p><p>{brl(custoPorResultado(leitura.totais, camp.objetivo))}</p></div>
                </div>
              )}
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full text-xs min-w-[40rem]">
                  <thead><tr className="text-fog text-left">{["Anúncio", "Gasto", "Freq.", "Gancho", "CTR link", "Custo/res.", "ROAS", "Decisão"].map((h) => <th key={h} className="font-normal py-1.5 px-2">{h}</th>)}</tr></thead>
                  <tbody>{(leitura.anuncios || []).map((l: any, i: number) => { const dec = DECISOES[l.decisao as Decisao]; const r = roas(l); return (
                    <tr key={i} className="border-t border-line/60 align-top">
                      <td className="py-1.5 px-2">{l.conteudo_id ? <Link href={`/creator/producao?c=${l.conteudo_id}`} className="hover:text-mint">{l.codigo || l.nome}</Link> : (l.codigo || l.nome || "–")}</td>
                      <td className="py-1.5 px-2">{brl(l.gasto)}</td>
                      <td className="py-1.5 px-2">{l.frequencia != null ? Number(l.frequencia).toFixed(1) : "–"}</td>
                      <td className="py-1.5 px-2">{pct(taxaGancho(l))}</td>
                      <td className="py-1.5 px-2">{pct(ctrLink(l))}</td>
                      <td className="py-1.5 px-2">{brl(custoPorResultado(l, camp.objetivo))}</td>
                      <td className="py-1.5 px-2">{r == null ? "–" : r.toFixed(2)}</td>
                      <td className="py-1.5 px-2">{dec ? <span title={l.motivo} className="rounded-full px-2 py-0.5" style={{ background: dec.c + "22", color: dec.c }}>{dec.l}</span> : "–"}{l.motivo && <p className="text-fog mt-1 max-w-[13.75rem]">{l.motivo}</p>}{l.status_meta && <p className="text-fog/70 mt-0.5">Meta: {l.status_meta}</p>}</td>
                    </tr>
                  ); })}</tbody>
                </table>
              </div>
              {leitura.texto && <div className="mt-4 text-sm whitespace-pre-wrap leading-relaxed text-paper/90">{leitura.texto}</div>}
              {leituras.filter((l) => l.campaign_id === sel).length > 1 && <p className="text-[0.6875rem] text-fog mt-3">{leituras.filter((l) => l.campaign_id === sel).length - 1} leitura(s) anterior(es) guardada(s).</p>}
            </div>
          )}
        </section>
      )}

      {/* posts que já provaram */}
      <section className="mb-8">
        <h2 className="font-display font-bold text-xl mb-1">Posts que já provaram</h2>
        <p className="text-sm text-fog mb-3">Os 6 posts dos últimos 60 dias com mais envios por alcance. Conteúdo provado vira anúncio primeiro.</p>
        {!posts.length ? <p className="card p-4 text-sm text-fog">Sem posts com alcance neste perfil. Conecte o Instagram em Perfis & marca.</p> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {posts.map((p) => (
              <div key={p.id} className="card p-3 flex gap-3">
                {p.thumbnail_url ? <img src={p.thumbnail_url} alt="" className="w-14 h-20 object-cover rounded-md shrink-0 bg-panel2" /> : <div className="w-14 h-20 rounded-md bg-panel2 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-xs line-clamp-2">{String(p.caption || "").split("\n")[0] || "(sem legenda)"}</p>
                  <p className="text-[0.6875rem] text-mint mt-1">{pct(p.envios)} envios · {pct(p.salvos)} salvos</p>
                  <p className="text-[0.625rem] text-fog">{new Date(p.posted_at).toLocaleDateString("pt-BR")} · {fmt(p.reach)} de alcance{p.avg_watch_ms ? ` · ${(p.avg_watch_ms / 1000).toFixed(1)} s assistidos` : ""}</p>
                  <div className="flex gap-2 mt-1.5">
                    <a href={p.permalink} target="_blank" rel="noreferrer" className="text-[0.6875rem] text-fog hover:text-mint">Ver post</a>
                    {camp && <button disabled={busy} onClick={() => novoAnuncio(p)} className="text-[0.6875rem] text-mint hover:underline">Virar anúncio</button>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {!camp && posts.length > 0 && <p className="text-xs text-fog mt-2">Crie uma campanha para transformar um post em anúncio.</p>}
      </section>

      {soltos.length > 0 && (
        <section className="mb-8">
          <h2 className="font-display font-bold text-xl mb-1">Anúncios sem campanha</h2>
          <p className="text-sm text-fog mb-3">Cards marcados como anúncio que ainda não estão ligados a uma campanha. Abra o card e escolha a campanha.</p>
          <div className="flex flex-wrap gap-2">{soltos.map((c) => <Link key={c.id} href={`/creator/producao?c=${c.id}`} className="chip text-xs px-3 py-1.5 hover:text-mint">{c.title}</Link>)}</div>
        </section>
      )}

      {/* pesquisa de criativos na Biblioteca de Anúncios */}
      <section className="mb-8">
        <h2 className="font-display font-bold text-xl mb-1">Pesquisar anúncios do mercado</h2>
        <p className="text-sm text-fog mb-3">A Biblioteca de Anúncios da Meta mostra os anúncios ativos de qualquer marca no Brasil, de graça. Veja há quanto tempo cada um roda (anúncio que roda há semanas costuma estar dando resultado) e quantas variações a marca testa.</p>
        <form onSubmit={(e) => { e.preventDefault(); if (termo.trim()) window.open(bibliotecaUrl(termo.trim()), "_blank"); }} className="flex gap-2 mb-2">
          <input className="input" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Termo ou nome de concorrente" />
          <button className="btn btn-ghost shrink-0"><I.search className="w-4 h-4" />Abrir</button>
        </form>
        {termos.length > 0 && <div className="flex flex-wrap gap-1.5">{termos.map((t) => <a key={t} href={bibliotecaUrl(t)} target="_blank" rel="noreferrer" className="chip text-xs px-3 py-1 hover:text-mint">{t}</a>)}</div>}
      </section>

      {/* como montar */}
      <section className="mb-4">
        <details className="card p-4 sm:p-5">
          <summary className="cursor-pointer font-display font-bold">Como montar no Gerenciador e ler toda semana</summary>
          <ol className="mt-3 space-y-2 text-sm list-decimal pl-5">{ESTRUTURA_TEXTO.map((t) => <li key={t}>{t}</li>)}</ol>
          <p className="text-sm mt-4"><b>Rotina:</b> segunda de manhã, leitura dos 7 dias e reposição do que cansou. Antes de 7 dias ou de 50 resultados na semana, não mexa em verba, público ou criativo.</p>
          <p className="text-sm mt-2"><b>Conector da Meta no Claude:</b> o Claude lê o Gerenciador pelo conector oficial da Meta (Meta Ads, endereço mcp.facebook.com/ads), entrando com o login do Facebook. No Gerenciador, deixe a regra do agente em só leitura: ele lê números e não mexe em verba, campanha ou criativo.</p>
        </details>
      </section>
    </>
  );
}
