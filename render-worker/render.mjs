#!/usr/bin/env node
/**
 * Renderiza um Reel a partir de um job (job.json), sem navegador aberto.
 * Uso: node render.mjs <job.json> <saida.mp4> [--quadros=N] [--procs=4]
 * Requer: ffmpeg no PATH e um Chrome/Chromium (CHROME_PATH, ou /usr/bin/google-chrome, ou o do Playwright).
 * Contrato do job: ver README.md.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith("--"));
const opt = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")));
if (pos.length < 2) { console.error("Uso: node render.mjs <job.json> <saida.mp4> [--quadros=N] [--procs=4]"); process.exit(2); }
const jobPath = path.resolve(pos[0]);
const saida = path.resolve(pos[1]);
const jobDir = path.dirname(jobPath);
const job = JSON.parse(fs.readFileSync(jobPath, "utf8"));
const FPS = job.fps || 30;
const PROCS = Number(opt.procs || Math.max(1, Math.min(4, os.cpus().length)));
const rel = (p) => (path.isAbsolute(p) ? p : path.join(jobDir, p));

function run(cmd, a) {
  const r = spawnSync(cmd, a, { stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) throw new Error(`${cmd} falhou (${r.status})`);
}

function validar(j) {
  const erros = [];
  if (!j.fonte) erros.push("fonte (vídeo bruto) ausente");
  if (!Array.isArray(j.trechos) || !j.trechos.length) erros.push("trechos vazios");
  (j.trechos || []).forEach((t, i) => { if (!(t.ate > t.de)) erros.push(`trecho ${i}: ate precisa ser maior que de`); });
  if (!j.marca?.cores) erros.push("marca.cores ausente");
  if (!j.fim) erros.push("fim (cartão final) ausente");
  return erros;
}
const erros = validar(job);
if (erros.length) { console.error("Job inválido:\n- " + erros.join("\n- ")); process.exit(2); }

const trabalho = await fsp.mkdtemp(path.join(os.tmpdir(), "reel-"));
const frames = path.join(trabalho, "frames");
const quadros = path.join(trabalho, "saida");
await fsp.mkdir(frames); await fsp.mkdir(quadros);

/* 1. Timeline do corte: cada trecho vira um segmento na saída (em quadros inteiros, para o áudio não escorregar) */
let qAcum = 0;
const segs = job.trechos.map((x) => {
  const nq = Math.max(1, Math.round((x.ate - x.de) * FPS));
  const s = { start: qAcum / FPS, end: (qAcum + nq) / FPS, de: x.de, ate: x.ate, nq, q0: qAcum };
  qAcum += nq; return s;
});
const body = qAcum / FPS;
const fonte = rel(job.fonte);
/* Vídeo de iPhone costuma ser HDR (HLG/PQ, BT.2020): sem mapear para SDR BT.709 a cor sai lavada */
const sonda = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_transfer", "-of", "default=nw=1:nk=1", fonte], { encoding: "utf8" }).stdout.trim();
const ehHDR = sonda === "arib-std-b67" || sonda === "smpte2084";
const paraSDR = ehHDR ? "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=pc,format=yuvj420p," : "";
if (ehHDR) console.log("bruto em HDR (" + sonda + "): mapeando para SDR BT.709");

