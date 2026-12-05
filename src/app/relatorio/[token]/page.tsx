import Logo from "@/components/Logo";
import RelatorioView from "@/components/agency/RelatorioView";
import { createAnonClient } from "@/lib/supabase/server";
import { nomeMes } from "@/lib/relatorio";

export const dynamic = "force-dynamic";

/** Relatório do mês pelo link do cliente (sem login). Só abre o que a agência liberou; não mostra dinheiro interno. */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data } = await createAnonClient().rpc("report_public", { p_token: token });
  const r = data as any;
  return { title: r ? `Relatório de ${nomeMes(r.month)} · ${r.cliente}` : "Relatório", robots: { index: false } };
}

export default async function RelatorioPublico({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data } = /^[0-9a-f-]{36}$/i.test(token) ? await createAnonClient().rpc("report_public", { p_token: token }) : { data: null };
  const r = data as any;
  return (
    <main className="relative z-10 min-h-screen px-4 sm:px-6 py-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          {r?.marca?.logo ? <img src={r.marca.logo} alt={r.marca.nome || ""} className="h-7 w-auto" /> : <Logo className="h-6" />}
          <span className="font-mono text-[0.625rem] text-fog tracking-widest uppercase">by VINCIT HUB</span>
        </div>
        {r ? <RelatorioView d={r.data} cliente={r.cliente} analise={r.analise} publico />
          : <div className="card p-8 text-center"><p className="font-display text-xl font-bold">Relatório não encontrado</p><p className="text-sm text-fog mt-2">O link pode ter saído do ar. Peça um novo para quem cuida da sua conta.</p></div>}
      </div>
    </main>
  );
}
