/**
 * Interruptor da Fila de IA (pedidos em public.ai_requests respondidos pelo Claude via conector).
 * Desligada por padrão desde 08/12/2026: os botões de IA avisam que a IA está desligada e nenhum
 * pedido novo é criado. A tabela e os pedidos antigos ficam como estão.
 * Para religar: variável NEXT_PUBLIC_AI_FILA=ligada na Vercel (Production) e novo deploy.
 */
export const AI_FILA_LIGADA = process.env.NEXT_PUBLIC_AI_FILA === "ligada";
export const AI_FILA_MSG = "A IA do HUB está desligada no momento. Nenhum pedido foi enviado.";