/* 2. Quadros e áudio de cada trecho, um de cada vez (um filtro único com todos os trechos estoura a memória em vídeo HEVC) */
const falaWav = path.join(trabalho, "fala.wav");
const partes = [];
for (const [i, sg] of segs.entries()) {
  run("ffmpeg", ["-y", "-v", "error", "-ss", String(sg.de), "-i", fonte, "-frames:v", String(sg.nq), "-vf", `${paraSDR}fps=${FPS},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920`, "-q:v", "2", "-start_number", String(sg.q0 + 1), path.join(frames, "%05d.jpg")]);
  const wav = path.join(trabalho, `fala-${i}.wav`);
  run("ffmpeg", ["-y", "-v", "error", "-ss", String(sg.de), "-t", String(sg.nq / FPS), "-i", fonte, "-vn", "-af", `afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, sg.nq / FPS - 0.02)}:d=0.02,apad=whole_dur=${sg.nq / FPS}`, "-t", String(sg.nq / FPS), "-ar", "48000", "-ac", "2", wav]);
  partes.push(wav);
}
const lista = path.join(trabalho, "partes.txt");
await fsp.writeFile(lista, partes.map((w) => `file '${w}'`).join("\n"));
run("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lista, "-c", "copy", falaWav]);
const nFrames = fs.readdirSync(frames).length;

/* 3. data.json normalizado para a composição */
/* Janelas em que a logo de assinatura fica visível: o corpo do vídeo menos o gancho e os letterings do alto */
function janelasLivres(ini, fim, ocupadas) {
  const out = []; let cur = ini + 0.2;
  for (const [a, b] of [...ocupadas].sort((x, y) => x[0] - y[0])) {
    if (a - cur > 1) out.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (fim - 0.3 - cur > 1) out.push([cur, fim - 0.3]);
  return out;
}
const endDur = job.fim.duracao || 4.6;
const gancho = job.gancho ? { ...job.gancho, fim: job.gancho.fim || 2.9 } : null;
const viradas = job.viradas || segs.map((_, i) => i).filter((i) => i > 0 && i % 3 === 1);
const data = {
  fps: FPS, frames: nFrames, body, segs, viradas,
  marca: job.marca,
  gancho,
  logoJanelas: job.logoJanelas || janelasLivres(gancho?.fim || 0, body, (job.titulos || []).map((x) => [x.start, x.end])),
  titulos: job.titulos || [],
  telas: job.telas || [],
  sombra: job.sombra || [[0.05, Math.max(body - 0.3, 1)]],
  cartao: job.cartao || null,
  fim: { ...job.fim, duracao: endDur },
};
await fsp.writeFile(path.join(trabalho, "data.json"), JSON.stringify(data));

/* 4. Arquivos estáticos da composição */
await fsp.copyFile(path.join(AQUI, "template/composicao.html"), path.join(trabalho, "index.html"));
await fsp.copyFile(rel(job.marca.logo), path.join(trabalho, "logo.svg"));
const require_ = (await import("node:module")).createRequire(import.meta.url);
await fsp.copyFile(require_.resolve("gsap/dist/gsap.min.js"), path.join(trabalho, "gsap.min.js"));
let css = "";
for (const [pkg, fam, pesos] of [["playfair-display", "Playfair Display", [500, 600]], ["poppins", "Poppins", [500, 600, 700]]]) {
  const base = path.dirname(require_.resolve(`@fontsource/${pkg}/package.json`));
  for (const peso of pesos) for (const est of ["normal", "italic"]) {
    const nome = `${pkg}-latin-${peso}-${est}.woff2`;
    const f = path.join(base, "files", nome);
    if (!fs.existsSync(f)) continue;
    await fsp.copyFile(f, path.join(trabalho, nome));
    css += `@font-face{font-family:"${fam}";font-weight:${peso};font-style:${est};src:url("${nome}") format("woff2")}\n`;
  }
}
await fsp.writeFile(path.join(trabalho, "fonts.css"), css);

/* 5. Servidor estático local e render quadro a quadro */
const tipos = { ".html": "text/html", ".json": "application/json", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const srv = http.createServer((req, res) => {
  const f = path.join(trabalho, decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!f.startsWith(trabalho) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
  res.setHeader("content-type", tipos[path.extname(f)] || "application/octet-stream");
  fs.createReadStream(f).pipe(res);
}).listen(0, "127.0.0.1");
await new Promise((r) => srv.once("listening", r));
const porta = srv.address().port;

const chromePath = process.env.CHROME_PATH || (fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined);
const browser = await chromium.launch({ executablePath: chromePath, args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"] });
const total = Math.round((body + endDur) * FPS);
const limite = opt.quadros ? Math.min(Number(opt.quadros), total) : total;
let proximo = 0, feitos = 0;
const t0 = Date.now();
async function trabalhador() {
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { console.error("erro na página:", e.message); });
  await page.goto(`http://127.0.0.1:${porta}/index.html`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  while (true) {
    const i = proximo++;
    if (i >= limite) break;
    await page.evaluate((n) => window.__seek(n), i);
    await page.screenshot({ path: path.join(quadros, String(i + 1).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 92 });
    if (++feitos % 100 === 0) console.log(`quadros ${feitos}/${limite} (${Math.round((Date.now() - t0) / 1000)} s)`);
  }
  await ctx.close();
}
await Promise.all(Array.from({ length: PROCS }, trabalhador));
await browser.close(); srv.close();

/* 6. Áudio final: fala + efeitos da paleta da marca nos tempos do job */
const sons = (job.sons || []).filter((s) => fs.existsSync(rel(s.arquivo)));
const entradas = ["-i", falaWav, ...sons.flatMap((s) => ["-i", rel(s.arquivo)])];
const mix = [`[0:a]apad=whole_dur=${body + endDur}[fala]`,
  ...sons.map((s, i) => `[${i + 1}:a]adelay=${Math.round(s.at * 1000)}|${Math.round(s.at * 1000)},volume=${s.vol ?? 0.4}[s${i}]`),
  `[fala]${sons.map((_, i) => `[s${i}]`).join("")}amix=inputs=${sons.length + 1}:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5[aud]`].join(";");
const audio = path.join(trabalho, "final.m4a");
run("ffmpeg", ["-y", "-v", "error", ...entradas, "-filter_complex", mix, "-map", "[aud]", "-t", String(body + endDur), "-c:a", "aac", "-b:a", "192k", audio]);

/* 7. Montagem */
await fsp.mkdir(path.dirname(saida), { recursive: true });
run("ffmpeg", ["-y", "-v", "error", "-framerate", String(FPS), "-i", path.join(quadros, "%05d.jpg"), "-i", audio, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:a", "copy", "-shortest", "-movflags", "+faststart", saida]);
console.log(`ok: ${saida} (${limite} quadros, ${Math.round((Date.now() - t0) / 1000)} s de render)`);
if (!opt.manter) await fsp.rm(trabalho, { recursive: true, force: true }); else console.log("pasta de trabalho:", trabalho);
