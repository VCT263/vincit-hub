/**
 * Painel da VINCIT dentro da conversa do Claude (MCP Apps).
 * A ferramenta comecar_no_hub aponta para PAINEL_URI; o Claude desenha este HTML num quadro
 * na conversa e entrega o resultado da ferramenta. O botão Atualizar chama comecar_no_hub de
 * novo (pelo próprio Claude da pessoa, sem API paga). Sem bibliotecas: o protocolo é JSON-RPC
 * por postMessage com o Claude (ui/initialize, tools/call, ui/message, ui/open-link).
 */

/**
 * Links que abrem uma conversa nova no Claude de QUEM ESTÁ LOGADO (claude.ai/new?q=).
 * Antes eram o artifact do painel, que é privado da conta do Vinícius: em qualquer outra conta
 * (ex.: a da ISYS) aparecia "Página não encontrada". Cada cliente usa o próprio Claude e o
 * próprio conector VINCIT HUB, sem custo para a VINCIT.
 */
export const claudeNewChat = (q: string) => `https://claude.ai/new?q=${encodeURIComponent(q)}`;
/** pedido que faz o Claude responder a fila de IA do HUB */
export const CLAUDE_QUEUE_PROMPT = "Responda os pedidos do HUB: chame listar_pedidos_ia do conector VINCIT HUB e responda cada pedido com responder_pedido_ia, exatamente no formato pedido.";
export const CLAUDE_QUEUE_URL = claudeNewChat(CLAUDE_QUEUE_PROMPT);
/** conversa fixa do HUB no Claude (link colado em Minha conta), guardada neste navegador */
export const HUB_CHAT_KEY = "hub_claude_chat";
export const isClaudeChatUrl = (u: string) => /^https:\/\/claude\.ai\/chat\/[0-9a-f-]{36}\/?$/i.test(u.trim());
/**
 * Painel publicado no Claude (artifact, compartilhado por link). Responde a fila sozinho com a IA e o
 * conector VINCIT HUB de QUEM ABRE (sample + mcp), sem criar conversa e sem apertar enviar.
 */
export const CLAUDE_PANEL_ARTIFACT = "https://claude.ai/artifact/AWg3shE2RQH28mLQnnLQsx";
/** link que o HUB abre para o Claude responder a fila: a conversa fixa, se a pessoa colou uma; senão, o painel publicado */
export function claudeQueueUrl(): string {
  try { const u = localStorage.getItem(HUB_CHAT_KEY) || ""; if (isClaudeChatUrl(u)) return u.trim(); } catch {}
  return CLAUDE_PANEL_ARTIFACT;
}
/** começar a trabalhar no HUB pelo Claude (painel aparece na conversa) */
export const CLAUDE_PANEL_URL = claudeNewChat("Vamos trabalhar no VINCIT HUB. Chame comecar_no_hub.");
export const HUB_URL = "https://vincit-hub.vercel.app";
export const PAINEL_URI = "ui://vincit/painel.html";
export const PAINEL_MIME = "text/html;profile=mcp-app";

