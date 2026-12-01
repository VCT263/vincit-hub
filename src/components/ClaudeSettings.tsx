"use client";
import { useEffect, useState } from "react";
import Ajuda from "@/components/ajuda/Ajuda";
import { NOVIDADES, VERSAO_IA } from "@/lib/novidades";

import { CLAUDE_PANEL_URL, HUB_CHAT_KEY, isClaudeChatUrl } from "@/lib/painelApp";
/** link do painel do HUB publicado no Claude (artifact) */
export { CLAUDE_PANEL_URL };

/** /conta: como ligar o Claude ao HUB pelo conector (MCP) */
export default function ClaudeSettings() {
  const [url, setUrl] = useState("https://vincit-hub.vercel.app/api/mcp");
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(`${location.origin}/api/mcp`), []);
  // conversa fixa do HUB no Claude: os botões de IA abrem sempre ela, sem criar conversa nova
  const [chat, setChat] = useState("");
  const [chatOk, setChatOk] = useState<"" | "salvo" | "erro">("");
  useEffect(() => { try { setChat(localStorage.getItem(HUB_CHAT_KEY) || ""); } catch {} }, []);
  function salvarChat(v: string) {
    setChat(v);
    const t = v.trim();
    try {
      if (!t) { localStorage.removeItem(HUB_CHAT_KEY); setChatOk(""); return; }
      if (!isClaudeChatUrl(t)) { setChatOk("erro"); return; }
      localStorage.setItem(HUB_CHAT_KEY, t); setChatOk("salvo");
    } catch { setChatOk("erro"); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  }

  return (
    <section id="claude" className="card p-5 space-y-4 scroll-mt-6">
      <div>
        <p className="font-display font-bold flex items-center gap-2">Usar no Claude <Ajuda id="claude" /></p>
        <p className="text-sm text-fog mt-1">Ligue o Claude ao seu HUB para criar campanhas, roteiros, ideias e análises direto na conversa. A IA roda na sua assinatura do Claude.</p>
      </div>
      <div>
        <p className="label">URL do conector</p>
        <div className="flex gap-2">
          <input className="input font-mono text-xs" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          <button type="button" onClick={copy} className="btn btn-mint btn-sm shrink-0">{copied ? "Copiado" : "Copiar"}</button>
        </div>
      </div>
      <ol className="text-sm space-y-1.5 list-decimal pl-5 text-fog">
        <li>No Claude, abra <span className="text-paper">Configurações › Conectores › Adicionar conector personalizado</span>.</li>
        <li>Nome <span className="text-paper">VINCIT HUB</span> e a URL acima. Clique em Adicionar e depois em Conectar.</li>
        <li>Entre com o login do HUB e clique em <span className="text-paper">Permitir</span>.</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <a href="https://claude.ai/settings/connectors" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Abrir conectores do Claude</a>
        {CLAUDE_PANEL_URL && <a href={CLAUDE_PANEL_URL} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Começar no HUB pelo Claude</a>}
      </div>
      <div>
        <p className="label">Conversa fixa do HUB no Claude (opcional)</p>
        <input className="input font-mono text-xs" placeholder="https://claude.ai/chat/…" value={chat} onChange={(e) => salvarChat(e.target.value)} />
        <p className={"text-xs mt-1.5 " + (chatOk === "erro" ? "text-danger" : "text-fog")}>
          {chatOk === "erro" ? "Cole o link de uma conversa do Claude (claude.ai/chat/…)."
            : chatOk === "salvo" ? "Salvo neste navegador. Os botões de IA abrem sempre esta conversa no lugar do painel publicado."
            : "Opcional. Os botões de IA abrem o painel publicado, que responde sozinho sem criar conversa. Se preferir uma conversa fixa, cole o link dela aqui (claude.ai/chat/…)."}
        </p>
      </div>
      <p className="text-sm text-fog">No Claude, escolha o prompt <span className="text-paper">Começar no HUB</span> (botão + › VINCIT HUB). Regras, ferramentas e prompts se atualizam sozinhos a cada versão do HUB.</p>
      <details className="rounded-lg border border-line p-3">
        <summary className="cursor-pointer text-sm font-semibold">Novidades de IA <span className="font-mono text-[0.6875rem] text-fog ml-1">versão {VERSAO_IA}</span></summary>
        <ul className="mt-3 space-y-3">
          {NOVIDADES.map((n) => (
            <li key={n.versao} className="text-sm">
              <p className="font-semibold">{n.titulo} <span className="font-mono text-[0.6875rem] text-fog">{n.data.split("-").reverse().join("/")}</span></p>
              <p className="text-fog">{n.texto}</p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
