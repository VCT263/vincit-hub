#!/usr/bin/env node
/**
 * Executa um job da fila av_render_jobs: baixa o bruto, (se o job ainda não tem trechos) transcreve e monta o job
 * a partir do card e do kit, renderiza e devolve o mp4 ao Storage.
 * Uso: node executar-job.mjs <job_id>
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY; para transcrever: MODELO_ASR (pasta do modelo sherpa-onnx) e python3 com sherpa-onnx.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { briefingDoCard } from "./briefing-do-card.mjs";
import { logoDaMarca, marcaDoKit, sonsDoKit } from "./kit.mjs";

const id = process.argv[2];
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!id || !URL_ || !KEY) { console.error("Uso: node executar-job.mjs <job_id> com SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY"); process.exit(2); }
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ_PUBLIC = path.resolve(AQUI, "..", "public");

async function rest(metodo, caminho, corpo) {
  const r = await fetch(`${URL_}/rest/v1/${caminho}`, { method: metodo, headers: { ...H, "content-type": "application/json", prefer: "return=representation" }, body: corpo ? JSON.stringify(corpo) : undefined });
  if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status} ${await r.text()}`);
  return r.json();
}
const marcar = (campos) => rest("PATCH", `av_render_jobs?id=eq.${id}`, { ...campos, updated_at: new Date().toISOString() });
const rodar = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: "inherit" }); if (r.status !== 0) throw new Error(`${cmd} falhou`); };

const [job] = await rest("GET", `av_render_jobs?id=eq.${id}&select=*`);
if (!job) { console.error("job não encontrado"); process.exit(1); }
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "job-"));
try {
  if (job.status === "pronto") { console.log("já está pronto"); process.exit(0); }
  await marcar({ status: "renderizando", error: null });

  const src = path.join(tmp, "bruto" + (path.extname(job.source_name || "") || ".mp4"));
  const d = await fetch(`${URL_}/storage/v1/object/reels/${job.source_path.split("/").map(encodeURIComponent).join("/")}`, { headers: H });
  if (!d.ok) throw new Error(`download do bruto: ${d.status}`);
  await fs.writeFile(src, Buffer.from(await d.arrayBuffer()));

  let j = job.job;
  let relatorio = null;
  if (!j?.trechos?.length) {
    // Job sem trechos: monta a partir do card e do kit
    if (!job.content_id || !job.kit_id) throw new Error("o job precisa de card (content_id) e kit (kit_id) para ser montado sozinho");
    if (!process.env.MODELO_ASR) throw new Error("MODELO_ASR não definido: sem o modelo de transcrição não há como achar as tomadas");
    const [card] = await rest("GET", `content_ideas?id=eq.${job.content_id}&select=id,title,body,account_id,tech_brief`);
    const [kit] = await rest("GET", `av_style_kits?id=eq.${job.kit_id}&select=id,name,data`);
    if (!card || !kit) throw new Error("card ou kit não encontrado");
    const [marca] = await rest("GET", `design_projects?kind=eq.marca&archived_at=is.null&data->>perfil_id=eq.${card.account_id}&select=id,data&limit=1`);
    const logo = logoDaMarca(marca);
    if (!logo) throw new Error("a marca do perfil do card não tem logotipo no Design");

    const { briefing, numerosPermitidos, avisos } = briefingDoCard(card);
    if (!briefing.frases.length) throw new Error("o card não tem roteiro com falas (tabela Roteiro, coluna Fala)");
    if (!briefing.fim) throw new Error("o card não tem o cartão final (tech_brief.render.fim): sem ele o vídeo não fecha. " + avisos.map((a) => a.msg).join(" | "));
    const m = marcaDoKit(kit, logo);
    await fs.writeFile(path.join(tmp, "logo.svg"), m.logo_svg);
    const { sons, ignorados } = sonsDoKit(kit, briefing.sonsUso.length ? briefing.sonsUso : [{ acao: "etiqueta", at: "cartao" }, { acao: "cortina", at: "fim" }, { acao: "costura", at: "fimCostura" }], RAIZ_PUBLIC);
    if (ignorados.length) avisos.push({ nivel: "falta", msg: `a paleta do kit não tem os sons: ${ignorados.join(", ")}` });

    const wav = path.join(tmp, "bruto16k.wav");
    rodar("ffmpeg", ["-y", "-v", "error", "-i", src, "-vn", "-ar", "16000", "-ac", "1", wav]);
    rodar("python3", [path.join(AQUI, "transcrever.py"), wav, process.env.MODELO_ASR, path.join(tmp, "tk"), "15,25,30"]);
    const dur = Number(spawnSyncOut("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]));
    const briefingFinal = { ...briefing, numerosPermitidos, fonte: src, marca: { cores: m.cores, logo: path.join(tmp, "logo.svg") }, sons };
    await fs.writeFile(path.join(tmp, "briefing.json"), JSON.stringify(briefingFinal));
    rodar("node", [path.join(AQUI, "montar-job.mjs"), ["15", "25", "30"].map((n) => path.join(tmp, `tk-${n}.json`)).join(","), path.join(tmp, "briefing.json"), path.join(tmp, "job.json"), `--duracao=${dur}`]);
    j = JSON.parse(await fs.readFile(path.join(tmp, "job.json"), "utf8"));
    relatorio = JSON.parse(await fs.readFile(path.join(tmp, "relatorio.json"), "utf8"));
    relatorio.avisos = [...avisos, ...relatorio.avisos];
  }

  j = { ...j, fonte: src };
  const jobFile = path.join(tmp, "job-final.json");
  await fs.writeFile(jobFile, JSON.stringify(j));
  const out = path.join(tmp, "reel.mp4");
  rodar("node", [path.join(AQUI, "render.mjs"), jobFile, out]);

  const destino = `${job.owner_id}/render/${id}.mp4`;
  const up = await fetch(`${URL_}/storage/v1/object/reels/${destino}`, { method: "POST", headers: { ...H, "content-type": "video/mp4", "x-upsert": "true" }, body: await fs.readFile(out) });
  if (!up.ok) throw new Error(`envio do resultado: ${up.status} ${await up.text()}`);
  // o relatório (frases fora do corte, fatos errados, lacunas) fica no job para o Editor mostrar
  await marcar({ status: "pronto", result_path: destino, job: relatorio ? { ...(job.job || {}), relatorio } : job.job });
  console.log("pronto:", destino, relatorio ? `(${relatorio.avisos.length} aviso(s))` : "");
} catch (e) {
  console.error(e.message);
  await marcar({ status: "erro", error: String(e.message).slice(0, 500) }).catch(() => {});
  process.exitCode = 1;
} finally {
  await fs.rm(tmp, { recursive: true, force: true });
}

function spawnSyncOut(cmd, args) { return spawnSync(cmd, args, { encoding: "utf8" }).stdout.trim(); }
