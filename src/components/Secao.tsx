import Link from "next/link";

/** Cabeçalho de seção no jeito editorial da VINCIT: número em mono menta, título em Bodoni e o link à direita. */
export default function Secao({ n, titulo, href, link, className = "mb-3" }: { n: number | string; titulo: string; href?: string; link?: string; className?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${className}`}>
      <div className="flex items-baseline gap-2.5 min-w-0">
        <span className="font-mono text-[0.6875rem] text-mint tracking-[.2em] shrink-0">{String(n).padStart(2, "0")}</span>
        <h2 className="secao-titulo truncate">{titulo}</h2>
      </div>
      {href && link && <Link href={href} className="text-xs text-fog hover:text-mint shrink-0">{link}</Link>}
    </div>
  );
}
