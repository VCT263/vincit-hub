// App da Nuvemshop do HUB: avisa o HUB a cada pedido pago para a faixa "Quem acabou de comprar"
// das landings de lançamento. Só lê pedidos e produtos. Configuração na Vercel:
// NUVEMSHOP_APP_ID e NUVEMSHOP_APP_SECRET (do Portal de Parceiros) e WEBHOOK_DB_SECRET (já existe).
import { createHmac, timingSafeEqual } from "crypto";

export const NS_API = "https://api.nuvemshop.com.br/v1";
export const NS_AUTH = "https://www.nuvemshop.com.br/apps";
export const NS_TOKEN = "https://www.tiendanube.com/apps/authorize/token";
const UA = "VINCIT HUB";

export async function nsGet(storeId: string, token: string, path: string) {
  const r = await fetch(`${NS_API}/${storeId}/${path}`, { headers: { Authentication: `bearer ${token}`, "User-Agent": UA } });
  if (!r.ok) throw new Error(`Nuvemshop ${r.status}`);
  return r.json();
}

export async function nsPost(storeId: string, token: string, path: string, body: unknown) {
  const r = await fetch(`${NS_API}/${storeId}/${path}`, {
    method: "POST",
    headers: { Authentication: `bearer ${token}`, "User-Agent": UA, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.ok ? r.json() : null;
}

/** A Nuvemshop assina o corpo do webhook com o segredo do app (x-linkedstore-hmac-sha256). */
export function nsAssinaturaOk(raw: string, header: string | null) {
  const secret = process.env.NUVEMSHOP_APP_SECRET;
  if (!secret || !header) return false;
  const a = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex")), b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Do pedido completo, só o que pode aparecer na landing: primeiro nome, cidade, UF e peças. */
export function resumoDoPedido(o: any) {
  const nome = String(o?.customer?.name || o?.contact_name || "").trim().split(/\s+/)[0] || null;
  const end = o?.shipping_address || o?.billing_address || {};
  const itens = (o?.products || []).slice(0, 5).map((p: any) => ({
    nome: String(p?.name || "").replace(/\s*\(.*\)\s*$/, ""),
    tam: Array.isArray(p?.variant_values) ? p.variant_values.join(" / ") : null,
    qtd: Number(p?.quantity) || 1,
    imagem: p?.image?.src || null,
    produto_id: p?.product_id ? String(p.product_id) : null,
  }));
  return { nome, cidade: end?.city || null, uf: end?.province || null, itens, pago_em: o?.paid_at || null };
}
