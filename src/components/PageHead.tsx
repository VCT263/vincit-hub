import Ajuda from "./ajuda/Ajuda";

/** Uma luz só (VINCIT Brand System): a última palavra do título acende em menta.
 *  `acento` escolhe outra palavra; `acento={false}` desliga. Título de uma palavra fica sem acento. */
function comAcento(title: string, acento?: string | false) {
  if (acento === false) return title;
  const alvo = acento || (title.trim().includes(" ") ? title.trim().split(/\s+/).pop()! : "");
  const i = alvo ? title.lastIndexOf(alvo) : -1;
  if (i < 0) return title;
  return <>{title.slice(0, i)}<span className="text-mint">{alvo}</span>{title.slice(i + alvo.length)}</>;
}

export default function PageHead({ kicker, title, desc, acento, children }: { kicker?: string; title: string; desc?: string; acento?: string | false; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 rise">
      <div className="visor md:pr-10">
        {kicker && <p className="font-mono text-[0.6875rem] text-mint tracking-[.2em] uppercase">{kicker}</p>}
        <h1 className="font-display text-[2.375rem] leading-[1.12] md:text-[3.1875rem] md:leading-[1.08] font-bold mt-2">{comAcento(title, acento)} <Ajuda tela className="relative -top-1 ml-1" /></h1>
        {desc && <p className="text-fog mt-3 max-w-xl text-[0.9375rem] hidden md:block">{desc}</p>}
      </div>
      {children && <div className="flex gap-2 flex-wrap">{children}</div>}
    </div>
  );
}