/** logo da VINCIT (mesmo desenho de public/vincit-logo-escuro.svg), na cor do texto: mint no escuro, preta no claro */
const LOGO_SVG = `<svg class="logo" viewBox="0 0 242 64" role="img" aria-label="VINCIT"><path fill="currentColor" fill-rule="evenodd" d="M151.43 3.62 L156.46 4.13 L159.72 5.51 L162.61 7.26 L166.99 11.52 L168.86 14.14 L169.88 16.18 L169.74 16.97 L169.11 17.74 L156.36 27.36 L155.29 27.62 L155.00 27.33 L155.00 26.18 L155.38 24.57 L155.38 21.43 L155.00 19.42 L153.49 15.90 L151.99 13.52 L148.86 10.01 L145.96 8.13 L144.93 8.00 L144.14 8.26 L142.13 10.78 L141.12 16.68 L141.38 20.57 L142.00 23.18 L142.13 26.46 L142.75 27.92 L143.25 30.83 L145.13 36.97 L145.99 38.53 L147.01 41.47 L149.51 45.98 L153.64 50.74 L156.93 52.62 L157.80 53.00 L161.97 52.87 L165.11 50.99 L168.24 48.11 L169.14 46.89 L170.11 46.39 L169.87 47.60 L168.74 49.85 L166.74 52.61 L164.11 55.36 L160.73 57.74 L158.47 58.99 L154.83 60.00 L150.93 60.12 L148.04 59.87 L146.85 59.26 L145.03 58.87 L141.39 56.74 L139.77 55.49 L136.14 51.48 L134.26 48.35 L132.01 43.47 L131.13 40.58 L130.12 34.32 L130.12 28.68 L130.87 25.58 L131.13 23.04 L133.13 17.65 L136.14 12.27 L139.27 8.76 L143.90 5.51 L147.54 4.00Z M5.43 4.00 L23.20 4.00 L23.99 4.52 L23.99 5.22 L23.01 6.65 L22.38 8.80 L23.00 12.83 L26.75 26.17 L27.13 28.58 L28.75 33.92 L30.25 40.83 L30.87 42.04 L32.25 48.21 L32.88 49.72 L33.42 50.25 L33.87 49.85 L34.87 46.96 L35.13 45.04 L35.87 43.46 L36.13 41.54 L36.74 40.35 L37.13 38.04 L37.87 36.46 L38.25 33.79 L39.00 31.46 L39.00 30.17 L40.00 24.82 L40.00 16.18 L39.62 13.54 L38.87 10.04 L38.26 8.85 L37.87 7.03 L37.01 5.60 L36.88 4.65 L37.80 4.00 L51.10 4.13 L51.50 4.54 L51.37 5.72 L49.00 10.30 L45.26 19.15 L45.00 20.58 L42.13 28.54 L41.00 33.58 L37.13 46.54 L36.87 48.46 L36.00 50.54 L35.75 52.68 L36.00 56.21 L37.24 58.03 L37.49 59.11 L36.70 59.62 L18.92 59.62 L18.26 59.23 L18.25 58.67 L19.12 57.22 L19.88 55.07 L19.75 52.79 L19.00 50.46 L19.00 49.54 L18.25 47.46 L17.87 45.04 L17.25 43.83 L14.75 33.17 L14.13 31.96 L13.87 29.54 L13.13 27.96 L13.00 26.54 L11.25 20.83 L10.87 18.42 L10.25 16.83 L9.00 11.42 L7.74 8.39 L4.63 4.85 L4.64 4.39Z M55.93 4.00 L76.20 4.00 L76.99 4.40 L76.86 5.11 L74.14 8.14 L73.00 10.55 L73.00 52.82 L74.26 55.86 L76.99 58.53 L77.12 59.22 L76.45 59.62 L56.18 59.62 L55.38 59.10 L55.51 58.52 L57.74 56.36 L58.49 55.10 L59.38 51.57 L59.38 11.68 L58.49 8.52 L57.49 7.02 L55.26 4.85 L55.26 4.39Z M82.80 4.00 L96.70 4.00 L97.99 4.77 L113.37 34.03 L117.01 41.47 L117.74 42.40 L119.26 45.61 L120.18 46.50 L120.75 46.08 L120.62 43.43 L120.88 42.32 L120.88 13.68 L119.99 9.53 L118.49 7.02 L116.76 5.23 L116.63 4.42 L117.43 4.00 L126.32 4.00 L127.11 4.52 L126.99 5.11 L124.39 7.77 L123.00 11.30 L123.00 51.82 L124.39 55.48 L127.24 58.65 L127.24 59.36 L126.62 59.55 L112.80 59.62 L111.26 58.86 L103.01 43.47 L91.74 21.40 L91.01 20.47 L89.74 17.53 L89.07 17.00 L88.52 17.01 L88.25 17.55 L88.38 50.57 L89.13 54.35 L90.51 56.73 L92.11 58.39 L92.25 59.33 L91.57 59.62 L82.55 59.62 L81.89 59.23 L82.01 58.52 L84.74 55.61 L86.00 52.45 L86.00 11.18 L84.61 7.77 L82.01 4.85 L82.01 4.39Z M175.93 4.00 L196.20 4.00 L196.99 4.40 L196.86 5.11 L194.38 7.53 L193.13 10.03 L192.88 11.93 L192.88 52.07 L193.13 53.71 L194.01 55.47 L196.87 58.78 L196.74 59.36 L196.20 59.50 L176.18 59.62 L175.38 59.10 L175.51 58.52 L176.99 57.11 L178.49 54.97 L179.00 53.83 L179.38 51.57 L179.38 12.43 L178.87 9.54 L178.24 8.15 L177.49 7.02 L175.26 4.85 L175.26 4.39Z M204.05 4.00 L235.07 4.00 L236.24 4.77 L237.00 8.18 L237.00 10.83 L237.88 14.68 L237.88 16.57 L237.61 17.11 L236.46 17.62 L231.92 18.25 L226.65 20.13 L221.90 22.51 L215.89 26.26 L212.89 28.64 L209.51 32.27 L207.51 36.15 L207.12 37.68 L207.12 39.32 L207.51 40.85 L208.64 43.11 L211.14 45.24 L213.17 46.00 L229.82 46.00 L233.10 44.99 L234.78 43.76 L235.72 43.63 L236.12 44.17 L237.00 48.17 L237.00 51.82 L237.88 56.80 L237.87 58.72 L237.48 59.24 L236.57 59.62 L218.43 59.62 L213.54 59.00 L208.39 56.74 L205.27 54.24 L202.89 51.36 L201.25 47.83 L200.50 43.45 L200.50 41.55 L201.00 38.42 L202.26 35.39 L205.01 31.64 L209.89 27.01 L216.90 22.26 L224.35 18.62 L224.75 18.20 L224.74 17.65 L224.45 17.50 L211.43 17.38 L205.54 18.13 L201.72 19.87 L200.89 19.86 L200.63 19.58 L200.62 18.80 L201.00 15.18 L202.00 10.83 L202.13 8.42 L203.01 4.78Z"/></svg>`;

