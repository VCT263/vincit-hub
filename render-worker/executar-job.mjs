#!/usr/bin/env node
/**
 * Executa um job da fila av_render_jobs: baixa o bruto do Storage, renderiza e devolve o mp4.
 * Uso: node executar-job.mjs <job_id>   (env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const id = process.argv[2];
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!id || !URL_ || !KEY) { console.error("Uso: node executar-job.mjs <job_id> com SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY"); process.exit(2); }
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };
const AQUI = path.dirname(fileURLToPath(import.meta.url));

async function rest(metodo, caminho, corpo) {
  const r = await fetch(`${URL_}/rest/v1/${caminho}`, { method: metodo, headers: { ...H, "content-type": "application/json", prefer: "return=representation" }, body: corpo ? JSON.stringify(corpo) : undefined });
  if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status} ${await r.text()}`);
  return r.json();
}
const marcar = (campos) => rest("PATCH", `av_render_jobs?id=eq.${id}`, { ...campos, updated_at: new Date().toISOString() });

const [job] = await rest("GET", `av_render_jobs?id=eq.${id}&select=*`);
if (!job) { console.error("job não encontrado"); process.exit(1); }
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "job-"));
try {
  if (job.status === "pronto") { console.log("já está pronto"); process.exit(0); }
  await marcar({ status: "renderizando", error: null });
  if (!job.job?.trechos?.length) throw new Error("o job ainda não tem trechos: a escolha dos trechos pelo roteiro é a etapa 2");

  const src = path.join(tmp, "bruto" + (path.extname(job.source_name || "") || ".mp4"));
  const d = await fetch(`${URL_}/storage/v1/object/reels/${job.source_path.split("/").map(encodeURIComponent).join("/")}`, { headers: H });
  if (!d.ok) throw new Error(`download do bruto: ${d.status}`);
  await fs.writeFile(src, Buffer.from(await d.arrayBuffer()));

  const j = { ...job.job, fonte: src };
  if (j.marca?.logo_svg) { await fs.writeFile(path.join(tmp, "logo.svg"), j.marca.logo_svg); j.marca = { ...j.marca, logo: path.join(tmp, "logo.svg") }; }
  if (j.sons) j.sons = j.sons.map((s) => ({ ...s, arquivo: path.isAbsolute(s.arquivo) ? s.arquivo : path.resolve(AQUI, "..", s.arquivo) }));
  const jobFile = path.join(tmp, "job.json");
  await fs.writeFile(jobFile, JSON.stringify(j));
  const out = path.join(tmp, "reel.mp4");
  const r = spawnSync("node", [path.join(AQUI, "render.mjs"), jobFile, out], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("o render falhou (veja o log da execução)");

  const destino = `${job.owner_id}/render/${id}.mp4`;
  const up = await fetch(`${URL_}/storage/v1/object/reels/${destino}`, { method: "POST", headers: { ...H, "content-type": "video/mp4", "x-upsert": "true" }, body: await fs.readFile(out) });
  if (!up.ok) throw new Error(`envio do resultado: ${up.status} ${await up.text()}`);
  await marcar({ status: "pronto", result_path: destino });
  console.log("pronto:", destino);
} catch (e) {
  console.error(e.message);
  await marcar({ status: "erro", error: String(e.message).slice(0, 500) }).catch(() => {});
  process.exitCode = 1;
} finally {
  await fs.rm(tmp, { recursive: true, force: true });
}
