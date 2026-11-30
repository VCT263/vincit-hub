"use client";
import { claudeQueueUrl } from "@/lib/painelApp";

/**
 * Janela pop-up com uma conversa nova no Claude de quem está logado, já com o pedido
 * "responda os pedidos do HUB". O Claude responde pelo conector VINCIT HUB e o resultado volta
 * para a tela do site.
 * Abre no clique do botão de IA (senão o navegador bloqueia) e fecha quando a fila esvazia.
 */
const NAME = "vincit-claude";
const PREF = "hub_claude_popup";
let win: Window | null = null;
let pending = 0;
let closeTimer: ReturnType<typeof setTimeout> | null = null;

export function popupEnabled() {
  try { return localStorage.getItem(PREF) !== "0"; } catch { return true; }
}
export function setPopupEnabled(on: boolean) {
  try { localStorage.setItem(PREF, on ? "1" : "0"); } catch {}
}
/** a rota respondeu direto (API própria ligada): não precisa de pop-up */
export function markDirectAI(direct: boolean) {
  try { direct ? localStorage.setItem("hub_ai_direct", "1") : localStorage.removeItem("hub_ai_direct"); } catch {}
}
const isDirect = () => { try { return localStorage.getItem("hub_ai_direct") === "1"; } catch { return false; } };
/*
 * O claude.ai isola a janela (Cross-Origin-Opener-Policy): depois que o pop-up carrega, o HUB perde a
 * referência (win.closed vira true) e o nome da janela não é reaproveitado. Sem isso, cada pedido
 * abria uma janela nova. Por isso o HUB lembra quando abriu o painel e quando um pedido da fila foi
 * respondido: se foi há pouco, o painel está aberto e responde sozinho; não abre outra janela.
 */
const ALIVE = "hub_claude_alive";
const ALIVE_MS = 60 * 60 * 1000;
function markAlive() { try { localStorage.setItem(ALIVE, String(Date.now())); } catch {} }
function recentlyAlive() { try { return Date.now() - (+(localStorage.getItem(ALIVE) || 0)) < ALIVE_MS; } catch { return false; } }
export function popupOpen() { return (!!win && !win.closed) || recentlyAlive(); }

/** chame de forma síncrona dentro do clique; devolve false se o navegador bloqueou. force: abre mesmo achando que já está aberto (botão "Abrir Claude") */
export function openClaudePopup(force = false): boolean {
  if (typeof window === "undefined") return false;
  if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
  if (!force && popupOpen()) return true;
  const w = 440, h = Math.min(820, (window.screen?.availHeight || 900) - 80);
  const left = Math.max(0, (window.screen?.availWidth || 1400) - w - 24);
  win = window.open(claudeQueueUrl(), NAME, `popup=yes,width=${w},height=${h},left=${left},top=40`);
  if (win) markAlive();
  return !!win;
}

/** um pedido de IA começou (antes da resposta da rota) */
export function claudeRequestStarted() {
  pending++;
  if (popupEnabled() && !isDirect()) openClaudePopup();
}

/** o pedido terminou; queued = foi mesmo para a fila do Claude. O painel fica aberto para os próximos pedidos. */
export function claudeRequestFinished(queued: boolean) {
  pending = Math.max(0, pending - 1);
  if (queued) markAlive(); // o painel respondeu: está aberto
}
