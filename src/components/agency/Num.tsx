/** Números do Gestor na identidade do HUB (28/11): Bricolage no número, R$ e centavos pequenos em cinza,
 *  sem cor de semáforo no número (o estado vai num ponto ou no texto ao lado). Classes valor/tabular-nums: o olho borra. */

const parte = (v: number) => {
  const n = Math.abs(Number(v) || 0);
  const [i, c] = n.toFixed(2).split(".");
  return { neg: (Number(v) || 0) < -0.004, int: Number(i).toLocaleString("pt-BR"), cents: c };
};

/** dinheiro: R$ pequeno, inteiro grande, centavos pequenos (escondidos com semCentavos) */
export function Dinheiro({ v, className = "", semCentavos, curto }: { v: number; className?: string; semCentavos?: boolean; curto?: boolean }) {
  const p = parte(v);
  if (curto && Math.abs(v) >= 1000) {
    const k = Math.abs(v) >= 1e6 ? [Math.abs(v) / 1e6, "mi"] : [Math.abs(v) / 1e3, "mil"];
    const num = (k[0] as number).toLocaleString("pt-BR", { maximumFractionDigits: (k[0] as number) >= 100 ? 0 : 1 });
    return <span className={`valor tabular-nums whitespace-nowrap ${className}`}>{p.neg && "−"}<span className="text-[0.55em] text-fog font-medium mr-[0.2em]">R$</span>{num}<span className="text-[0.55em] text-fog font-medium ml-[0.2em]">{k[1]}</span></span>;
  }
  return (
    <span className={`valor tabular-nums whitespace-nowrap ${className}`}>
      {p.neg && "−"}<span className="text-[0.55em] text-fog font-medium mr-[0.2em]">R$</span>{p.int}
      {!semCentavos && <span className="text-[0.55em] text-fog font-medium">,{p.cents}</span>}
    </span>
  );
}

/** porcentagem: número grande e % pequeno */
export function Pct({ v, className = "", sinal }: { v: number | null; className?: string; sinal?: boolean }) {
  if (v === null || !isFinite(v)) return <span className={`text-fog ${className}`}>–</span>;
  const r = Math.round(v);
  return <span className={`valor tabular-nums whitespace-nowrap ${className}`}>{sinal && r > 0 ? "+" : r < 0 ? "−" : ""}{Math.abs(r)}<span className="text-[0.55em] text-fog font-medium ml-[0.1em]">%</span></span>;
}

/** ponto de estado ao lado do rótulo: dentro do alvo, fora, ou sem leitura */
export function Ponto({ ok }: { ok: boolean | null }) {
  return <span className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${ok === null ? "bg-line" : ok ? "bg-mint" : "bg-danger"}`} />;
}

/** variação em palavras, sem seta: "12% acima do 3º tri" */
export function variacao(atual: number, anterior: number, nome: string) {
  if (!anterior) return `sem base no ${nome}`;
  const d = Math.round(((atual - anterior) / Math.abs(anterior)) * 100);
  if (d === 0) return `igual ao ${nome}`;
  return `${Math.abs(d)}% ${d > 0 ? "acima" : "abaixo"} do ${nome}`;
}
