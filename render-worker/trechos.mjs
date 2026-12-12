/**
 * Escolha dos trechos pelo roteiro: para cada frase do roteiro, fica a ÚLTIMA tomada inteira e sem erro de fato.
 * Entrada: palavras [{w, s, e}] do bruto, frases do roteiro, fatos do card e apelidos da grafia da marca.
 */
const norm = (s, apelidos = {}) => {
  const base = s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9$%]/g, "");
  return apelidos[base] || base;
};

function similar(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[m][n] / Math.max(m, n);
}

/**
 * Palavras da legenda de uma tomada: o texto vem do roteiro (grafia certa da marca) com o tempo da fala.
 * Palavra ouvida que não está no roteiro continua como foi dita; número fica como foi dito (quem confere é a checagem de fatos).
 */
export function legendaDaTomada(t, palavras, frase) {
  const Fo = frase.split(/\s+/).filter(Boolean);
  const eNum = (x) => /\d/.test(x);
  const out = [];
  const pares = t.pares;
  for (let a = 0; a < pares.length; a++) {
    const [j, f] = pares[a];
    const p = palavras[j];
    out.push({ ...p, w: eNum(p.w) ? p.w : Fo[f] });
    const prox = pares[a + 1];
    if (!prox) break;
    const run = []; for (let x = j + 1; x < prox[0]; x++) run.push(palavras[x]);
    const pulados = []; for (let y = f + 1; y < prox[1]; y++) pulados.push(Fo[y]);
    if (run.length && pulados.length) {
      const ini = run[0].s, fim = run.at(-1).e, passo = (fim - ini) / pulados.length;
      pulados.forEach((w, n) => out.push({ w, s: ini + n * passo, e: ini + (n + 1) * passo }));
    } else if (run.length) out.push(...run);
  }
  return out;
}

/** Todas as tomadas candidatas de uma frase: [{ini, fim, completa, palavras}] em ordem de tempo */
export function tomadas(palavras, frase, apelidos = {}, minimo = 0.7) {
  const F = frase.split(/\s+/).map((x) => norm(x, apelidos)).filter(Boolean);
  const T = palavras.map((p) => norm(p.w, apelidos));
  const ehNumero = (x) => /^\$?\d+$/.test(x);
  const casa = (a, b) => (ehNumero(a) && ehNumero(b) ? true : similar(a, b) >= 0.7); // número contra número casa: quem aponta o erro é a conferência de fatos
  const out = [];
  for (let i = 0; i < T.length; i++) {
    if (!(casa(T[i], F[0]) && similar(T[i], F[0]) >= 0.75) && !(ehNumero(T[i]) && ehNumero(F[0]))) continue;
    let k = 1, ultimo = i, achadas = 1; const pares = [[i, 0]];
    for (let j = i + 1; j < T.length && k < F.length; j++) {
      if (palavras[j].s - palavras[j - 1].e > 4) break; // pausa longa: outra tomada
      let achou = -1;
      for (let d = 0; d <= 2 && k + d < F.length; d++) if (casa(T[j], F[k + d])) { achou = k + d; break; } // aceita palavra do roteiro não dita
      if (achou >= 0) { k = achou + 1; achadas++; ultimo = j; pares.push([j, achou]); }
      else if (j - ultimo > 4) break;
    }
    const completa = achadas / F.length;
    const chegouAoFim = k >= F.length - 1;
    if (completa >= 0.5) out.push({ ini: i, fim: ultimo, completa, chegouAoFim, fimExato: pares.at(-1)[1] === F.length - 1, pares, usadas: palavras.slice(i, ultimo + 1) });
  }
  // tomadas que começam dentro da anterior são a mesma tomada: fica a de maior cobertura
  const unicas = [];
  for (const t of out) {
    const ant = unicas[unicas.length - 1];
    if (ant && t.ini <= ant.fim) { if (t.completa >= ant.completa) unicas[unicas.length - 1] = t; } else unicas.push(t); // empate: fica a que começa depois (descarta o recomeço da frase)
  }
  return unicas.map((t) => ({ ...t, ok: t.completa >= minimo && t.chegouAoFim }));
}

