"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Job = { id: string; status: "aguardando" | "renderizando" | "pronto" | "erro"; source_name: string | null; result_path: string | null; error: string | null; created_at: string; job?: { relatorio?: { avisos?: { nivel: string; msg: string }[] } } | null };
const ROTULO: Record<Job["status"], string> = { aguardando: "Na fila", renderizando: "Renderizando", pronto: "Pronto", erro: "Erro" };

/** Envia o bruto para o servidor montar o Reel (render-worker/): sem navegador aberto e sem o chat a cada edição. */
export default function RenderServidor({ contentId, kitId }: { contentId?: string; kitId?: string }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const carregar = useCallback(async () => {
    const s = createClient();
    let q = s.from("av_render_jobs").select("id,status,source_name,result_path,error,created_at,job").order("created_at", { ascending: false }).limit(5);
    if (contentId) q = q.eq("content_id", contentId);
    const { data } = await q;
    setJobs((data as Job[]) || []);
  }, [contentId]);
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => {
    if (!jobs.some((j) => j.status === "aguardando" || j.status === "renderizando")) return;
    const iv = setInterval(carregar, 15000);
    return () => clearInterval(iv);
  }, [jobs, carregar]);

  async function enviar(file: File | undefined) {
    if (!file) return;
    setEnviando(true); setMsg(null);
    try {
      const s = createClient();
      const { data: u } = await s.auth.getUser();
      if (!u.user) throw new Error("Entre na sua conta para enviar.");
      const seguro = file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${u.user.id}/${Date.now()}-${seguro}`;
      const up = await s.storage.from("reels").upload(path, file, { contentType: file.type || "video/mp4", upsert: false });
      if (up.error) throw new Error(up.error.message.includes("exceeded") ? "O arquivo passou do limite de tamanho do Storage. Comprima o bruto ou peça para aumentar o limite." : up.error.message);
      const { data, error } = await s.from("av_render_jobs").insert({ source_path: path, source_name: file.name, content_id: contentId || null, kit_id: kitId || null }).select("id").single();
      if (error) throw new Error(error.message);
      const r = await fetch("/api/render/disparar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: data.id }) });
      const j = await r.json().catch(() => ({}));
      setMsg(j.disparado ? "Bruto enviado. O servidor começou a render." : "Bruto enviado e na fila. O servidor ainda não foi ligado: " + (j.motivo || "falta configurar o disparo") + ".");
      await carregar();
    } catch (e: any) { setMsg(e.message || "Não deu para enviar."); }
    setEnviando(false);
  }

  async function baixar(j: Job) {
    if (!j.result_path) return;
    const { data } = await createClient().storage.from("reels").createSignedUrl(j.result_path, 3600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  return (
    <div className="rounded-xl border border-line p-3 space-y-2">
      <p className="text-sm font-semibold">Montar no servidor</p>
      <p className="text-xs text-fog">Envie o bruto: o HUB renderiza o Reel no padrão da marca, sem este navegador aberto.</p>
      <label className={`block border border-dashed border-line rounded-xl p-3 text-center text-sm text-fog ${enviando ? "opacity-60" : "cursor-pointer hover:border-mint-dim"}`}>
        <input type="file" accept="video/*,.mov,.mp4" className="hidden" disabled={enviando} onChange={(e) => { enviar(e.target.files?.[0]); e.target.value = ""; }} />
        {enviando ? "Enviando o bruto…" : "Enviar bruto para o servidor"}
      </label>
      {msg && <p className="text-xs text-mint">{msg}</p>}
      {jobs.map((j) => (
        <div key={j.id} className="flex items-center gap-2 text-xs">
          <span className="truncate flex-1">{j.source_name || j.id.slice(0, 8)}</span>
          <span className={j.status === "erro" ? "text-red-400" : j.status === "pronto" ? "text-mint" : "text-fog"} title={j.error || undefined}>{ROTULO[j.status]}</span>
          {j.status === "pronto" && <button onClick={() => baixar(j)} className="chip">Baixar</button>}
        </div>
      ))}
      {jobs.filter((j) => j.job?.relatorio?.avisos?.length).slice(0, 1).map((j) => (
        <div key={"av" + j.id} className="rounded-lg border border-line p-2 space-y-1">
          <p className="text-xs font-semibold">O que conferir no último render</p>
          {j.job!.relatorio!.avisos!.map((a, i) => <p key={i} className="text-xs text-fog">• {a.msg}</p>)}
        </div>
      ))}
    </div>
  );
}
