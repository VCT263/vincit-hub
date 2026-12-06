"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { I } from "@/components/icons";
import { BRIEFING_JOB, CORTE_CAMPOS, ESTADOS_MUDANCA, FICHA_VENDA, TESTE, funcaoMetrica, medir, rodadasIncluidas, type Campo, type Mudanca, type Passagem, type TipoPassagem } from "@/lib/passagens";

/** Passagens do cliente: ficha da venda (B1), briefing do job (B2) e corte para aprovação (B6). */

const NOMES: Record<TipoPassagem, { l: string; sigla: string; novo: string }> = {
  venda: { l: "Ficha da venda", sigla: "B1", novo: "Nova ficha da venda" },
  briefing: { l: "Briefing do job", sigla: "B2", novo: "Novo briefing" },
  corte: { l: "Corte para aprovação", sigla: "B6", novo: "Novo corte" },
};
const dataBr = (d?: string) => (d ? new Date(d + "T12:00").toLocaleDateString("pt-BR") : "");

function Campos({ campos, dados, onChange }: { campos: Campo[]; dados: any; onChange: (k: string, v: any) => void }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {campos.map((c) => {
        const v = dados[c.k] ?? c.padrao ?? (c.tipo === "multi" ? [] : "");
        const largo = c.tipo === "longo" ? "sm:col-span-2" : "";
        return (
          <div key={c.k} className={largo}>
            <label className="label">{c.l}</label>
            {c.tipo === "longo" ? <textarea className="input" rows={3} value={v} onChange={(e) => onChange(c.k, e.target.value)} />
              : c.tipo === "select" ? <select className="input" value={v} onChange={(e) => onChange(c.k, e.target.value)}><option value="">Escolha</option>{c.opcoes!.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              : c.tipo === "multi" ? <div className="flex flex-wrap gap-2">{c.opcoes!.map(([k, l]) => { const on = (v as string[]).includes(k); return <button type="button" key={k} onClick={() => onChange(c.k, on ? (v as string[]).filter((x) => x !== k) : [...v, k])} className={`rounded-lg border px-2.5 py-1 text-sm ${on ? "border-mint bg-mint/5 text-mint" : "border-line text-fog"}`}>{l}</button>; })}</div>
              : <input className="input" type={c.tipo === "numero" ? "number" : c.tipo === "data" ? "date" : "text"} value={v} onChange={(e) => onChange(c.k, c.tipo === "numero" ? e.target.value : e.target.value)} />}
            {c.dica && <p className="text-[0.6875rem] text-fog mt-1">{c.dica}</p>}
          </div>
        );
      })}
    </div>
  );
}

