/* Peças de moda e varejo (29/11). Layouts com foto que as marcas de moda usam no feed:
   capa editorial (foto inteira), moldura de revista, foto + texto lado a lado, grade de looks
   e ficha da peça (nome, tecido, tamanhos e preço da loja). Genérico: serve a qualquer marca
   de moda; cores, letras e logo vêm do Kit da marca.
   Cada foto pode ser enquadrada (ponto e zoom) e editada (estilo do editor de fotos + luz,
   contraste, temperatura e saturação), tudo no navegador, sem custo. */
import { fontDef } from "./fonts";
import { drawSlide, loadImg, monoSvg, readableOn, svgUrl, type Kit, type Slide } from "./design";
import { ESTILOS, analisar, aplicar, autoCorrecao, combinar, lerImagem } from "./foto/engine";

export const MODA_LAYOUTS = ["editorial", "moldura", "dividido", "grade", "ficha"] as const;
export type ModaLayout = (typeof MODA_LAYOUTS)[number];
export const isModa = (l: string): l is ModaLayout => (MODA_LAYOUTS as readonly string[]).includes(l);

/** quantas fotos cada layout usa (a grade aceita de 2 a 4) */
export const fotosDo = (s: Slide) => (s.layout === "grade" ? Math.min(4, Math.max(2, s.imgs?.length || 3)) : isModa(s.layout) ? 1 : s.bg === "imagem" ? 1 : 0);
/** lista de fotos da página, já no tamanho do layout ("" = espaço vazio) */
export const fotosDa = (s: Slide) => { const n = fotosDo(s); const base = s.imgs?.length ? s.imgs : s.img ? [s.img] : []; return Array.from({ length: n }, (_, i) => base[i] || ""); };

export const ESTILOS_FOTO = [{ id: "", nome: "Original" }, ...ESTILOS.map((e) => ({ id: e.id, nome: e.nome }))];

/* ───── foto editada (com cache: a prévia redesenha a cada letra digitada) ───── */
const cache = new Map<string, Promise<CanvasImageSource>>();
function fotoPronta(src: string, f: Slide["foto"]): Promise<CanvasImageSource> {
  const temEdicao = !!f && (!!f.estilo || !!f.luz || !!f.contraste || !!f.temperatura || !!f.saturacao);
  const key = temEdicao ? `${src}|${f!.estilo}|${f!.intensidade}|${f!.luz}|${f!.contraste}|${f!.temperatura}|${f!.saturacao}|${f!.manterCor}` : src;
  if (!cache.has(key)) {
    if (cache.size > 40) cache.delete(cache.keys().next().value!);
    cache.set(key, loadImg(src).then((img) => {
      if (!temEdicao) return img;
      const d = lerImagem(img, 1600);
      const est = ESTILOS.find((e) => e.id === f!.estilo);
      const a = combinar(est ? autoCorrecao(analisar(d.data)) : null, est?.ajustes || null, f!.intensidade ?? 100,
        { exposicao: f!.luz || 0, contraste: f!.contraste || 0, temperatura: f!.temperatura || 0, saturacao: f!.saturacao || 0 });
      aplicar(d, a, { manterCor: f!.manterCor ?? true });
      const c = document.createElement("canvas"); c.width = d.width; c.height = d.height; c.getContext("2d")!.putImageData(d, 0, 0);
      return c;
    }).catch((e) => { cache.delete(key); throw e; }));
  }
  return cache.get(key)!;
}

