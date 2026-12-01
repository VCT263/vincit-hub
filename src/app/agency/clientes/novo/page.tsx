"use client";
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PageHead from "@/components/PageHead";
import CopyButton from "@/components/CopyButton";
import { I } from "@/components/icons";
import { A } from "@/components/agency/icons";
import { MODELOS, TIPOS_ENTREGA, type EscopoItem, type Modelo } from "@/lib/modelos";

/** Cadastro de cliente em minutos (28/11): escolhe o modelo do negócio e o HUB monta cliente, contrato, perfil,
 *  ficha de marca, pastas no Drive e o convite do cliente (que já entra aprovado, com papel Cliente). */

type Form = { name: string; company: string; email: string; phone: string; instagram: string; segment: string; valor: string; dia: string; inicio: string; escopo: EscopoItem[]; convidar: boolean; editor: string };
type Passo = { t: string; ok: boolean | null; d?: string };
const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9._]+/g, "").slice(0, 30) || "perfil";

export default function NovoCliente() {
  const [m, setM] = useState<Modelo | null>(null);
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Form>({ name: "", company: "", email: "", phone: "", instagram: "", segment: "", valor: "", dia: "10", inicio: hoje(), escopo: [], convidar: true, editor: "" });
  const [passos, setPassos] = useState<Passo[] | null>(null);
  const [fim, setFim] = useState<{ id: string; perfil: string; link?: string; pasta?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function escolher(x: Modelo) {
    setM(x); setF({ ...f, segment: x.segmento, valor: String(x.valorSugerido), escopo: x.escopo.map((e) => ({ ...e })) }); setStep(1);
  }
  const marca = f.company.trim() || f.name.trim();
  const ok1 = f.name.trim().length > 1 && (!f.convidar || /\S+@\S+\.\S+/.test(f.email));

  async function montar() {
    if (!m) return;
    setBusy(true);
    const s = createClient();
    const lista: Passo[] = [];
    const push = (p: Passo) => { lista.push(p); setPassos([...lista]); };
    try {
      const { data: cli, error: e1 } = await s.from("ag_clients").insert({
        name: f.name.trim(), company: f.company.trim() || null, email: f.email.trim().toLowerCase() || null, phone: f.phone.replace(/\D/g, "") || null,
        instagram: f.instagram.replace(/^@/, "").trim() || null, segment: f.segment || m.segmento, status: "ativo", modelo: m.k,
        onboarding: m.onboarding.map((label) => ({ label, done: false })),
        contract: { valor_mensal: Number(f.valor) || 0, dia_vencimento: Number(f.dia) || null, inicio: f.inicio || null, escopo: f.escopo.filter((e) => e.item.trim() && e.qtd > 0) },
      }).select("id").single();
      if (e1 || !cli) throw new Error(e1?.message || "Não consegui criar o cliente");
      push({ t: "Cliente e contrato", ok: true, d: `${m.curto} · R$ ${Number(f.valor || 0).toLocaleString("pt-BR")}/mês` });

      const user = f.instagram.replace(/^@/, "").trim() || slug(marca);
      const { data: acc, error: e2 } = await s.from("ig_accounts").insert({ username: user, name: marca, niche: m.nicho, goals: m.objetivos, client_id: cli.id, briefing: { pilares: m.pilares.join(", ") } }).select("id").single();
      if (e2 || !acc) throw new Error(e2?.message?.includes("duplicate") ? `Já existe um perfil @${user} na sua conta.` : e2?.message || "Não consegui criar o perfil");
      push({ t: `Perfil @${user}`, ok: true, d: "Instagram fica para o cliente conectar (ou você, se tiver acesso à página)." });

      const { data: mp } = await s.from("design_projects").insert({ kind: "marca", title: marca, client_id: cli.id, step: "briefing", data: { perfil_id: acc.id } }).select("id").single();
      push({ t: "Ficha de marca", ok: !!mp, d: mp ? "Criada no Design e ligada ao perfil; a entrevista de marca preenche o briefing." : "Não consegui criar; crie em Design › Marcas." });

      if (m.loja) {
        const { error } = await s.from("ec_stores").insert({ name: marca, segment: f.segment || m.segmento, account_id: acc.id });
        push({ t: "Loja no E-commerce", ok: !error, d: error ? error.message : "Plano do trimestre e calendário de ações prontos para preencher." });
      }
      if (m.site) {
        const { error } = await s.from("web_pages").insert({ title: `Site ${marca}`, tipo: "site", account_id: acc.id, brand_id: mp?.id || null, status: "rascunho" });
        push({ t: "Site em Páginas e sites", ok: !error, d: error ? error.message : "O Claude cria as telas e o cliente aprova pelo link." });
      }

      let pasta: string | undefined;
      const r = await fetch("/api/av/drive/cliente", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ perfil: acc.id }) }).then((x) => x.json()).catch(() => ({ error: "Sem resposta do Drive" }));
      if (r.ok) pasta = r.pasta;
      push({ t: "Pastas no Google Drive", ok: !!r.ok, d: r.ok ? `Técnico/Marcas/${marca} e Meus conteúdos/Vídeos/${marca} em ${r.raiz}.` : r.error });

      let link: string | undefined;
      if (f.convidar && f.email.trim()) {
        const email = f.email.trim().toLowerCase();
        const { error } = await s.from("invites").upsert({ email, name: f.name.trim(), company: marca, papel: "cliente", account_id: acc.id, client_id: cli.id, tools: m.toolsCliente, accepted_at: null }, { onConflict: "email" });
        if (!error) link = `${location.origin}/login?cadastro=1&email=${encodeURIComponent(email)}`;
        push({ t: "Acesso do cliente", ok: !error, d: error ? error.message : "Convite com papel Cliente: ao criar a conta com esse e-mail, entra aprovado e já vê o perfil." });
      }
      if (/\S+@\S+\.\S+/.test(f.editor)) {
        const { error } = await s.from("invites").upsert({ email: f.editor.trim().toLowerCase(), company: marca, papel: "editor", account_id: acc.id, client_id: cli.id, tools: ["creator:producao", "audiovisual:decupagem", "audiovisual:ordem", "audiovisual:teleprompter", "audiovisual:midia", "ia"], accepted_at: null }, { onConflict: "email" });
        push({ t: "Acesso do editor", ok: !error, d: error ? error.message : `Convite de editor para ${f.editor.trim()}.` });
      }
      setFim({ id: cli.id, perfil: acc.id, link, pasta });
    } catch (e: any) {
      push({ t: "Parou aqui", ok: false, d: e.message });
    } finally { setBusy(false); }
  }

  const msgWhats = fim?.link ? `Oi, ${f.name.split(" ")[0]}! Seu acesso ao VINCIT HUB está pronto. Crie sua conta por este link: ${fim.link}\n\nDepois de entrar, siga os primeiros passos: conectar o seu Claude (conector VINCIT HUB) e o seu Google Drive. Leva 3 minutos. Em seguida, faça a entrevista de marca no próprio HUB.` : "";

  return (
    <>
      <PageHead kicker="GESTOR · CLIENTES" title="Novo cliente" desc="Para os clientes que você atende. Escolha o serviço que vai prestar e o HUB monta contrato, perfil, ficha de marca, pastas no Drive e o acesso do cliente, que já entra com as telas certas para esse serviço.">
        <Link href="/agency/clientes" className="btn btn-ghost btn-sm"><I.back className="w-3.5 h-3.5" />Clientes</Link>
      </PageHead>

      {!passos && (
        <ol className="flex gap-1.5 mb-6 text-[0.6875rem] font-mono tracking-widest uppercase overflow-x-auto [scrollbar-width:none]">
          {["Serviço", "Cliente", "Contrato", "Acesso"].map((t, i) => (
            <li key={t} className={`px-2.5 py-1 rounded-full border whitespace-nowrap ${i === step ? "border-mint text-mint" : i < step ? "border-line text-paper" : "border-line text-fog"}`}>{i + 1} · {t}</li>
          ))}
        </ol>
      )}

      {!passos && step === 0 && <p className="text-sm text-fog mb-3 max-w-2xl">Qual serviço você vai prestar a este cliente? Isso define o escopo do contrato, o que o Gestor conta como entrega e o que o cliente vê quando entrar no HUB.</p>}
      {!passos && step === 0 && (
        <div className="grid md:grid-cols-3 gap-3">
          {MODELOS.map((x) => (
            <button key={x.k} onClick={() => escolher(x)} className="card p-5 text-left hover:border-mint transition-colors flex flex-col">
              <p className="font-display font-bold text-lg leading-tight">{x.nome}</p>
              <p className="text-sm text-fog mt-2 leading-relaxed flex-1">{x.desc}</p>
              <p className="text-xs text-fog mt-3">{x.exemplo}</p>
              <div className="flex flex-wrap gap-1 mt-3">{x.escopo.map((e) => <span key={e.item} className="chip text-[0.625rem]">{e.qtd}× {e.item}</span>)}</div>
            </button>
          ))}
        </div>
      )}

      {!passos && step === 1 && m && (
        <div className="card p-5 max-w-2xl space-y-3">
          <p className="text-xs text-fog">Serviço: <b className="text-paper">{m.nome}</b> <button className="text-mint ml-1" onClick={() => setStep(0)}>trocar</button></p>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="label">Contato principal</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Nome e sobrenome" /></div>
            <div><label className="label">Empresa ou marca</label><input className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} placeholder="Como aparece no Instagram" /></div>
            <div><label className="label">E-mail do cliente</label><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="usado no acesso ao HUB" /></div>
            <div><label className="label">WhatsApp</label><input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="(00) 00000-0000" /></div>
            <div><label className="label">Instagram</label><input className="input" value={f.instagram} onChange={(e) => setF({ ...f, instagram: e.target.value })} placeholder="@perfil" /></div>
            <div><label className="label">Segmento</label><input className="input" value={f.segment} onChange={(e) => setF({ ...f, segment: e.target.value })} /></div>
          </div>
          <div className="flex justify-between pt-2"><button className="btn btn-ghost" onClick={() => setStep(0)}>Voltar</button><button disabled={f.name.trim().length < 2} className="btn btn-mint" onClick={() => setStep(2)}>Continuar</button></div>
        </div>
      )}

      {!passos && step === 2 && m && (
        <div className="card p-5 max-w-2xl space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div><label className="label">Valor mensal (R$)</label><input type="number" step="0.01" className="input" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></div>
            <div><label className="label">Vence dia</label><input type="number" min={1} max={28} className="input" value={f.dia} onChange={(e) => setF({ ...f, dia: e.target.value })} /></div>
            <div><label className="label">Início</label><input type="date" className="input" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></div>
          </div>
          <p className="label !mb-0">Escopo do mês</p>
          <p className="text-[0.6875rem] text-fog -mt-1">O Gestor conta cada tipo no Quadro, nas gravações e nas páginas para mostrar entregue × combinado.</p>
          {f.escopo.map((e, i) => (
            <div key={i} className="flex gap-2">
              <input type="number" min={0} className="input !w-16 shrink-0" value={e.qtd} onChange={(ev) => { const es = [...f.escopo]; es[i] = { ...es[i], qtd: Number(ev.target.value) || 0 }; setF({ ...f, escopo: es }); }} />
              <input className="input min-w-0" value={e.item} onChange={(ev) => { const es = [...f.escopo]; es[i] = { ...es[i], item: ev.target.value }; setF({ ...f, escopo: es }); }} />
              <select className="input !w-28 sm:!w-40 shrink-0" value={e.tipo || "outro"} onChange={(ev) => { const es = [...f.escopo]; es[i] = { ...es[i], tipo: ev.target.value as any }; setF({ ...f, escopo: es }); }}>{TIPOS_ENTREGA.map((t) => <option key={t.k} value={t.k}>{t.l}</option>)}</select>
              <button className="text-fog hover:text-danger shrink-0" onClick={() => setF({ ...f, escopo: f.escopo.filter((_, j) => j !== i) })}><I.trash className="w-4 h-4" /></button>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => setF({ ...f, escopo: [...f.escopo, { item: "", qtd: 1, tipo: "reels" }] })}><I.plus className="w-4 h-4" />Item</button>
          <div className="flex justify-between pt-2"><button className="btn btn-ghost" onClick={() => setStep(1)}>Voltar</button><button className="btn btn-mint" onClick={() => setStep(3)}>Continuar</button></div>
        </div>
      )}

      {!passos && step === 3 && m && (
        <div className="card p-5 max-w-2xl space-y-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" className="accent-[var(--color-mint)] mt-1" checked={f.convidar} onChange={(e) => setF({ ...f, convidar: e.target.checked })} />
            <span><b className="text-sm">Criar o acesso do cliente</b><span className="block text-xs text-fog mt-0.5">Convite para {f.email || "o e-mail do cliente"} com papel Cliente e as ferramentas do modelo. Como é você quem convida, a conta já entra aprovada. Na primeira entrada, o HUB pede o Claude e o Google Drive do cliente: a IA que ele usar roda na assinatura dele.</span></span>
          </label>
          {f.convidar && !/\S+@\S+\.\S+/.test(f.email) && <p className="text-xs text-danger">Volte e informe o e-mail do cliente.</p>}
          <div><label className="label">Editor que vai trabalhar neste perfil (opcional)</label><input className="input" type="email" value={f.editor} onChange={(e) => setF({ ...f, editor: e.target.value })} placeholder="e-mail do editor" /></div>
          <div className="bg-panel2 rounded-xl p-4 text-sm space-y-1">
            <p className="font-semibold">Vai ser montado</p>
            <ul className="text-fog text-[0.8125rem] space-y-0.5 list-disc pl-4">
              <li>Cliente {marca || "novo"} com contrato de R$ {Number(f.valor || 0).toLocaleString("pt-BR")}/mês e {m.onboarding.length} etapas de onboarding</li>
              <li>Perfil @{f.instagram.replace(/^@/, "") || slug(marca)} com nicho, objetivos e pilares ({m.pilares.join(", ")})</li>
              <li>Ficha de marca no Design ligada ao perfil</li>
              {m.loja && <li>Loja no E-commerce (plano do trimestre e ações)</li>}
              {m.site && <li>Site em Design › Páginas e sites</li>}
              <li>Pastas do cliente no seu Google Drive</li>
            </ul>
          </div>
          <div className="flex justify-between"><button className="btn btn-ghost" onClick={() => setStep(2)}>Voltar</button><button disabled={busy || !ok1} className="btn btn-mint" onClick={montar}>{busy ? "Montando…" : "Montar cliente"}</button></div>
        </div>
      )}

      {passos && (
        <div className="card p-5 max-w-2xl">
          <p className="font-display font-bold text-lg mb-3">{busy ? "Montando…" : fim ? `${marca} está pronto` : "Não terminou"}</p>
          <ul className="space-y-2">{passos.map((p, i) => (
            <li key={i} className="flex gap-3 text-sm"><span className={`w-5 h-5 rounded-full grid place-items-center shrink-0 mt-0.5 ${p.ok ? "bg-mint/15 text-mint" : "bg-danger/15 text-danger"}`}>{p.ok ? <A.check className="w-3 h-3" /> : "!"}</span><span><b>{p.t}</b>{p.d && <span className="block text-xs text-fog">{p.d}</span>}</span></li>
          ))}</ul>
          {fim && (
            <div className="mt-5 space-y-3">
              {fim.link && (
                <div className="bg-panel2 rounded-xl p-4 space-y-2">
                  <p className="text-sm font-semibold">Mande para o cliente</p>
                  <p className="text-xs text-fog whitespace-pre-wrap">{msgWhats}</p>
                  <div className="flex flex-wrap gap-2">
                    <CopyButton text={msgWhats} />
                    {f.phone.replace(/\D/g, "").length >= 10 && <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/55${f.phone.replace(/\D/g, "")}?text=${encodeURIComponent(msgWhats)}`}>Abrir no WhatsApp</a>}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Link href={`/agency/clientes/${fim.id}`} className="btn btn-mint">Abrir o cliente</Link>
                <Link href={`/creator/desempenho/${fim.perfil}?aba=marca`} className="btn btn-ghost">Ficha do perfil</Link>
                {fim.pasta && <a href={fim.pasta} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">Pasta no Drive</a>}
              </div>
            </div>
          )}
          {!busy && !fim && <button className="btn btn-ghost mt-4" onClick={() => setPassos(null)}>Voltar e corrigir</button>}
        </div>
      )}
    </>
  );
}
