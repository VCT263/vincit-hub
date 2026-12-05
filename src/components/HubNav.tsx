"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAccess } from "@/lib/useAccess";
import { can, toolForPath } from "@/lib/access";

export type NavItem = { href: string; label: string; Icon: (p: { className?: string }) => any; group?: string; also?: string[]; needsIg?: boolean };

/** Menu do hub ativo: lateral no desktop, chips roláveis no celular. A troca de hub fica na TopBar. */
export default function HubNav({ title, desc, root, items }: { title: string; desc?: string; root: string; items: NavItem[] }) {
  const path = usePathname();
  const acc = useAccess();
  // esconde as ferramentas que não estão no plano do usuário
  // itens que só fazem sentido com um Instagram conectado (ig_user_id preenchido)
  const wantsIg = items.some((it) => it.needsIg);
  const [hasIg, setHasIg] = useState(false);
  useEffect(() => {
    if (!wantsIg) return;
    createClient().from("ig_accounts").select("id", { count: "exact", head: true }).not("ig_user_id", "is", null)
      .then(({ count }) => setHasIg((count || 0) > 0));
  }, [wantsIg]);
  const visible = items.filter((it) => {
    if (it.needsIg && !hasIg && !path.startsWith(it.href)) return false;
    const t = toolForPath(it.href); return !t || !acc || can(acc.tools, t);
  });
  const isActive = (h: string, also: string[] = []) => (h === root ? path === h : [h, ...also].some((x) => path.startsWith(x)));
  let lastGroup: string | undefined;
  return (
    <>
      <aside className="print:hidden hidden lg:flex fixed top-16 bottom-0 left-0 w-60 flex-col border-r border-line bg-ink/80 backdrop-blur z-20 p-4 overflow-y-auto scroll-thin">
        <div className="px-2 mb-3">
          <p className="font-display font-extrabold text-xl tracking-tight">{title}</p>
          {desc && <p className="text-xs text-fog mt-1">{desc}</p>}
        </div>
        <nav className="flex flex-col gap-0.5">
          {visible.map(({ href, label, Icon, group, also }) => {
            const header = group && group !== lastGroup ? group : null;
            lastGroup = group;
            return (
              <div key={href}>
                {header && <p className="text-[0.625rem] uppercase tracking-widest text-fog/70 px-3 pt-4 pb-1 font-mono">{header}</p>}
                <Link href={href}
                  className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${isActive(href, also) ? "text-white bg-white/[.05] [&>svg]:text-mint before:absolute before:left-0 before:top-2 before:bottom-2 before:w-0.5 before:rounded-full before:bg-mint" : "text-fog hover:text-paper hover:bg-panel2"}`}>
                  <Icon className="w-[1.125rem] h-[1.125rem]" /> {label}
                </Link>
              </div>
            );
          })}
        </nav>
        <p className="mt-auto pt-6 px-2 text-[0.6875rem] text-fog font-mono">VINCIT HUB</p>
      </aside>
      <nav className="print:hidden lg:hidden flex gap-2 overflow-x-auto scroll-thin px-4 py-3 border-b border-line">
        {visible.map(({ href, label, also }) => (
          <Link key={href} href={href} className={`chip shrink-0 text-xs px-3 py-1.5 ${isActive(href, also) ? "!border-transparent !text-white bg-white/[.08] shadow-[inset_0_-2px_0_var(--color-mint)]" : "hover:text-paper"}`}>{label}</Link>
        ))}
      </nav>
    </>
  );
}