export const PAINEL_HTML = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Painel VINCIT</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;600&display=swap">
<style>
/* identidade do HUB (globals.css): ink, panel, line, fog, paper e mint; Bricolage, Inter e JetBrains Mono.
   Escuro = o HUB como é. Claro = papel com tinta, e o mint vira verde-escuro onde é texto (contraste). */
:root{--bg:#f6f6f4;--card:#fff;--card2:#f1f1ef;--tx:#0c0c0d;--mu:#5f6469;--ln:#e2e2df;--ac:#6eefb6;--on-ac:#06140e;--act:#17784f;--acs:color-mix(in srgb,#17784f 9%,transparent);--acb:color-mix(in srgb,#17784f 35%,transparent);--logo:#0c0c0d;--wa:#a35f00;--track:#e8e8e5}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0c0c0d;--card:#151517;--card2:#1c1c1f;--tx:#f1f1f1;--mu:#8a8f94;--ln:#2a2a2e;--ac:#6eefb6;--on-ac:#06140e;--act:#6eefb6;--acs:color-mix(in srgb,#6eefb6 7%,transparent);--acb:#2c6b52;--logo:#6eefb6;--wa:#f5c84c;--track:#2a2a2e}}
:root[data-theme=dark]{--bg:#0c0c0d;--card:#151517;--card2:#1c1c1f;--tx:#f1f1f1;--mu:#8a8f94;--ln:#2a2a2e;--ac:#6eefb6;--on-ac:#06140e;--act:#6eefb6;--acs:color-mix(in srgb,#6eefb6 7%,transparent);--acb:#2c6b52;--logo:#6eefb6;--wa:#f5c84c;--track:#2a2a2e}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--tx);font:14px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
b{font-weight:600}
.w{padding:18px 18px 18px;max-width:760px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px}
.marca{display:flex;align-items:center;gap:8px;color:var(--logo)}.logo{height:18px;width:auto;display:block}
.marca span{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10px;letter-spacing:.2em;color:var(--mu);border-left:1px solid var(--ln);padding-left:8px;line-height:1}
h1{font-family:"Bricolage Grotesque",Inter,system-ui,sans-serif;font-weight:800;font-size:20px;letter-spacing:-.01em;margin:10px 0 0;line-height:1.15}
.sub{color:var(--mu);font-size:12px}
h2{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10.5px;text-transform:uppercase;letter-spacing:.18em;color:var(--act);margin:20px 0 8px;font-weight:500}
.card{background:var(--card);border:1px solid var(--ln);border-radius:16px;padding:4px 14px}
.row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--ln);flex-wrap:wrap}
.row:first-child{border-top:0}.row>div:first-child{min-width:0;flex:1 1 220px}
.nome{font-family:"Bricolage Grotesque",Inter,system-ui,sans-serif;font-weight:700;font-size:15px}
.bar{height:4px;background:var(--track);border-radius:9px;width:80px;overflow:hidden;flex:none}.bar i{display:block;height:100%;background:var(--act)}
.tag{display:inline-flex;align-items:center;gap:5px;font-size:11px;border:1px solid var(--ln);border-radius:999px;padding:2px 8px;color:var(--mu);white-space:nowrap;line-height:1.4}
.tag.ok{color:var(--act);border-color:var(--acb);background:var(--acs)}
.tag.wa::before{content:"";width:5px;height:5px;border-radius:50%;background:var(--wa);flex:none}
.tag.n{font-family:"JetBrains Mono",ui-monospace,monospace;min-width:22px;justify-content:center}
.novo{background:var(--ac);color:var(--on-ac);border-color:var(--ac);font-family:"JetBrains Mono",ui-monospace,monospace;font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;padding:2px 7px;margin-right:4px;vertical-align:2px}
.nv{padding:11px 0;border-top:1px solid var(--ln)}.nv:first-child{border-top:0}.nv b{display:block;font-size:13.5px}.nv p{margin:3px 0 0;color:var(--mu);font-size:12.5px}
button{font:inherit;font-size:13px;font-weight:500;border:1px solid var(--ln);background:transparent;color:var(--tx);border-radius:10px;padding:7px 12px;cursor:pointer;transition:border-color .15s,color .15s,background .15s}
button:hover{border-color:var(--act);color:var(--act)}button.p{background:var(--ac);border-color:var(--ac);color:var(--on-ac);font-weight:600}button.p:hover{background:#8ff5c8;border-color:#8ff5c8;color:var(--on-ac)}button:disabled{opacity:.6;cursor:wait}
.acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.muted{color:var(--mu)}.err{color:#d64545;font-size:12.5px;margin-top:10px}
</style></head><body><div class="w" id="app"><p class="muted">Carregando o painel da VINCIT…</p></div>
<script>
(function(){
var FILA=${JSON.stringify(CLAUDE_QUEUE_PROMPT)}, HUB=${JSON.stringify(HUB_URL)}, PAINEL=${JSON.stringify(CLAUDE_PANEL_URL)}, LOGO=${JSON.stringify(LOGO_SVG)};
var seq=0, wait={}, data=null, busy=false, erro="";
function send(m){ window.parent.postMessage(m,"*"); }
function req(method,params){ return new Promise(function(ok,no){ var id=++seq; wait[id]={ok:ok,no:no}; send({jsonrpc:"2.0",id:id,method:method,params:params||{}}); setTimeout(function(){ if(wait[id]){ delete wait[id]; no(new Error("sem resposta")); } },60000); }); }
function note(method,params){ send({jsonrpc:"2.0",method:method,params:params||{}}); }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
function tema(ctx){ if(ctx&&ctx.theme) document.documentElement.setAttribute("data-theme",ctx.theme); }
function fromResult(r){ if(!r) return null; if(r.structuredContent) return r.structuredContent; try{ var t=(r.content||[]).filter(function(c){return c.type==="text";})[0]; return t?JSON.parse(t.text):null; }catch(e){ return null; } }
window.addEventListener("message",function(ev){
  var m=ev.data; if(!m||m.jsonrpc!=="2.0") return;
  if(m.id!=null&&wait[m.id]&&!m.method){ var w=wait[m.id]; delete wait[m.id]; m.error?w.no(new Error(m.error.message||"erro")):w.ok(m.result); return; }
  if(m.method==="ui/notifications/tool-result"){ var d=fromResult(m.params); if(d){ data=d; draw(); } }
  else if(m.method==="ui/notifications/host-context-changed"){ tema(m.params); }
  else if(m.method==="ui/resource-teardown"&&m.id!=null){ send({jsonrpc:"2.0",id:m.id,result:{}}); }
  else if(m.id!=null&&m.method){ send({jsonrpc:"2.0",id:m.id,result:{}}); }
});
function atualizar(){ if(busy) return; busy=true; erro=""; draw();
  req("tools/call",{name:"comecar_no_hub",arguments:{}}).then(function(r){ var d=fromResult(r); if(d){ data=d; } }).catch(function(e){ erro="Não deu para atualizar agora ("+e.message+"). Peça ao Claude: Começar no HUB."; }).then(function(){ busy=false; draw(); });
}
function pedir(t){ req("ui/message",{role:"user",content:[{type:"text",text:t}]}).catch(function(){ erro="Copie e mande ao Claude: "+t; draw(); }); }
function abrir(u){ req("ui/open-link",{url:u}).catch(function(){ window.open(u,"_blank"); }); }

/* Responder sozinho: enquanto esta conversa estiver aberta, o painel olha a fila do HUB a cada 8 s
   (chamada direta ao conector, não gasta mensagem) e, se tiver pedido novo, manda o pedido na conversa. */
var auto=false, pedidos=0, vistos={}, ultimoEnvio=0;
try{ auto=localStorage.getItem("vincit_auto")==="1"; }catch(e){}
function setAuto(on){ auto=on; try{ localStorage.setItem("vincit_auto",on?"1":"0"); }catch(e){} draw(); if(on) olhar(); }
function olhar(){
  if(!auto) return;
  req("tools/call",{name:"listar_pedidos_ia",arguments:{}}).then(function(r){
    var d=fromResult(r)||{}, ps=(d.pedidos||[]).filter(function(x){ return x.status==="pending"; });
    pedidos=(d.pedidos||[]).length;
    var novos=ps.filter(function(x){ return !vistos[x.id]; });
    if(data&&data.pendencias) data.pendencias.pedidos_de_ia_na_fila=pedidos;
    /* pedido novo manda já; se um pedido ficar parado mais de 3 min, manda de novo */
    var parado=ps.length&&Date.now()-ultimoEnvio>180000;
    if(novos.length||parado){ ps.forEach(function(x){ vistos[x.id]=1; }); ultimoEnvio=Date.now();
      /* se houver mais de um painel nesta conversa, só um manda (trava de 20 s quando o navegador deixa) */
      var livre=true; try{ var t=+localStorage.getItem("vincit_envio")||0; livre=Date.now()-t>20000; if(livre) localStorage.setItem("vincit_envio",String(Date.now())); }catch(e){}
      if(livre) pedir(FILA); }
    draw();
  }).catch(function(){});
}
setInterval(olhar,8000);
window.__v={atualizar:atualizar,pedir:pedir,abrir:abrir,setAuto:setAuto};
/* selo Novo também para o que saiu ontem ou hoje (a 1a chamada já marca como visto) */
function recente(d){ if(!d) return false; var t=new Date(); t.setDate(t.getDate()-1); return String(d)>=t.toISOString().slice(0,10); }
function draw(){
  var el=document.getElementById("app");
  if(!data){ el.innerHTML='<p class="muted">Carregando o painel da VINCIT…</p>'; return; }
  var c=data.conta||{}, p=data.perfis||[], pe=data.pendencias||{}, nv=data.novidades||[], ul=data.ultimas||[];
  var h='<header><div class="marca">'+LOGO+'<span>HUB</span></div>'+
    '<button class="p" onclick="__v.atualizar()"'+(busy?' disabled':'')+'>'+(busy?'Atualizando…':'Atualizar')+'</button></header>'+
    '<h1>'+esc(c.nome||c.email||"Seu HUB")+'</h1><div class="sub">'+(c.plano?esc(c.plano)+' · ':'')+'versão '+esc(data.versao_ia||"")+'</div>';
  h+='<h2>Perfis</h2><div class="card">'+(p.length?p.map(function(x){ var pct=Math.max(0,Math.min(100,x.briefing_pronto_pct||0));
    return '<div class="row"><div><div class="nome">'+esc(x.perfil)+'</div>'+(x.nicho?'<div class="sub">'+esc(x.nicho)+'</div>':'')+'</div>'+
    '<div class="acts"><span class="sub">Briefing '+pct+'%</span><span class="bar"><i style="width:'+pct+'%"></i></span>'+
    '<span class="tag '+(x.manual_da_marca?'ok':'wa')+'">'+(x.manual_da_marca?'manual da marca':'sem manual')+'</span>'+
    '<span class="tag '+(x.instagram_conectado?'ok':'wa')+'">'+(x.instagram_conectado?'Instagram ligado':'Instagram desligado')+'</span></div></div>'; }).join(""):'<p class="muted">Nenhum perfil ainda.</p>')+'</div>';
  var ents=pe.entrevistas||[], fila=pe.pedidos_de_ia_na_fila||0;
  h+='<h2>Pendências</h2><div class="card">'+
    '<div class="row"><span>Pedidos de IA na fila</span><span class="acts"><span class="tag n '+(fila?'wa':'ok')+'">'+fila+'</span>'+(fila?'<button onclick="__v.pedir(\\'Responda os pedidos de IA do HUB\\')">Responder</button>':'')+'</span></div>'+
    ents.map(function(e){ return '<div class="row"><span>Entrevista '+esc(e.perfil)+'</span><span class="tag wa">'+esc(e.status)+'</span></div>'; }).join("")+'</div>'+
    '<p class="sub" style="margin:8px 2px 0"><label style="cursor:pointer"><input type="checkbox" '+(auto?'checked':'')+' onchange="__v.setAuto(this.checked)" style="accent-color:var(--act);vertical-align:-2px"> Mandar os pedidos do HUB nesta conversa</label> (o Claude pede para permitir cada envio). Para responder sozinho sem nada disso, os botões de IA do HUB abrem o painel publicado.</p>';
  var lista=nv.length?nv:ul;
  h+='<h2>Novidades de IA</h2><div class="card">'+(lista.length?lista.slice(0,4).map(function(n){ return '<div class="nv"><b>'+(nv.length||recente(n.data)?'<span class="tag novo">Novo</span> ':'')+esc(n.titulo)+'</b><p>'+esc(n.texto)+'</p></div>'; }).join(""):'<p class="muted">Sem novidades.</p>')+
    (nv.length?'':'<p class="sub" style="margin:6px 0 0">Nada novo desde a sua última visita.</p>')+'</div>';
  h+='<h2>O que fazer agora</h2><div class="acts">'+
    '<button onclick="__v.pedir(\\'Monte o pacote da semana\\')">Pacote da semana</button>'+
    '<button onclick="__v.pedir(\\'Quero fazer a entrevista de marca\\')">Entrevista de marca</button>'+
    '<button onclick="__v.pedir(\\'Faça a análise do perfil\\')">Análise do perfil</button>'+
    '<button onclick="__v.abrir(HUB)">Abrir o HUB</button></div>';
  if(erro) h+='<p class="err">'+esc(erro)+'</p>';
  el.innerHTML=h; size();
}
function size(){ note("ui/notifications/size-changed",{height:Math.ceil(document.documentElement.scrollHeight)}); }
if(window.ResizeObserver) new ResizeObserver(size).observe(document.body);
req("ui/initialize",{appInfo:{name:"vincit-painel",version:"1"},appCapabilities:{},protocolVersion:"2026-01-26"})
  .then(function(r){ tema(r&&r.hostContext); note("ui/notifications/initialized",{}); setTimeout(olhar,1500); })
  .catch(function(){ note("ui/notifications/initialized",{}); });
})();
</script></body></html>`;