export default function Passagens({ clientId, marca }: { clientId: string; marca: string }) {
  const [ps, setPs] = useState<Passagem[]>([]);
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const s = () => createClient();

  const load = useCallback(async () => {
    const { data, error } = await s().from("ag_passagens").select("*").eq("client_id", clientId).is("archived_at", null).order("created_at", { ascending: false });
    if (error) setMsg(error.message); else setPs((data || []) as Passagem[]);
  }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  const vendas = ps.filter((p) => p.tipo === "venda");
  const briefings = ps.filter((p) => p.tipo === "briefing");
  const cortes = ps.filter((p) => p.tipo === "corte");
  const med = useMemo(() => medir(ps), [ps]);
  const aberto = ps.find((p) => p.id === abertoId) || null;

  async function criar(tipo: TipoPassagem, extra: Partial<Passagem> = {}) {
    const base: any = { client_id: clientId, tipo, dados: {}, titulo: tipo === "venda" ? `Venda de ${marca}` : null, ...extra };
    if (tipo === "briefing") { const v = vendas[0]; if (v) { base.venda_id = v.id; base.dados = { aprovador: [v.dados?.aprovador_nome, v.dados?.aprovador_canal].filter(Boolean).join(" · "), prazo: v.dados?.prazo || "" }; } }
    if (tipo === "corte") {
      const doBrief = cortes.filter((c) => c.briefing_id === base.briefing_id);
      base.versao = doBrief.length + 1; base.rodada = Math.max(1, ...doBrief.map((c) => c.rodada || 1)); base.dados = { mudancas: [] };
    }
    const { data, error } = await s().from("ag_passagens").insert(base).select().single();
    if (error) return setMsg(error.message);
    await load(); setAbertoId(data.id);
  }
  async function salvar(id: string, v: Partial<Passagem>) {
    setPs((l) => l.map((p) => (p.id === id ? { ...p, ...v } as Passagem : p)));
    const { error } = await s().from("ag_passagens").update({ ...v, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) setMsg(error.message);
  }
  async function arquivar(id: string) {
    if (!confirm("Tirar esta passagem da lista? Ela fica guardada no banco.")) return;
    await s().from("ag_passagens").update({ archived_at: new Date().toISOString() }).eq("id", id); setAbertoId(null); load();
  }

  const Lista = ({ tipo, itens }: { tipo: TipoPassagem; itens: Passagem[] }) => (
    <section className="card p-4 space-y-2">
      <div className="flex items-center gap-2"><h3 className="font-display font-bold flex-1">{NOMES[tipo].l} <span className="text-fog font-normal text-xs">{NOMES[tipo].sigla}</span></h3>
        {tipo !== "corte" && <button className="btn btn-ghost btn-sm" onClick={() => criar(tipo)}><I.plus className="w-4 h-4" />Nova</button>}</div>
      {!itens.length && <p className="text-sm text-fog">{tipo === "venda" ? "Preencha no dia do fechamento." : tipo === "briefing" ? "Uma página por entrega." : "Crie o corte de dentro do briefing da entrega."}</p>}
      {itens.map((p) => (
        <button key={p.id} onClick={() => setAbertoId(p.id)} className={`w-full text-left rounded-lg border px-3 py-2 text-sm ${abertoId === p.id ? "border-mint" : "border-line hover:border-slate"}`}>
          {tipo === "corte" ? `v${p.versao} · rodada ${p.rodada}` : p.titulo || "Sem título"}
          <span className="block text-[0.6875rem] text-fog">{dataBr(p.updated_at.slice(0, 10))}</span>
        </button>
      ))}
    </section>
  );

  return (
    <div className="space-y-5">
      {msg && <p className="card p-3 text-sm flex justify-between gap-3 break-all">{msg}<button onClick={() => setMsg(null)}>×</button></p>}
      <p className="text-sm text-fog max-w-3xl">Os três papéis que passam o trabalho adiante: a venda para a entrega, o atendimento para a criação e a criação para o cliente. Teste de 4 semanas ({dataBr(TESTE.inicio)} a {dataBr(TESTE.fim)}): conta as rodadas de ajuste por entrega e quantas vezes o cliente repetiu o que já tinha dito na venda.</p>

      <div className="card p-4 grid sm:grid-cols-3 gap-3 text-sm">
        <div><p className="label !mb-0">Entregas com corte</p><p className="font-display text-xl font-bold">{med.entregas.filter((e) => e.cortes > 0).length}</p></div>
        <div><p className="label !mb-0">Média de rodadas por entrega</p><p className="font-display text-xl font-bold">{med.mediaRodadas === null ? "sem dado" : med.mediaRodadas.toFixed(1).replace(".", ",")}</p></div>
        <div><p className="label !mb-0">Vezes que o cliente repetiu informação</p><p className="font-display text-xl font-bold">{med.repeticoes}</p></div>
        {med.entregas.some((e) => e.extras > 0) && <p className="sm:col-span-3 text-danger">Passaram das rodadas combinadas: {med.entregas.filter((e) => e.extras > 0).map((e) => `${e.titulo} (${e.rodada} de ${e.incluidas})`).join(", ")}. Pedido fora das rodadas é cobrado à parte.</p>}
      </div>

      <div className="grid lg:grid-cols-[17.5rem_1fr] gap-4 items-start">
        <aside className="space-y-4">
          <Lista tipo="venda" itens={vendas} />
          <Lista tipo="briefing" itens={briefings} />
          <Lista tipo="corte" itens={cortes} />
        </aside>
        {!aberto ? <p className="text-sm text-fog">Escolha uma passagem ou crie a ficha da venda.</p> : (
          <div className="card p-5 space-y-4" key={aberto.id}>
            <div className="flex items-center gap-2"><span className="chip text-[0.625rem]">{NOMES[aberto.tipo].sigla}</span><h3 className="font-display font-bold flex-1">{aberto.tipo === "corte" ? `Corte v${aberto.versao}` : NOMES[aberto.tipo].l}</h3>
              <button className="text-fog hover:text-danger" title="Tirar da lista" onClick={() => arquivar(aberto.id)}><I.trash className="w-4 h-4" /></button></div>
            {aberto.tipo !== "corte" && <div><label className="label">Título</label><input className="input" defaultValue={aberto.titulo || ""} onBlur={(e) => e.target.value !== (aberto.titulo || "") && salvar(aberto.id, { titulo: e.target.value || null })} /></div>}
            {aberto.tipo === "venda" && <Form p={aberto} campos={FICHA_VENDA} salvar={salvar} />}
            {aberto.tipo === "briefing" && <Briefing p={aberto} vendas={vendas} cortes={cortes.filter((c) => c.briefing_id === aberto.id)} salvar={salvar} novoCorte={() => criar("corte", { briefing_id: aberto.id, venda_id: aberto.venda_id })} />}
            {aberto.tipo === "corte" && <Corte p={aberto} briefing={briefings.find((b) => b.id === aberto.briefing_id)} vendas={vendas} salvar={salvar} />}
            {aberto.tipo !== "corte" && (
              <div className="flex items-center gap-3 border-t border-line pt-3 text-sm">
                <span className="flex-1 text-fog">O cliente repetiu algo que já tinha dito na venda?</span>
                <span className="font-display font-bold">{aberto.repeticoes}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => salvar(aberto.id, { repeticoes: aberto.repeticoes + 1 })}>+1</button>
                <button className="btn btn-ghost btn-sm" disabled={!aberto.repeticoes} onClick={() => salvar(aberto.id, { repeticoes: aberto.repeticoes - 1 })}>−1</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** campos que gravam a cada alteração */
function Form({ p, campos, salvar }: { p: Passagem; campos: Campo[]; salvar: (id: string, v: Partial<Passagem>) => void }) {
  const [d, setD] = useState<any>(p.dados || {});
  const mudar = (k: string, v: any) => { const n = { ...d, [k]: v }; setD(n); salvar(p.id, { dados: n }); };
  return <Campos campos={campos} dados={d} onChange={mudar} />;
}

function Briefing({ p, vendas, cortes, salvar, novoCorte }: { p: Passagem; vendas: Passagem[]; cortes: Passagem[]; salvar: (id: string, v: Partial<Passagem>) => void; novoCorte: () => void }) {
  const venda = vendas.find((v) => v.id === p.venda_id);
  const metrica = funcaoMetrica(p.dados?.funcao);
  return (
    <div className="space-y-4">
      <div><label className="label">Ficha da venda</label>
        <select className="input" value={p.venda_id || ""} onChange={(e) => salvar(p.id, { venda_id: e.target.value || null })}><option value="">Sem ficha ligada</option>{vendas.map((v) => <option key={v.id} value={v.id}>{v.titulo}</option>)}</select></div>
      {venda && (
        <div className="bg-panel2 rounded-xl p-3 text-sm space-y-1">
          <p className="font-semibold">Da venda</p>
          {venda.dados?.resultado && <p><span className="text-fog">Resultado:</span> {venda.dados.resultado}</p>}
          {venda.dados?.fora_escopo && <p><span className="text-fog">Fora do escopo:</span> {venda.dados.fora_escopo}</p>}
          <p><span className="text-fog">Rodadas incluídas:</span> {rodadasIncluidas(venda)}</p>
        </div>
      )}
      <Form p={p} campos={BRIEFING_JOB} salvar={salvar} />
      {metrica && <p className="text-[0.6875rem] text-fog">Esta peça se mede por: {metrica}.</p>}
      <p className="text-[0.6875rem] text-fog">Kit da marca do cliente: <a className="text-mint" href="/design/marcas">Design › Marcas</a>.</p>
      <div className="border-t border-line pt-3 flex items-center gap-2"><p className="text-sm flex-1">{cortes.length ? `${cortes.length} corte(s) enviados` : "Nenhum corte ainda"}</p><button className="btn btn-mint btn-sm" onClick={novoCorte}>Novo corte desta entrega</button></div>
    </div>
  );
}

function Corte({ p, briefing, vendas, salvar }: { p: Passagem; briefing?: Passagem; vendas: Passagem[]; salvar: (id: string, v: Partial<Passagem>) => void }) {
  const [d, setD] = useState<any>(p.dados || {});
  const n = rodadasIncluidas(vendas.find((v) => v.id === (p.venda_id || briefing?.venda_id)));
  const mud: Mudanca[] = d.mudancas || [];
  const grava = (nd: any) => { setD(nd); salvar(p.id, { dados: nd }); };
  const setM = (i: number, v: Partial<Mudanca>) => grava({ ...d, mudancas: mud.map((m, j) => (j === i ? { ...m, ...v } : m)) });
  const fora = (p.rodada || 1) > n;
  return (
    <div className="space-y-4">
      <p className="text-sm text-fog">Entrega: {briefing?.titulo || "sem briefing"}</p>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Versão</label><input type="number" min={1} className="input" value={p.versao ?? 1} onChange={(e) => salvar(p.id, { versao: Number(e.target.value) || 1 })} /></div>
        <div><label className="label">Rodada (de {n}, vem da ficha da venda)</label><input type="number" min={1} className="input" value={p.rodada ?? 1} onChange={(e) => salvar(p.id, { rodada: Number(e.target.value) || 1 })} /></div>
      </div>
      {fora && <p className="card p-3 text-sm text-danger">Esta rodada passa das {n} incluídas. Avise o cliente antes de mexer: o que vem daqui é cobrado à parte.</p>}
      <Campos campos={CORTE_CAMPOS} dados={d} onChange={(k, v) => grava({ ...d, [k]: v })} />
      <div className="space-y-2">
        <p className="label !mb-0">Mudanças pedidas</p>
        {mud.map((m, i) => (
          <div key={i} className="bg-panel2 rounded-xl p-2.5 space-y-2">
            <div className="flex gap-2">
              <input className="input min-w-0" placeholder="O que o cliente pediu" value={m.texto} onChange={(e) => setM(i, { texto: e.target.value })} />
              <select className="input !w-32 shrink-0" value={m.estado} onChange={(e) => setM(i, { estado: e.target.value })}>{ESTADOS_MUDANCA.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <button className="text-fog hover:text-danger shrink-0" onClick={() => grava({ ...d, mudancas: mud.filter((_, j) => j !== i) })}><I.trash className="w-4 h-4" /></button>
            </div>
            {m.estado === "recusada" && <input className="input" placeholder="Por que foi recusada" value={m.motivo || ""} onChange={(e) => setM(i, { motivo: e.target.value })} />}
          </div>
        ))}
        <button className="btn btn-ghost btn-sm" onClick={() => grava({ ...d, mudancas: [...mud, { texto: "", estado: "pedida" }] })}><I.plus className="w-4 h-4" />Mudança</button>
      </div>
      <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" className="accent-[var(--color-mint)] w-4 h-4" checked={!!d.confirmada} onChange={(e) => grava({ ...d, confirmada: e.target.checked })} />Lista confirmada com o cliente antes de mexer</label>
    </div>
  );
}
