import { NextResponse } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";

// Leitura pública para as landings: ?loja=<id da loja na Nuvemshop>&desde=<ISO, opcional>
// Devolve só primeiro nome, cidade, peças e totais. A página só mostra a lista depois de 5 peças.
const CORS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=5, s-maxage=5" };

export async function GET(request: Request) {
  const u = new URL(request.url);
  const loja = (u.searchParams.get("loja") || "").replace(/\D/g, "");
  if (!loja) return NextResponse.json({ erro: "informe ?loja=" }, { status: 400, headers: CORS });
  const desde = u.searchParams.get("desde");
  const { data, error } = await createAnonClient().rpc("ns_ao_vivo", { p_store_id: loja, p_desde: desde && !isNaN(Date.parse(desde)) ? desde : null });
  if (error) return NextResponse.json({ erro: "indisponível" }, { status: 500, headers: CORS });
  return NextResponse.json(data, { headers: CORS });
}

export function OPTIONS() {
  return new Response(null, { headers: { ...CORS, "Access-Control-Allow-Methods": "GET, OPTIONS" } });
}