/** desenha a foto cobrindo o retângulo, com ponto de foco (0..1) e zoom (1..3) */
async function foto(ctx: CanvasRenderingContext2D, s: Slide, i: number, x: number, y: number, w: number, h: number, vazio: string) {
  const src = fotosDa(s)[i];
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  try {
    if (!src) throw 0;
    const img: any = await fotoPronta(src, s.foto);
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const cr = s.crop?.[i] || {};
    const z = Math.max(1, Math.min(3, cr.zoom || 1));
    const r = Math.max(w / iw, h / ih) * z, dw = iw * r, dh = ih * r;
    const fx = cr.x ?? .5, fy = cr.y ?? .5;
    ctx.drawImage(img, x + (w - dw) * fx, y + (h - dh) * fy, dw, dh);
  } catch {
    // espaço de foto vazio: mostra onde vai a foto (não sai no PNG final se a pessoa preencher)
    ctx.fillStyle = vazio; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = readableOn(vazio); ctx.globalAlpha = .45; ctx.font = `600 ${Math.max(18, w * .045)}px sans-serif`; ctx.textAlign = "center";
    ctx.fillText(`Foto ${i + 1}`, x + w / 2, y + h / 2); ctx.textAlign = "left"; ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/* ───── texto com *palavra* em destaque (regra comum de marca de moda: uma palavra na cor da marca) ───── */
type Tok = { t: string; a: boolean };
function tokens(text: string): Tok[][] {
  return text.split("\n").map((para) => {
    const out: Tok[] = []; let on = false;
    for (const part of para.split(/(\*)/)) { if (part === "*") { on = !on; continue; } for (const w of part.split(/\s+/).filter(Boolean)) out.push({ t: w, a: on }); }
    return out;
  });
}
function linhas(ctx: CanvasRenderingContext2D, text: string, maxW: number, font: (a: boolean) => string) {
  const out: Tok[][] = [];
  const wd = (l: Tok[]) => l.reduce((s, k, i) => { ctx.font = font(k.a); return s + ctx.measureText((i ? " " : "") + k.t).width; }, 0);
  for (const para of tokens(text)) { let l: Tok[] = []; for (const k of para) { if (l.length && wd([...l, k]) > maxW) { out.push(l); l = [k]; } else l.push(k); } out.push(l); }
  return { out, wd };
}
/** escreve um título com destaque; devolve a altura usada */
function titulo(ctx: CanvasRenderingContext2D, kit: Kit, text: string, x: number, y: number, maxW: number, size: number, fg: string, ac: string, align: "left" | "center" = "left", maxLinhas = 4) {
  const it = fontDef(kit.title)?.it;
  const font = (a: boolean) => `${a && it ? "italic " : ""}${kit.tw} ${size}px "${kit.title}"`;
  let { out, wd } = linhas(ctx, text || "", maxW, font);
  // título longo demais: diminui a letra até caber
  let s = size;
  while (out.length > maxLinhas && s > size * .55) { s *= .9; const f2 = (a: boolean) => `${a && it ? "italic " : ""}${kit.tw} ${s}px "${kit.title}"`; ({ out, wd } = linhas(ctx, text || "", maxW, f2)); }
  const fnt = (a: boolean) => `${a && it ? "italic " : ""}${kit.tw} ${s}px "${kit.title}"`;
  let yy = y;
  for (const l of out) {
    yy += s * .98;
    let xx = align === "center" ? x + (maxW - wd(l)) / 2 : x;
    l.forEach((k, i) => { ctx.font = fnt(k.a); ctx.fillStyle = k.a ? ac : fg; const t = (i ? " " : "") + k.t; ctx.fillText(t, xx, yy); xx += ctx.measureText(t).width; });
    yy += s * .1;
  }
  return { h: yy - y, size: s };
}
export const alturaTitulo = (ctx: CanvasRenderingContext2D, kit: Kit, text: string, maxW: number, size: number, maxLinhas = 4) => {
  const it = fontDef(kit.title)?.it;
  let s = size, font = (a: boolean) => `${a && it ? "italic " : ""}${kit.tw} ${s}px "${kit.title}"`;
  let n = linhas(ctx, text || "", maxW, font).out.length;
  while (n > maxLinhas && s > size * .55) { s *= .9; font = (a: boolean) => `${a && it ? "italic " : ""}${kit.tw} ${s}px "${kit.title}"`; n = linhas(ctx, text || "", maxW, font).out.length; }
  return n * s * 1.08;
};

function corpo(ctx: CanvasRenderingContext2D, kit: Kit, text: string, x: number, y: number, maxW: number, size: number, fg: string, align: "left" | "center" = "left", alpha = .85) {
  if (!text) return 0;
  ctx.font = `400 ${size}px "${kit.body}"`; ctx.fillStyle = fg; ctx.globalAlpha = alpha;
  const out: string[] = [];
  for (const para of text.split("\n")) { let l = ""; for (const w of para.split(/\s+/)) { const t = l ? l + " " + w : w; if (ctx.measureText(t).width > maxW && l) { out.push(l); l = w; } else l = t; } out.push(l); }
  let yy = y;
  for (const l of out) { yy += size * 1.38; ctx.fillText(l, align === "center" ? x + (maxW - ctx.measureText(l).width) / 2 : x, yy); }
  ctx.globalAlpha = 1;
  return yy - y;
}
const alturaCorpo = (ctx: CanvasRenderingContext2D, kit: Kit, text: string, maxW: number, size: number) => {
  if (!text) return 0; ctx.font = `400 ${size}px "${kit.body}"`; let n = 0;
  for (const para of text.split("\n")) { let l = ""; n++; for (const w of para.split(/\s+/)) { const t = l ? l + " " + w : w; if (ctx.measureText(t).width > maxW && l) { n++; l = w; } else l = t; } }
  return n * size * 1.38;
};

/** chamada pequena: em letra de gesto (manuscrita) quando a marca tem uma, senão caixa alta espaçada */
function chamada(ctx: CanvasRenderingContext2D, kit: Kit, text: string | undefined, x: number, y: number, W: number, cor: string, align: "left" | "center" = "left", gesto = false) {
  if (!text) return 0;
  ctx.fillStyle = cor;
  if (gesto && kit.accent) {
    const s = W * .11; ctx.font = `400 ${s}px "${kit.accent}"`;
    const w = ctx.measureText(text).width; ctx.fillText(text, align === "center" ? x - w / 2 : x, y + s * .8); return s * 1.05;
  }
  const s = W * .026; ctx.font = `600 ${s}px "${kit.body}"`;
  const t = text.toUpperCase().split("").join(" ");
  const w = ctx.measureText(t).width; ctx.fillText(t, align === "center" ? x - w / 2 : x, y + s); return s * 2.2;
}

async function logo(ctx: CanvasRenderingContext2D, kit: Kit, x: number, y: number, h: number, cor: string, align: "left" | "center" | "right" = "left") {
  if (kit.logo) {
    try { const lg = await loadImg(kit.logoSvg ? svgUrl(monoSvg(kit.logoSvg, cor)) : kit.logo); const lw = Math.min(h * 6, (lg.width / lg.height) * h); ctx.drawImage(lg, align === "center" ? x - lw / 2 : align === "right" ? x - lw : x, y, lw, h); return; } catch {}
  }
  if (kit.name) { ctx.fillStyle = cor; ctx.font = `${kit.tw} ${h * .9}px "${kit.title}"`; const w = ctx.measureText(kit.name).width; ctx.fillText(kit.name, align === "center" ? x - w / 2 : align === "right" ? x - w : x, y + h * .85); }
}
function paginas(ctx: CanvasRenderingContext2D, kit: Kit, n: number, total: number, x: number, y: number, W: number, cor: string) {
  if (total < 2) return;
  ctx.fillStyle = cor; ctx.globalAlpha = .6; ctx.font = `500 ${W * .024}px "${kit.body}"`; const t = `${n}/${total}`; ctx.fillText(t, x - ctx.measureText(t).width, y); ctx.globalAlpha = 1;
}

const painel = (s: Slide, C: Record<string, string>) => (s.bg === "primaria" ? C["Primária"] : s.bg === "escuro" ? C["Escuro"] : s.bg === "destaque" ? C["Destaque"] : C["Claro"]);
/** cor do destaque que se lê sobre o fundo (Primária, ou a cor que contrasta mais) */
function destaque(bg: string, C: Record<string, string>, fg: string) {
  const op = [C["Primária"], C["Destaque"], C["Apoio"]].filter(Boolean);
  const lumDiff = (a: string, b: string) => { const h = (x: string) => parseInt(x.slice(1), 16); const L = (n: number) => ((n >> 16) & 255) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11; return Math.abs(L(h(a)) - L(h(b))); };
  return op.find((c) => c.toLowerCase() !== bg.toLowerCase() && lumDiff(c, bg) > 60) || fg;
}

/** desenha uma página de moda no canvas */
export async function drawModa(cv: HTMLCanvasElement, s: Slide, kit: Kit, size: { w: number; h: number }, n: number, total: number) {
  cv.width = size.w; cv.height = size.h;
  const ctx = cv.getContext("2d")!; const W = size.w, H = size.h, P = W * .07;
  const C = kit.colors; ctx.textBaseline = "alphabetic";
  const bg = painel(s, C); const fg = readableOn(bg); const ac = destaque(bg, C, fg);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const vazio = fg === "#ffffff" ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.08)";
  const story = H / W > 1.6;

  if (s.layout === "editorial") {
    // foto inteira, logo no alto ao centro, título grande embaixo
    await foto(ctx, s, 0, 0, 0, W, H, C["Escuro"]);
    const g = ctx.createLinearGradient(0, H * .42, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.62)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const gt = ctx.createLinearGradient(0, 0, 0, H * .16); gt.addColorStop(0, "rgba(0,0,0,.28)"); gt.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = gt; ctx.fillRect(0, 0, W, H * .16);
    await logo(ctx, kit, W / 2, P * .8, W * .05, "#ffffff", "center");
    const maxW = W - P * 2, tS = W * (story ? .12 : .115);
    const bS = W * .034, bH = alturaCorpo(ctx, kit, s.body || "", maxW, bS);
    const tH = alturaTitulo(ctx, kit, s.title, maxW, tS, 3);
    const kH = s.kicker ? (kit.accent ? W * .116 : W * .058) : 0;
    let y = H - P * (story ? 2.6 : 1.5) - bH - tH - kH;
    y += chamada(ctx, kit, s.kicker, P, y, W, "#ffffff", "left", true);
    y += titulo(ctx, kit, s.title, P, y, maxW, tS, "#ffffff", "#ffffff", "left", 3).h;
    corpo(ctx, kit, s.body || "", P, y + W * .01, maxW, bS, "#ffffff", "left", .9);
    paginas(ctx, kit, n, total, W - P, P * .8 + W * .04, W, "#ffffff");
    return;
  }

  if (s.layout === "moldura") {
    // foto com margem (passe-partout de revista) e o texto centralizado embaixo
    const m = P * .85, maxW = W - P * 2;
    const tS = W * .075, bS = W * .03;
    const tH = alturaTitulo(ctx, kit, s.title, maxW, tS, 2), bH = alturaCorpo(ctx, kit, s.body || "", maxW, bS);
    const kH = s.kicker ? W * .058 : 0;
    const textoH = kH + tH + (bH ? bH + W * .01 : 0);
    const fotoH = H - m - P * 1.9 - textoH - W * .04;
    await foto(ctx, s, 0, m, m, W - m * 2, fotoH, vazio);
    let y = m + fotoH + W * .045;
    y += chamada(ctx, kit, s.kicker, W / 2, y, W, ac, "center");
    y += titulo(ctx, kit, s.title, P, y, maxW, tS, fg, ac, "center", 2).h;
    corpo(ctx, kit, s.body || "", P, y, maxW, bS, fg, "center");
    await logo(ctx, kit, m, H - P * .62 - W * .032, W * .032, fg, "left");
    paginas(ctx, kit, n, total, W - m, H - P * .62, W, fg);
    return;
  }

  if (s.layout === "dividido") {
    // foto de um lado, texto do outro (no stories: foto em cima)
    if (story) {
      const fh = H * .58; await foto(ctx, s, 0, 0, 0, W, fh, vazio);
      let y = fh + P; const maxW = W - P * 2;
      y += chamada(ctx, kit, s.kicker, P, y, W, ac);
      y += titulo(ctx, kit, s.title, P, y, maxW, W * .085, fg, ac, "left", 3).h + W * .01;
      corpo(ctx, kit, s.body || "", P, y, maxW, W * .034, fg);
    } else {
      const fw = W * .54; await foto(ctx, s, 0, 0, 0, fw, H, vazio);
      const x = fw + P * .8, maxW = W - x - P * .8;
      const tS = W * .062, bS = W * .028;
      const tH = alturaTitulo(ctx, kit, s.title, maxW, tS, 4), bH = alturaCorpo(ctx, kit, s.body || "", maxW, bS);
      let y = (H - (s.kicker ? W * .058 : 0) - tH - bH - W * .02) / 2;
      y += chamada(ctx, kit, s.kicker, x, y, W, ac);
      y += titulo(ctx, kit, s.title, x, y, maxW, tS, fg, ac, "left", 4).h + W * .02;
      corpo(ctx, kit, s.body || "", x, y, maxW, bS, fg);
    }
    await logo(ctx, kit, W - P * .8, H - P * .62 - W * .03, W * .03, fg, "right");
    paginas(ctx, kit, n, total, story ? W - P : W * .54 - P * .5, story ? P : H - P * .62, W, story ? "#ffffff" : "#ffffff");
    return;
  }

  if (s.layout === "grade") {
    // 2, 3 ou 4 fotos com fio fino entre elas e uma faixa de título
    const k = fotosDo(s), g = W * .012;
    const tS = W * .07, maxW = W - P * 2;
    const temTexto = !!(s.title || s.kicker);
    const faixa = temTexto ? (s.kicker ? W * .058 : 0) + alturaTitulo(ctx, kit, s.title, maxW, tS, 2) + P * 1.5 : 0;
    const gx = g, gy = g, gw = W - g * 2, gh = H - faixa - g * (temTexto ? 1 : 2);
    const boxes: [number, number, number, number][] =
      k === 2 ? [[gx, gy, (gw - g) / 2, gh], [gx + (gw + g) / 2, gy, (gw - g) / 2, gh]]
      : k === 3 ? [[gx, gy, gw * .6 - g / 2, gh], [gx + gw * .6 + g / 2, gy, gw * .4 - g / 2, (gh - g) / 2], [gx + gw * .6 + g / 2, gy + (gh + g) / 2, gw * .4 - g / 2, (gh - g) / 2]]
      : [[gx, gy, (gw - g) / 2, (gh - g) / 2], [gx + (gw + g) / 2, gy, (gw - g) / 2, (gh - g) / 2], [gx, gy + (gh + g) / 2, (gw - g) / 2, (gh - g) / 2], [gx + (gw + g) / 2, gy + (gh + g) / 2, (gw - g) / 2, (gh - g) / 2]];
    for (let i = 0; i < boxes.length; i++) await foto(ctx, s, i, ...boxes[i], vazio);
    if (temTexto) {
      let y = H - faixa + P * .45;
      y += chamada(ctx, kit, s.kicker, W / 2, y, W, ac, "center");
      titulo(ctx, kit, s.title, P, y, maxW, tS, fg, ac, "center", 2);
      await logo(ctx, kit, P * .6, H - P * .5 - W * .026, W * .026, fg, "left");
      paginas(ctx, kit, n, total, W - P * .6, H - P * .5, W, fg);
    }
    return;
  }

  // ficha da peça: foto, nome, tecido/caimento, tamanhos e preço (preço só o da loja)
  const m = P * .7, maxW = W - P * 2;
  const tS = W * .068, bS = W * .03;
  const tH = alturaTitulo(ctx, kit, s.title, maxW, tS, 2), bH = alturaCorpo(ctx, kit, s.body || "", maxW, bS);
  const kH = s.kicker ? W * .058 : 0, rodH = s.info || s.price ? W * .085 : 0;
  const fotoH = H - m - (kH + tH + bH + rodH + P * 1.9);
  await foto(ctx, s, 0, m, m, W - m * 2, fotoH, vazio);
  let y = m + fotoH + W * .04;
  y += chamada(ctx, kit, s.kicker, P, y, W, ac);
  y += titulo(ctx, kit, s.title, P, y, maxW, tS, fg, ac, "left", 2).h;
  y += corpo(ctx, kit, s.body || "", P, y, maxW, bS, fg);
  if (rodH) {
    y += W * .03;
    ctx.strokeStyle = fg; ctx.globalAlpha = .25; ctx.lineWidth = Math.max(1, W * .0015); ctx.beginPath(); ctx.moveTo(P, y); ctx.lineTo(W - P, y); ctx.stroke(); ctx.globalAlpha = 1;
    const fs = W * .032; y += fs * 1.6;
    ctx.font = `500 ${fs}px "${kit.body}"`; ctx.fillStyle = fg;
    if (s.info) ctx.fillText(s.info, P, y);
    if (s.price) { ctx.font = `600 ${fs * 1.15}px "${kit.body}"`; ctx.fillStyle = ac; const w = ctx.measureText(s.price).width; ctx.fillText(s.price, W - P - w, y); }
  }
  await logo(ctx, kit, m, H - P * .5 - W * .026, W * .026, fg, "left");
  paginas(ctx, kit, n, total, W - m, H - P * .5, W, fg);
}

/** desenha qualquer página (moda ou layout simples) */
export const drawPiece = (cv: HTMLCanvasElement, s: Slide, kit: Kit, size: { w: number; h: number }, n: number, total: number) =>
  isModa(s.layout) ? drawModa(cv, s, kit, size, n, total) : drawSlide(cv, s, kit, size, n, total);

/** fotos que a marca já tem no Design (feed planejado e aplicações reais), para escolher sem subir de novo */
export function fotosDaMarca(brand: any): { url: string; nome: string }[] {
  const d = brand?.data || {}; const out: { url: string; nome: string }[] = []; const seen = new Set<string>();
  const add = (url: any, nome: any) => { if (typeof url === "string" && /^https:\/\//.test(url) && !seen.has(url)) { seen.add(url); out.push({ url, nome: String(nome || "") }); } };
  for (const p of d.feed?.posts || []) add(p.img, p.titulo);
  for (const a of (d.aplicacoes_reais || []).filter((x: any) => x.colecao)) add(a.img, a.nome);
  for (const a of d.aplicacoes_reais || []) add(a.img, a.nome);
  for (const f of d.fotos || []) add(f.url, "Foto da marca");
  return out;
}

/* ───── modelos de moda e varejo ───── */
const V = (n: number) => Array.from({ length: n }, () => "");
type T = Omit<Slide, "id">;
export const MODA_CARROSSEIS: { k: string; l: string; d: string; slides: T[] }[] = [
  { k: "moda-colecao", l: "Lançamento de coleção", d: "Capa editorial, a ideia, looks, 2 peças, detalhe e onde comprar", slides: [
    { layout: "editorial", kicker: "Nova coleção", title: "{{Nome da coleção}}", body: "Chega {{dia}} no site e na loja.", bg: "imagem", imgs: V(1) },
    { layout: "moldura", kicker: "A ideia", title: "De onde veio a *coleção*", body: "Conte em duas frases o que inspirou as peças e para quem elas foram pensadas.", bg: "claro", imgs: V(1) },
    { layout: "grade", kicker: "Os looks", title: "Do dia a dia à *noite*", bg: "claro", imgs: V(3) },
    { layout: "ficha", kicker: "Peça 01", title: "{{Nome da peça}}", body: "Tecido e caimento em uma linha.", info: "Do 38 ao 46", price: "R$ {{preço da loja}}", bg: "claro", imgs: V(1) },
    { layout: "ficha", kicker: "Peça 02", title: "{{Nome da peça}}", body: "Tecido e caimento em uma linha.", info: "Do 38 ao 46", price: "R$ {{preço da loja}}", bg: "claro", imgs: V(1) },
    { layout: "dividido", kicker: "O detalhe", title: "{{O que só ela tem}}", body: "Etiqueta, botão, costura: mostre de perto.", bg: "escuro", imgs: V(1) },
    { layout: "cta", title: "No site e na loja", body: "Link na bio ou chame no WhatsApp com o nome da peça", bg: "escuro" },
  ] },
  { k: "moda-chegou", l: "Chegou na loja", d: "Grade de novidades, 3 fichas de peça e convite para separar", slides: [
    { layout: "grade", kicker: "Novidades da semana", title: "*Chegou* na loja", bg: "claro", imgs: V(4) },
    { layout: "ficha", kicker: "Novo", title: "{{Nome da peça}}", body: "Tecido, caimento e com o que combina.", info: "Do 38 ao 46", price: "R$ {{preço da loja}}", bg: "claro", imgs: V(1) },
    { layout: "ficha", kicker: "Novo", title: "{{Nome da peça}}", body: "Tecido, caimento e com o que combina.", info: "Do 38 ao 46", price: "R$ {{preço da loja}}", bg: "claro", imgs: V(1) },
    { layout: "ficha", kicker: "Novo", title: "{{Nome da peça}}", body: "Tecido, caimento e com o que combina.", info: "Do 38 ao 46", price: "R$ {{preço da loja}}", bg: "claro", imgs: V(1) },
    { layout: "cta", title: "Separo a sua?", body: "Chame no WhatsApp com o nome da peça e o seu número", bg: "primaria" },
  ] },
  { k: "moda-jeitos", l: "1 peça, 3 jeitos", d: "Uma peça em três ocasiões (educativo, bom para salvar)", slides: [
    { layout: "editorial", kicker: "Uma peça, três jeitos", title: "{{Nome da peça}}", body: "Do trabalho ao fim de semana trocando só o resto.", bg: "imagem", imgs: V(1) },
    { layout: "dividido", kicker: "Jeito 01", title: "Para o *trabalho*", body: "Com o que combinar e qual sapato usar.", bg: "claro", imgs: V(1) },
    { layout: "dividido", kicker: "Jeito 02", title: "Para o *fim de semana*", body: "Com o que combinar e qual sapato usar.", bg: "claro", imgs: V(1) },
    { layout: "dividido", kicker: "Jeito 03", title: "Para a *noite*", body: "Com o que combinar e qual sapato usar.", bg: "claro", imgs: V(1) },
    { layout: "cta", title: "Salve para o próximo provador", body: "E mande para quem precisa dessa peça", bg: "escuro" },
  ] },
  { k: "moda-provador", l: "Provador: a mesma peça em corpos diferentes", d: "Responde a dúvida de caimento e tamanho", slides: [
    { layout: "editorial", kicker: "Provador", title: "O mesmo {{modelo}} no 38, no 42 e no 46", bg: "imagem", imgs: V(1) },
    { layout: "moldura", kicker: "Veste 38", title: "{{Nome}}, {{altura}}", body: "Como ficou o caimento na cintura e no quadril.", bg: "claro", imgs: V(1) },
    { layout: "moldura", kicker: "Veste 42", title: "{{Nome}}, {{altura}}", body: "Como ficou o caimento na cintura e no quadril.", bg: "claro", imgs: V(1) },
    { layout: "moldura", kicker: "Veste 46", title: "{{Nome}}, {{altura}}", body: "Como ficou o caimento na cintura e no quadril.", bg: "claro", imgs: V(1) },
    { layout: "cta", title: "Qual caimento é o seu?", body: "Salve para levar o número certo na visita", bg: "primaria" },
  ] },
  { k: "moda-condicao", l: "Vendas: condição da loja", d: "Frete, parcelamento ou desconto reais, com prazo", slides: [
    { layout: "editorial", kicker: "Condição da loja", title: "{{Condição real, ex.: frete grátis acima de R$ X}}", body: "Válido até {{data}}. Confira no site.", bg: "imagem", imgs: V(1) },
    { layout: "lista", kicker: "Como funciona", title: "Do jeito *simples*", body: "Escolha no site ou na loja\n{{regra da condição}}\n{{trocas e prazo de entrega}}", bg: "claro" },
    { layout: "grade", kicker: "Entram na condição", title: "Peças *escolhidas*", bg: "claro", imgs: V(3) },
    { layout: "cta", title: "Até {{data}}", body: "Link na bio ou chame no WhatsApp", bg: "escuro" },
  ] },
];

export const MODA_ESTATICOS: { k: string; l: string; d: string; size: string; slide: T }[] = [
  { k: "moda-lancamento", l: "Lançamento", d: "Foto inteira e nome da coleção", size: "4x5", slide: { layout: "editorial", kicker: "Nova coleção", title: "{{Nome da coleção}}", body: "No site e na loja a partir de {{dia}}.", bg: "imagem", imgs: V(1) } },
  { k: "moda-peca", l: "Peça nova", d: "Ficha: nome, tecido, tamanhos e preço da loja", size: "4x5", slide: { layout: "ficha", kicker: "Novo", title: "{{Nome da peça}}", body: "Tecido e caimento em uma linha.", info: "Do 38 ao 46", price: "R$ {{preço da loja}}", bg: "claro", imgs: V(1) } },
  { k: "moda-grade", l: "Novidades em grade", d: "Quatro peças que chegaram", size: "4x5", slide: { layout: "grade", kicker: "Novidades", title: "*Chegou* na loja", bg: "claro", imgs: V(4) } },
  { k: "moda-moldura", l: "Editorial com moldura", d: "Foto com margem e frase curta", size: "4x5", slide: { layout: "moldura", kicker: "Inverno", title: "A peça que resolve a *semana*", body: "", bg: "claro", imgs: V(1) } },
  { k: "moda-stories", l: "Stories de novidade", d: "Foto inteira para o 9:16", size: "9x16", slide: { layout: "editorial", kicker: "Chegou", title: "{{Nome da peça}}", body: "Toque no link para ver no site.", bg: "imagem", imgs: V(1) } },
];
