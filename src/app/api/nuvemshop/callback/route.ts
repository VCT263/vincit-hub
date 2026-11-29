import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { NS_TOKEN, nsPost } from "@/lib/nuvemshop";

// Volta da Nuvemshop: troca o código pelo token, guarda no banco e assina o aviso de pedido pago
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const back = (q: string) => NextResponse.redirect(`${origin}/ecommerce?${q}`);
  try {
    const code = url.searchParams.get("code");
    if (!code) return back(`erro=${encodeURIComponent("Autorização cancelada na Nuvemshop.")}`);
    const jar = await cookies();
    const state = url.searchParams.get("state");
    if (state && state !== jar.get("ns_state")?.value) return back(`erro=${encodeURIComponent("Sessão expirada. Tente de novo.")}`);

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(`${origin}/login`);

    const r = await fetch(NS_TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: process.env.NUVEMSHOP_APP_ID, client_secret: process.env.NUVEMSHOP_APP_SECRET, grant_type: "authorization_code", code }),
    });
    const t = await r.json();
    if (!r.ok || !t.access_token) throw new Error(t.error_description || "A Nuvemshop não devolveu o acesso.");
    const storeId = String(t.user_id);

    const { error } = await supabase.rpc("ns_salvar_loja", { p_secret: process.env.WEBHOOK_DB_SECRET, p_owner: user.id, p_store_id: storeId, p_token: t.access_token, p_scope: t.scope || null });
    if (error) throw new Error(error.message);

    await nsPost(storeId, t.access_token, "webhooks", { event: "order/paid", url: `${origin}/api/nuvemshop/webhook` });
    return back(`nuvemshop=${encodeURIComponent(storeId)}`);
  } catch (e: any) {
    return back(`erro=${encodeURIComponent(e.message || "Falha ao conectar a Nuvemshop")}`);
  }
}