const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400 };
export function numeroDe(token) {
  const limpo = token.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9,.]/g, "");
  if (/^\d/.test(limpo)) return parseInt(limpo.replace(/[.,]\d{2}$/, "").replace(/\D/g, ""), 10);
  return NUMEROS[limpo] ?? null;
}

/** Confere os fatos do card contra a fala da tomada. fatos: [{contexto: "terceira" | "até o dia", numero: 200}] */
export function conferirFatos(usadas, fatos = [], apelidos = {}) {
  const T = usadas.map((p) => norm(p.w, apelidos));
  const problemas = [];
  for (const f of fatos) {
    const ctx = f.contexto.split(/\s+/).map((x) => norm(x, apelidos));
    for (let i = 0; i + ctx.length <= T.length; i++) {
      if (!ctx.every((c, k) => similar(T[i + k], c) >= 0.85)) continue;
      for (let j = i + ctx.length; j < Math.min(T.length, i + ctx.length + 6); j++) {
        const n = numeroDe(usadas[j].w);
        if (n == null) continue;
        if (n !== f.numero) problemas.push(`fala "${usadas.slice(i, j + 1).map((p) => p.w).join(" ")}" mas o card diz ${f.numero} (${f.contexto})`);
        break;
      }
    }
  }
  return problemas;
}

/**
 * Escolhe a última tomada completa e sem erro de fato para cada frase.
 * Devolve {trechos:[{de,ate,frase,palavras}], avisos:[...]} na ordem do roteiro.
 */
export function escolherTrechos(passadas, frases, { fatos = [], apelidos = {}, folgaIni = 0.14, folgaFim = 0.2 } = {}) {
  const listas = Array.isArray(passadas[0]) ? passadas : [passadas]; // cada passada = palavras de uma transcrição
  const trechos = [], avisos = [];
  frases.forEach((frase, idx) => {
    const todas = [];
    listas.forEach((palavras, k) => { for (const c of tomadas(palavras, frase, apelidos)) { c.problemas = conferirFatos(c.usadas, fatos, apelidos); todas.push({ ...c, palavras, passada: k }); } });
    if (!todas.length) { avisos.push({ frase: idx, nivel: "falta", msg: `não achei a frase na fala: "${frase.slice(0, 60)}"` }); return; }
    const noTempo = (c) => c.usadas[0].s;
    todas.sort((a, b) => noTempo(a) - noTempo(b));
    const boas = todas.filter((c) => c.ok && !c.problemas.length);
    // última tomada no tempo; entre passadas da mesma tomada (início a menos de 1,5 s), a que diz a frase até a última palavra e cobre mais
    const ultimaHora = boas.length ? noTempo(boas[boas.length - 1]) : null;
    const mesmaTomada = boas.filter((c) => ultimaHora - noTempo(c) < 1.5);
    const escolhida = mesmaTomada.sort((a, b) => (b.fimExato - a.fimExato) || (b.completa - a.completa))[0];
    if (!escolhida) {
      const completas = todas.filter((c) => c.ok);
      const motivo = completas.length ? completas[completas.length - 1].problemas.join("; ") : `nenhuma tomada completa (melhor: ${Math.round(Math.max(...todas.map((c) => c.completa)) * 100)}% da frase)`;
      avisos.push({ frase: idx, nivel: "regravar", msg: `frase fora do corte: ${motivo}. Frase: "${frase.slice(0, 70)}"` });
      return;
    }
    const palavras = escolhida.palavras;
    const prox = palavras[escolhida.fim + 1];
    const anterior = palavras[escolhida.ini - 1];
    const de = Math.max(anterior ? (anterior.e + escolhida.usadas[0].s) / 2 : 0, escolhida.usadas[0].s - folgaIni);
    const ate = Math.min(prox ? (escolhida.usadas.at(-1).e + prox.s) / 2 : escolhida.usadas.at(-1).e + folgaFim, escolhida.usadas.at(-1).e + folgaFim);
    trechos.push({ de: +de.toFixed(2), ate: +ate.toFixed(2), frase: idx, palavras: legendaDaTomada(escolhida, palavras, frase), falado: escolhida.usadas, tomadas: todas.length });
  });
  return { trechos, avisos };
}
