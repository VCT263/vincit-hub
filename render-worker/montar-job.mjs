#!/usr/bin/env node
/**
 * Monta o job.json do render a partir da fala transcrita e do briefing do card.
 * Uso: node montar-job.mjs <tokens.json[,outro.json]> <briefing.json> <job.json> [--duracao=SEGUNDOS_DO_BRUTO]
 * Saída: job.json e relatorio.json (trechos escolhidos, avisos de fato e frases fora do corte) ao lado dele.
 */
import fs from "node:fs";
import path from "node:path";
import { juntarPalavras } from "./palavras.mjs";
import { escolherTrechos, numeroDe } from "./trechos.mjs";

const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith("--"));
const opt = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")));
if (pos.length < 3) { console.error("Uso: node montar-job.mjs <tokens.json[,outro.json]> <briefing.json> <job.json> [--duracao=N]"); process.exit(2); }
const tokensPaths = pos[0].split(",").map((p) => path.resolve(p)); // uma ou mais transcrições (tamanhos de bloco diferentes)
const [briefingPath, jobPath] = pos.slice(1).map((p) => path.resolve(p));
const B = JSON.parse(fs.readFileSync(briefingPath, "utf8"));
const passadas = tokensPaths.map((f) => juntarPalavras(JSON.parse(fs.readFileSync(f, "utf8")), opt.duracao ? Number(opt.duracao) : undefined));

const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9$%]/g, "");
const apelidos = B.apelidos || {};
const { trechos, avisos } = escolherTrechos(passadas, B.frases, { fatos: B.fatos, apelidos });
/* número dito que o card não autoriza: avisa (não tira do corte; quem tira é fato com contexto) */
if (B.numerosPermitidos) {
  const ok = new Set(B.numerosPermitidos);
  for (const t of trechos) for (const p of t.falado) {
    const n = /^(um|uma)$/i.test(p.w.replace(/[^\p{L}]/gu, "")) ? null : numeroDe(p.w); // "um" é artigo na maioria das falas
    if (n != null && !ok.has(n)) avisos.push({ frase: t.frase, nivel: "conferir", msg: `a fala diz ${p.w} e o card não tem esse número: "${B.frases[t.frase].slice(0, 60)}"` });
  }
}
if (!trechos.length) { console.error("Nenhum trecho escolhido.", JSON.stringify(avisos, null, 1)); process.exit(1); }

/* palavras na linha do tempo da saída; a grafia da marca entra aqui (ex.: "Isis" vira ISYS) */
let cursor = 0;
const saida = [];
const segs = trechos.map((t) => {
  const ini = cursor;
  for (const p of t.palavras) saida.push({ w: p.w, n: norm(p.w), t: +(ini + (p.s - t.de)).toFixed(2), e: +(ini + Math.min(p.e, t.ate) - t.de).toFixed(2), seg: ini });
  cursor += t.ate - t.de;
  return { start: ini, end: cursor };
});
const corpo = cursor;
const grafia = B.grafia || {};
for (const f of B.fusoes || []) {
  for (let i = 0; i + f.seq.length <= saida.length; i++) {
    if (f.seq.every((s, k) => saida[i + k].n === s)) { saida[i].w = f.texto; saida.splice(i + 1, f.seq.length - 1); }
  }
}
for (const p of saida) if (grafia[p.n]) p.w = grafia[p.n] + (/[,.?!]$/.test(p.w) ? p.w.slice(-1) : "");

function achar(ancora) {
  const seq = ancora.split(/\s+/).map((x) => norm(apelidos[norm(x)] || x));
  for (let i = 0; i + seq.length <= saida.length; i++) if (seq.every((s, k) => (apelidos[saida[i + k].n] || saida[i + k].n) === s)) return saida[i].t;
  return null;
}
const sem = (tipo, ancora) => avisos.push({ nivel: "elemento", msg: `${tipo} fora do vídeo: âncora "${ancora}" não está nos trechos escolhidos` });

