import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { NS_AUTH } from "@/lib/nuvemshop";

// Leva quem está logado no HUB para autorizar o app na loja da Nuvemshop
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const appId = process.env.NUVEMSHOP_APP_ID;
  if (!appId) return NextResponse.redirect(`${origin}/ecommerce?erro=${encodeURIComponent("O app da Nuvemshop ainda não foi configurado (NUVEMSHOP_APP_ID).")}`);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/login`);
  const state = randomBytes(16).toString("hex");
  (await cookies()).set("ns_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return NextResponse.redirect(`${NS_AUTH}/${appId}/authorize?state=${state}`);
}
