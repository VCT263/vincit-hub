/* Junta os tokens do reconhecedor (transcrever.py) em palavras com início e fim. */
export function juntarPalavras(tokens, duracaoTotal) {
  const palavras = [];
  let atual = null;
  for (const x of tokens) {
    const so_pontuacao = /^[,.?!;:…]+$/.test(x.t);
    if (so_pontuacao) { if (atual) atual.w += x.t; continue; }
    if (x.t.startsWith(" ") || !atual) { atual = { w: x.t.trim(), s: x.s }; palavras.push(atual); }
    else atual.w += x.t;
  }
  palavras.forEach((p, i) => {
    const prox = palavras[i + 1]?.s ?? duracaoTotal ?? p.s + 1;
    const duracao = Math.min(0.9, 0.12 + 0.065 * p.w.length); // o reconhecedor dá só o início: estimo o fim
    p.e = Math.min(prox - 0.02, p.s + duracao);
    if (p.e <= p.s) p.e = p.s + 0.1;
  });
  return palavras;
}
