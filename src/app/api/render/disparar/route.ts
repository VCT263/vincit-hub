import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/* Liga o render em servidor: dispara o workflow "Render do Reel" no GitHub Actions para o job.
   Precisa do segredo RENDER_GITHUB_TOKEN (token só com permissão de Actions neste repositório) no ambiente da Vercel.
   Sem ele, o job fica na fila e dá para rodar o workflow à mão. */
export async function POST(req: Request) {
  const { id } = await req.json().catch(() => ({}));
  if (!id) return NextResponse.json({ error: "id ausente" }, { status: 400 });
  const s = await createClient();
  const { data: u } = await s.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
  const { data: job } = await s.from("av_render_jobs").select("id,status").eq("id", id).maybeSingle(); // RLS: só o dono
  if (!job) return NextResponse.json({ error: "job não encontrado" }, { status: 404 });
  const token = process.env.RENDER_GITHUB_TOKEN;
  if (!token) return NextResponse.json({ disparado: false, motivo: "falta o segredo RENDER_GITHUB_TOKEN na Vercel" });
  const r = await fetch("https://api.github.com/repos/VCT263/vincit-hub/actions/workflows/render-reel.yml/dispatches", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" },
    body: JSON.stringify({ ref: "main", inputs: { job_id: String(job.id) } }),
  });
  if (!r.ok) return NextResponse.json({ disparado: false, motivo: `o GitHub recusou (${r.status})` });
  return NextResponse.json({ disparado: true });
}