/* legenda dinâmica: telas de até 5 palavras, quebra em pontuação ou pausa */
const destaques = new Set((B.destaques || []).map(norm));
const telas = [];
let tela = null;
const fecha = () => { if (tela) { const u = tela.palavras.at(-1); tela.end = +(Math.min(u._e + 0.3, corpo)).toFixed(2); tela.palavras.forEach((p) => delete p._e); telas.push(tela); tela = null; } };
saida.forEach((p, i) => {
  const ant = saida[i - 1];
  if (tela && (tela.palavras.length >= 5 || p.t - ant.e > 0.45 || p.seg !== ant.seg)) fecha();
  if (!tela) tela = { start: +Math.max(0, p.t - 0.05).toFixed(2), palavras: [] };
  tela.palavras.push({ t: p.w, at: p.t, hot: false, _e: p.e, _n: p.n });
  if (/[.?!]$/.test(p.w) && tela.palavras.length >= 2) fecha();
});
fecha();
for (const s of telas) { // no máximo 1 destaque por tela: a última palavra marcada
  const idx = s.palavras.map((p, i) => (destaques.has(p._n) ? i : -1)).filter((i) => i >= 0).pop();
  if (idx != null) s.palavras[idx].hot = true;
  s.palavras.forEach((p) => delete p._n);
}

/* elementos ancorados na fala */
const titulos = [];
for (const t of B.titulos || []) {
  const a = achar(t.ancora); if (a == null) { sem("título", t.ancora); continue; }
  const start = Math.max(0, +(a - 0.2).toFixed(2));
  titulos.push({ start, end: +Math.min(start + (t.duracao || 4), corpo).toFixed(2), partes: t.partes, regua: t.regua });
}
let cartao = null;
if (B.cartao) {
  const a0 = achar(B.cartao.ancora);
  if (a0 == null) sem("cartão", B.cartao.ancora);
  else {
    const itens = [];
    for (const it of B.cartao.itens) { const a = achar(it.ancora); if (a == null) sem(`item ${it.n}`, it.ancora); else itens.push({ n: it.n, texto: it.texto, sub: it.sub, at: +a.toFixed(2) }); }
    if (itens.length) cartao = { start: +Math.max(0, a0 - 0.6).toFixed(2), end: +Math.min(itens.at(-1).at + (B.cartao.duracaoFinal || 3.5), corpo).toFixed(2), kicker: B.cartao.kicker, itens };
  }
}
const fim = B.fim;
const mapaAt = { gancho: 0.1, cartao: cartao?.start, fim: corpo - 0.25, fimCostura: corpo + 0.1 };
const sons = (B.sons || []).map((s) => ({ arquivo: s.arquivo, vol: s.vol, at: typeof s.at === "number" ? s.at : s.ancora ? (achar(s.ancora) ?? -1) : mapaAt[s.at] ?? -1 })).filter((s) => s.at >= 0);

const gancho = B.gancho ? { ...B.gancho, fim: B.gancho.fim || 2.9 } : undefined;
const job = {
  fps: 30, fonte: B.fonte, trechos: trechos.map((t) => ({ de: t.de, ate: t.ate })),
  marca: B.marca, gancho, titulos, telas, cartao: cartao || undefined, fim, sons,
};
fs.writeFileSync(jobPath, JSON.stringify(job, null, 1));
const relatorio = {
  duracaoCorpo: +corpo.toFixed(1), trechos: trechos.map((t, i) => ({ frase: B.frases[t.frase], de: t.de, ate: t.ate, tomadas: t.tomadas, fala: t.falado.map((p) => p.w).join(" "), legenda: t.palavras.map((p) => p.w).join(" ") })),
  avisos,
};
fs.writeFileSync(path.join(path.dirname(jobPath), "relatorio.json"), JSON.stringify(relatorio, null, 1));
console.log(`job: ${trechos.length} trechos, ${corpo.toFixed(1)} s de corpo, ${telas.length} telas, ${avisos.length} aviso(s)`);
for (const a of avisos) console.log(`  [${a.nivel}] ${a.msg}`);
