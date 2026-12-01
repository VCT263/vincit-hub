import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { googleToken } from "@/lib/google";
import type { Console } from "@/lib/seo";

/**
 * Busca e SEO: puxa do Google Search Console as consultas e páginas dos últimos 28 dias do site da ficha
 * e grava em seo_fichas.console. body: { account_id }. Usa o Google conectado de quem clicou.
 */
const API = "https://searchconsole.googleapis.com/webmasters/v3";
const host = (u: string) => { try { return new URL(/^https?:/.test(u) ? u : `https://${u}`).hostname.replace(/^www\./, ""); } catch { return ""; } };

export async function POST(request: Request) {
  const { account_id } = await request.json().catch(() => ({}));
  if (!account_id) return NextResponse.json({ erro: "Falta o perfil." }, { status: 400 });
  const s = await createClient();
  const { data: f } = await s.from("seo_fichas").select("id, negocio").eq("account_id", account_id).maybeSingle();
  const site = (f?.negocio as any)?.site;
  if (!f || !site) return NextResponse.json({ erro: "Salve o endereço do site na aba Negócio da ficha." }, { status: 400 });
  const auth = await googleToken(s);
  const conectar = `/api/google/connect?sc=1&next=${encodeURIComponent(`/design/seo?perfil=${account_id}`)}`;
  if (!auth) return NextResponse.json({ erro: "Conecte o Google para ler o Search Console.", conectar }, { status: 401 });
  const h = { Authorization: `Bearer ${auth.token}` };
  const lista = await fetch(`${API}/sites`, { headers: h });
  if (lista.status === 401 || lista.status === 403) return NextResponse.json({ erro: "Falta a permissão do Search Console. Conecte de novo e marque a opção.", conectar }, { status: 403 });
  const sites: string[] = ((await lista.json().catch(() => ({})))?.siteEntry || []).map((x: any) => x.siteUrl);
  const alvo = host(site);
  const prop = sites.find((x) => x === `sc-domain:${alvo}`) || sites.find((x) => host(x) === alvo);
  if (!prop) return NextResponse.json({ erro: `O site ${alvo} não está no Search Console desta conta do Google. Verifique o site lá (é grátis) e tente de novo.`, sites }, { status: 404 });
  const dia = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const de = dia(30), ate = dia(3); // o Search Console fecha os dados com 2 a 3 dias de atraso
  const q = async (dim: string, rowLimit: number) => {
    const r = await fetch(`${API}/sites/${encodeURIComponent(prop)}/searchAnalytics/query`, { method: "POST", headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify({ startDate: de, endDate: ate, dimensions: [dim], rowLimit }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j?.error?.message || "Falha ao ler o Search Console");
    return (j.rows || []).map((x: any) => ({ k: x.keys[0], cliques: x.clicks, impressoes: x.impressions, ctr: Math.round(x.ctr * 10000) / 10000, posicao: Math.round(x.position * 10) / 10 }));
  };
  try {
    const [cs, ps] = await Promise.all([q("query", 200), q("page", 50)]);
    const console: Console = { site: prop, de, ate, atualizado: new Date().toISOString(), consultas: cs.map(({ k, ...r }: any) => ({ termo: k, ...r })), paginas: ps.map(({ k, ...r }: any) => ({ pagina: k, ...r })) };
    const { error } = await s.from("seo_fichas").update({ console }).eq("id", f.id);
    if (error) return NextResponse.json({ erro: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, console });
  } catch (e: any) {
    return NextResponse.json({ erro: e.message }, { status: 502 });
  }
}
