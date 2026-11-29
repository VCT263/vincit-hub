import { createAnonClient } from "@/lib/supabase/server";
import { nsAssinaturaOk, nsGet, resumoDoPedido } from "@/lib/nuvemshop";

export const maxDuration = 30;

// Avisos da Nuvemshop: pedido pago e os 3 avisos de LGPD que todo app precisa atender
export async function POST(req: Request) {
  const raw = await req.text();
  if (!nsAssinaturaOk(raw, req.headers.get("x-linkedstore-hmac-sha256"))) return new Response("assinatura inválida", { status: 401 });
  let body: any = {};
  try { body = JSON.parse(raw); } catch { return new Response("ok"); }
  const db = createAnonClient();
  const secret = process.env.WEBHOOK_DB_SECRET!;
  const storeId = String(body.store_id || "");
  const evento = String(body.event || "");

  if (evento === "store/redact") {
    await db.rpc("ns_apagar_loja", { p_secret: secret, p_store_id: storeId });
    return new Response("ok");
  }
  // customers/redact e customers/data_request: o HUB não guarda id, contato nem endereço de cliente
  if (evento.startsWith("customers/")) return new Response("ok");

  if (evento === "order/paid" && body.id) {
    const { data: token } = await db.rpc("ns_token", { p_secret: secret, p_store_id: storeId });
    if (!token) return new Response("ok");
    const pedido = await nsGet(storeId, token as string, `orders/${body.id}`);
    const r = resumoDoPedido(pedido);
    await db.rpc("ns_registrar_compra", {
      p_secret: secret, p_store_id: storeId, p_order_id: String(body.id),
      p_nome: r.nome, p_cidade: r.cidade, p_uf: r.uf, p_itens: r.itens, p_pago_em: r.pago_em,
    });
  }
  return new Response("ok");
}
