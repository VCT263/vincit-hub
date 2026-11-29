/**
 * Estilos de texto por nome (28/11), para pôr por cima do vídeo de quem fala.
 * Referência: o catálogo "20 estilos de texto animado que o Claude faz" do @fernanndods. A pessoa pede o estilo pelo nome,
 * troca o texto e exporta em WebM transparente, que cai em cima do vídeo no Editor, no Premiere ou no CapCut.
 * Ficaram de fora "texto atrás" e "número atrás" (precisam recortar a pessoa do fundo) e "máquina de escrever" (está no "nunca" do brief).
 * Atenção: o código das composições não usa "${" (os estilos ficam dentro de template strings).
 */
import type { ModeloHtml } from "./modelos-html";

const POS = { id: "posicao", type: "select", label: "Altura na tela", default: "meio", options: ["topo", "meio", "base"] };

const vars = (extra: object[]) => JSON.stringify(extra).replace(/'/g, "&#39;");

const doc = (o: { titulo: string; dur: number; variaveis: object[]; css: string; corpo: string; script: string; fundo?: boolean }) => `<!doctype html>
<html lang="pt-BR" data-composition-variables='${vars(o.variaveis)}'>
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<title>${o.titulo}</title>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700;800&family=Playfair+Display:ital,wght@0,700;1,400;1,500&family=Caveat:wght@600;700&family=Anton&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden;background:transparent}
#root{position:relative;width:1080px;height:1920px;overflow:hidden;background:transparent;font-family:Poppins,sans-serif;color:var(--tinta)}
.clip{position:absolute;inset:0}
#pos{position:absolute;left:0;right:0;top:860px;display:flex;justify-content:center}
.rv{overflow:hidden;display:inline-block}
.rv>div{display:inline-block}
.sh{text-shadow:0 4px 24px rgba(0,0,0,.35)}
${o.css}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${o.dur}" data-width="1080" data-height="1920">
<div class="clip" data-start="0" data-duration="${o.dur}">
${o.corpo}
</div>
</div>
<script>
var V=(window.__hyperframes&&window.__hyperframes.getVariables)?window.__hyperframes.getVariables():{};
function v(k,d){return V[k]!=null&&V[k]!==""?V[k]:d}
var R=document.documentElement.style;R.setProperty('--tinta',v('tinta','#FFFFFF'));R.setProperty('--cor',v('cor','#E8242B'));
var P={topo:420,meio:860,base:1220};var pe=document.getElementById('pos');if(pe)pe.style.top=(P[v('posicao','meio')]||860)+'px';
function txt(sel,k,d){var e=document.querySelector(sel);if(e)e.textContent=v(k,d);return e}
function partes(sel,k,d,por){var e=document.querySelector(sel);if(!e)return[];e.textContent='';var arr=por==='letra'?String(v(k,d)).split(''):String(v(k,d)).split(/\\s+/);return arr.map(function(p,i){var s=document.createElement('span');s.style.display='inline-block';s.textContent=por==='letra'?(p===' '?'\\u00a0':p):p;e.appendChild(s);if(por!=='letra'&&i<arr.length-1)e.appendChild(document.createTextNode(' '));return s})}
function caber(el,max,larg){var n=String(el.textContent).length||1;el.style.fontSize=Math.min(max,Math.floor(larg/(n*0.62)))+'px'}
function abre(w,t,d,e){tl.fromTo(w,{xPercent:-100},{xPercent:0,duration:d,ease:e||'power3.inOut'},t);tl.fromTo(w.firstElementChild,{xPercent:100},{xPercent:0,duration:d,ease:e||'power3.inOut'},t)}
var tl=gsap.timeline({paused:true});var D=${o.dur};
${o.script}
window.__timelines=window.__timelines||{};window.__timelines["main"]=tl;tl.seek(0);
</script>
</body>
</html>`;

/* 1 · Palavra gigante: entra passando do ponto, respira e sai crescendo */
const gigante = doc({
  titulo: "Palavra gigante", dur: 2.2,
  variaveis: [{ id: "texto", type: "string", label: "Palavra", default: "GIGANTE" }, POS, { id: "tinta", type: "color", label: "Cor do texto", default: "#FFFFFF" }],
  css: `#g{font-weight:800;font-size:220px;line-height:1;letter-spacing:-.02em;text-transform:uppercase;white-space:nowrap}`,
  corpo: `<div id="pos"><div id="g" class="sh"></div></div>`,
  script: `var g=txt('#g','texto','GIGANTE');caber(g,240,1000);
tl.fromTo(g,{scale:.55,opacity:0},{scale:1.07,opacity:1,duration:.2,ease:'power3.out'},0);
tl.to(g,{scale:1,duration:.16,ease:'power2.inOut'},.2);
tl.to(g,{scale:1.04,duration:D-.6,ease:'none'},.36);
tl.to(g,{scale:1.3,opacity:0,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 2 · Texto vazado: contorno que entra letra a letra e se enche de cor da esquerda para a direita */
const vazado = doc({
  titulo: "Texto vazado", dur: 2.5,
  variaveis: [{ id: "texto", type: "string", label: "Palavra", default: "VAZADO" }, POS, { id: "tinta", type: "color", label: "Contorno", default: "#FFFFFF" }, { id: "cor", type: "color", label: "Preenchimento", default: "#E8242B" }],
  css: `.w{position:relative;font-weight:800;font-size:200px;line-height:1;text-transform:uppercase;white-space:nowrap}
#o{color:transparent;-webkit-text-stroke:5px var(--tinta)}
#f{position:absolute;left:0;top:0}#f>div{color:var(--cor)}`,
  corpo: `<div id="pos"><div class="w"><div id="o"></div><div id="f" class="rv"><div></div></div></div></div>`,
  script: `var L=partes('#o','texto','VAZADO','letra');var o=document.getElementById('o');caber(o,210,980);document.querySelector('.w').style.fontSize=o.style.fontSize;
document.querySelector('#f>div').textContent=v('texto','VAZADO');document.querySelector('#f>div').style.fontSize=o.style.fontSize;
tl.fromTo(L,{yPercent:60,opacity:0},{yPercent:0,opacity:1,duration:.35,ease:'power3.out',stagger:.04},0);
abre(document.getElementById('f'),.75,.6);
tl.to('.w',{y:-30,opacity:0,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 3 · Texto de vidro: cartão translúcido com borda clara */
const vidro = doc({
  titulo: "Texto de vidro", dur: 2.5,
  variaveis: [{ id: "texto", type: "string", label: "Texto", default: "Texto de vidro" }, POS, { id: "tinta", type: "color", label: "Cor do texto", default: "#FFFFFF" }],
  css: `#c{padding:26px 44px;border-radius:30px;background:rgba(255,255,255,.2);border:2px solid rgba(255,255,255,.55);box-shadow:0 12px 40px rgba(0,0,0,.18);font-weight:600;font-size:66px;white-space:nowrap}`,
  corpo: `<div id="pos"><div id="c" class="sh"></div></div>`,
  script: `txt('#c','texto','Texto de vidro');
tl.fromTo('#c',{y:50,scale:.9,opacity:0},{y:0,scale:1,opacity:1,duration:.45,ease:'back.out(2)'},0);
tl.to('#c',{y:-6,duration:D-.7,ease:'sine.inOut'},.45);
tl.to('#c',{y:-40,opacity:0,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 4 · Texto em arco: texto que gira em círculo em volta de um ponto */
const arco = doc({
  titulo: "Texto em arco", dur: 3,
  variaveis: [{ id: "texto", type: "string", label: "Texto (repete em volta)", default: "TEXTO EM ARCO" }, POS, { id: "tinta", type: "color", label: "Cor do texto", default: "#FFFFFF" }, { id: "cor", type: "color", label: "Ponto do meio", default: "#E8242B" }],
  css: `#a{position:relative;width:560px;height:560px}#rg{position:absolute;inset:0}
#rg span{position:absolute;left:50%;top:50%;width:40px;margin-left:-20px;height:52px;margin-top:-26px;text-align:center;font-weight:700;font-size:44px;line-height:52px;color:var(--tinta)}
#pt{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:var(--cor)}`,
  corpo: `<div id="pos"><div id="a" class="sh"><div id="rg"></div><div id="pt"></div></div></div>`,
  script: `var t=String(v('texto','TEXTO EM ARCO')).toUpperCase()+' • ';var n=t.length*Math.max(1,Math.round(2*Math.PI*240/33/t.length));var rg=document.getElementById('rg');
for(var i=0;i<n;i++){var c=t.charAt(i%t.length);var e=document.createElement('span');e.textContent=c===' '?'\u00a0':c;e.style.transform='rotate('+(i*360/n)+'deg) translateY(-240px)';rg.appendChild(e)}
tl.fromTo('#rg',{scale:.6,opacity:0},{scale:1,opacity:1,duration:.45,ease:'back.out(1.8)'},0);
tl.fromTo('#pt',{scale:0},{scale:1,duration:.35,ease:'back.out(3)'},.12);
tl.fromTo('#rg',{rotation:-40},{rotation:80,duration:D,ease:'none'},0);
tl.to('#a',{scale:1.15,opacity:0,duration:.22,ease:'power3.in'},D-.24);`,
});

/* 5 · Manuscrita: letra de mão que se escreve da esquerda para a direita, com sublinhado */
const manuscrita = doc({
  titulo: "Manuscrita", dur: 2.6,
  variaveis: [{ id: "texto", type: "string", label: "Texto", default: "do seu jeito" }, POS, { id: "tinta", type: "color", label: "Cor do texto", default: "#FFFFFF" }, { id: "cor", type: "color", label: "Sublinhado", default: "#E8242B" }],
  css: `#m{position:relative;font-family:Caveat,cursive;font-weight:700;font-size:150px;line-height:1.05;white-space:nowrap}
#u{position:absolute;left:4%;right:4%;bottom:-6px;height:12px;border-radius:6px;background:var(--cor);transform-origin:0 50%;transform:rotate(-1.5deg) scaleX(0)}`,
  corpo: `<div id="pos"><div id="m" class="sh"><div class="rv"><div id="t"></div></div><div id="u"></div></div></div>`,
  script: `txt('#t','texto','do seu jeito');
abre(document.querySelector('#m .rv'),0,.9,'power2.inOut');
tl.fromTo('#u',{scaleX:0,rotation:-1.5},{scaleX:1,rotation:-1.5,duration:.4,ease:'power2.out'},.85);
tl.to('#m',{y:-30,opacity:0,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 6 · Seta com nota: seta desenhada à mão apontando para algo, com a nota na ponta */
const seta = doc({
  titulo: "Seta com nota", dur: 2.8,
  variaveis: [{ id: "texto", type: "string", label: "Nota", default: "olha isso" }, POS, { id: "lado", type: "select", label: "A seta aponta para", default: "esquerda", options: ["esquerda", "direita"] }, { id: "tinta", type: "color", label: "Cor", default: "#FFFFFF" }],
  css: `#s{position:relative;width:1080px;height:360px}#s svg{position:absolute;left:250px;top:40px;width:420px;height:300px;overflow:visible}
#n{position:absolute;right:70px;bottom:300px;max-width:560px;text-align:right;font-family:Caveat,cursive;font-weight:700;font-size:92px;line-height:.95}`,
  corpo: `<div id="pos"><div id="s"><svg viewBox="0 0 420 300"><path id="p" d="M400,30 C300,20 180,60 120,170 C100,205 90,235 70,270" fill="none" stroke="var(--tinta)" stroke-width="9" stroke-linecap="round"/><path id="h" d="M40,225 L70,272 L118,248" fill="none" stroke="var(--tinta)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg><div id="n" class="sh"></div></div></div>`,
  script: `txt('#n','texto','olha isso');var n=document.getElementById('n');if(String(n.textContent).length>16)n.style.fontSize='76px';if(v('lado','esquerda')==='direita'){var sv=document.querySelector('#s svg');sv.style.transform='scaleX(-1)';sv.style.left='410px';n.style.right='auto';n.style.left='70px';n.style.textAlign='left'}
var p=document.getElementById('p'),h=document.getElementById('h');[p,h].forEach(function(e){var l=e.getTotalLength();e.style.strokeDasharray=l;e.style.strokeDashoffset=l});
tl.fromTo('#n',{y:30,opacity:0,rotation:-6},{y:0,opacity:1,rotation:-3,duration:.35,ease:'back.out(2.2)'},0);
tl.to(p,{strokeDashoffset:0,duration:.5,ease:'power2.inOut'},.2);
tl.to(h,{strokeDashoffset:0,duration:.18,ease:'power2.out'},.68);
tl.to('#s',{opacity:0,y:-20,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 7 · Intertítulo: "Passo 1." em serifa itálica + frase em sans, sobe por máscara */
const intertitulo = doc({
  titulo: "Intertítulo (passo)", dur: 2.6,
  variaveis: [{ id: "numero", type: "string", label: "Número", default: "Passo 1." }, { id: "texto", type: "string", label: "Frase", default: "Monta o ambiente" }, POS, { id: "tinta", type: "color", label: "Cor do texto", default: "#FFFFFF" }],
  css: `#it{display:flex;gap:22px;align-items:baseline;white-space:nowrap}
.k{overflow:hidden;padding-bottom:12px}.k>div{display:inline-block}
#n{font-family:"Playfair Display",serif;font-style:italic;font-weight:500;font-size:80px}
#t{font-weight:700;font-size:76px}`,
  corpo: `<div id="pos"><div id="it" class="sh"><div class="k"><div id="n"></div></div><div class="k"><div id="t"></div></div></div></div>`,
  script: `txt('#n','numero','Passo 1.');txt('#t','texto','Monta o ambiente');
tl.fromTo(['#n','#t'],{yPercent:110},{yPercent:0,duration:.55,ease:'expo.out',stagger:.12},0);
tl.to('#it',{y:-8,duration:D-.8,ease:'none'},.6);
tl.to(['#n','#t'],{yPercent:-110,duration:.24,ease:'power3.in',stagger:.05},D-.3);`,
});

/* 8 · Manchetes: duas faixas inclinadas correndo em sentidos opostos */
const manchetes = doc({
  titulo: "Manchetes", dur: 3,
  variaveis: [{ id: "texto", type: "string", label: "Faixa de cima", default: "MANCHETE" }, { id: "apoio", type: "string", label: "Faixa de baixo", default: "VINCIT HUB" }, POS, { id: "tinta", type: "color", label: "Faixa clara", default: "#FFFFFF" }, { id: "cor", type: "color", label: "Faixa de cor", default: "#E8242B" }],
  css: `#mc{position:relative;width:1080px;height:300px;transform:rotate(-6deg)}
.b{position:absolute;left:-200px;width:1480px;height:120px;overflow:hidden;display:flex;align-items:center}
.b>div{white-space:nowrap;font-weight:800;font-size:84px;letter-spacing:.02em}
#b1{top:20px;background:var(--tinta)}#b1>div{color:#111}
#b2{top:150px;background:var(--cor)}#b2>div{color:#fff}`,
  corpo: `<div id="pos"><div id="mc"><div class="b" id="b1"><div id="t1"></div></div><div class="b" id="b2"><div id="t2"></div></div></div></div>`,
  script: `var a=String(v('texto','MANCHETE')).toUpperCase(),b=String(v('apoio','VINCIT HUB')).toUpperCase();document.getElementById('t1').textContent=(a+'  •  ').repeat(12);document.getElementById('t2').textContent=(b+'  •  ').repeat(12);
tl.fromTo('#b1',{xPercent:-110},{xPercent:0,duration:.4,ease:'power4.out'},0);
tl.fromTo('#b2',{xPercent:110},{xPercent:0,duration:.4,ease:'power4.out'},.08);
tl.fromTo('#t1',{x:0},{x:-700,duration:D,ease:'none'},0);
tl.fromTo('#t2',{x:-700},{x:0,duration:D,ease:'none'},0);
tl.to('#b1',{xPercent:110,duration:.25,ease:'power3.in'},D-.27);tl.to('#b2',{xPercent:-110,duration:.25,ease:'power3.in'},D-.27);`,
});

/* 9 · Título no topo: título fixo no alto, com um traço que desce até quem fala */
const topo = doc({
  titulo: "Título no topo", dur: 3,
  variaveis: [{ id: "texto", type: "string", label: "Título", default: "O título fica no topo" }, { id: "tinta", type: "color", label: "Cor", default: "#FFFFFF" }],
  css: `#tt{position:absolute;left:90px;right:90px;top:300px;text-align:center}
#tt .k{overflow:hidden;display:inline-block;padding-bottom:10px}#tt .k>div{display:inline-block;font-weight:700;font-size:74px;line-height:1.1}
#tt svg{display:block;margin:6px auto 0;width:120px;height:240px;overflow:visible}`,
  corpo: `<div id="tt" class="sh"><div class="k"><div id="t"></div></div><svg viewBox="0 0 120 240"><path id="ln" d="M60,6 C70,70 30,130 64,232" fill="none" stroke="var(--tinta)" stroke-width="5" stroke-linecap="round"/></svg></div>`,
  script: `txt('#t','texto','O título fica no topo');var ln=document.getElementById('ln');var l=ln.getTotalLength();ln.style.strokeDasharray=l;ln.style.strokeDashoffset=l;
tl.fromTo('#t',{yPercent:110},{yPercent:0,duration:.55,ease:'expo.out'},0);
tl.to(ln,{strokeDashoffset:0,duration:.5,ease:'power2.inOut'},.35);
tl.to('#tt',{opacity:0,y:-24,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 10 · Citação: aspas grandes na cor da marca e a frase em serifa itálica */
const citacao = doc({
  titulo: "Citação", dur: 3,
  variaveis: [{ id: "texto", type: "string", label: "Frase", default: "Crie do seu jeito." }, POS, { id: "tinta", type: "color", label: "Cor da frase", default: "#FFFFFF" }, { id: "cor", type: "color", label: "Aspas", default: "#E8242B" }],
  css: `#q{position:relative;max-width:900px;text-align:left}
#as{position:absolute;left:-14px;top:-230px;font-family:"Playfair Display",serif;font-weight:700;font-size:380px;line-height:1;color:var(--cor)}
#q .k{overflow:hidden;padding-bottom:14px}#q .k>div{font-family:"Playfair Display",serif;font-style:italic;font-weight:500;font-size:92px;line-height:1.08}`,
  corpo: `<div id="pos"><div id="q" class="sh"><div id="as">“</div><div class="k"><div id="t"></div></div></div></div>`,
  script: `txt('#t','texto','Crie do seu jeito.');
tl.fromTo('#as',{scale:.3,opacity:0,rotation:-20},{scale:1,opacity:1,rotation:0,duration:.4,ease:'back.out(2.4)'},0);
tl.fromTo('#t',{yPercent:110},{yPercent:0,duration:.6,ease:'expo.out'},.15);
tl.to('#q',{opacity:0,y:-24,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 11 · Carimbo: bate na tela inclinado e treme */
const carimbo = doc({
  titulo: "Carimbo", dur: 2.2,
  variaveis: [{ id: "texto", type: "string", label: "Palavra", default: "APROVADO" }, POS, { id: "cor", type: "color", label: "Cor do carimbo", default: "#FFFFFF" }],
  css: `#cb{padding:16px 40px;border:9px solid var(--cor);border-radius:18px;color:var(--cor);font-weight:800;font-size:118px;line-height:1;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;transform:rotate(-8deg)}`,
  corpo: `<div id="pos"><div id="cb" class="sh"></div></div>`,
  script: `txt('#cb','texto','APROVADO');
tl.fromTo('#cb',{scale:1.9,opacity:0,rotation:-14},{scale:1,opacity:1,rotation:-8,duration:.16,ease:'power4.in'},0);
tl.to('#cb',{x:10,duration:.04,ease:'none',yoyo:true,repeat:3},.16);
tl.to('#cb',{opacity:0,scale:1.08,duration:.18,ease:'power3.in'},D-.2);`,
});

/* 12 · Etiqueta de nome: caixa branca com o nome e uma pílula de cor com o cargo */
const etiqueta = doc({
  titulo: "Etiqueta de nome", dur: 3,
  variaveis: [{ id: "texto", type: "string", label: "Nome", default: "Alanis Gomes" }, { id: "apoio", type: "string", label: "Cargo ou assunto", default: "fundadora da ISYS" }, { id: "posicao", type: "select", label: "Altura na tela", default: "base", options: ["topo", "meio", "base"] }, { id: "cor", type: "color", label: "Pílula", default: "#E8242B" }],
  css: `#pos{justify-content:flex-start;padding-left:90px}
#et{display:flex;flex-direction:column;align-items:flex-start;gap:12px}
#nm{background:#fff;color:#111;border-radius:16px;padding:14px 28px;font-weight:700;font-size:62px;white-space:nowrap}
#cg{background:var(--cor);color:#fff;border-radius:999px;padding:8px 24px;font-weight:500;font-size:36px;white-space:nowrap}`,
  corpo: `<div id="pos"><div id="et"><div id="nm"></div><div id="cg"></div></div></div>`,
  script: `txt('#nm','texto','Alanis Gomes');txt('#cg','apoio','fundadora da ISYS');
tl.fromTo(['#nm','#cg'],{x:-60,opacity:0},{x:0,opacity:1,duration:.4,ease:'power3.out',stagger:.1},0);
tl.to(['#nm','#cg'],{x:-60,opacity:0,duration:.2,ease:'power3.in',stagger:.05},D-.27);`,
});

/* 13 · Contador: o número conta até o valor, com rótulo e linha de progresso */
const contador = doc({
  titulo: "Contador", dur: 2.6,
  variaveis: [{ id: "numero", type: "string", label: "Número", default: "19" }, { id: "texto", type: "string", label: "Rótulo", default: "ESTILOS" }, POS, { id: "tinta", type: "color", label: "Cor do número", default: "#FFFFFF" }, { id: "cor", type: "color", label: "Linha", default: "#E8242B" }],
  css: `#ct{display:flex;flex-direction:column;align-items:center}
#nu{font-weight:800;font-size:300px;line-height:.95;font-variant-numeric:tabular-nums;white-space:nowrap}
#rt{font-weight:500;font-size:34px;letter-spacing:.4em;margin-top:6px}
#ln{width:420px;height:8px;background:rgba(255,255,255,.25);margin-top:22px;border-radius:4px;overflow:hidden}#ln>div{width:100%;height:100%;background:var(--cor);transform-origin:0 50%}`,
  corpo: `<div id="pos"><div id="ct" class="sh"><div id="nu"></div><div id="rt"></div><div id="ln"><div></div></div></div></div>`,
  script: `txt('#rt','texto','ESTILOS');var raw=String(v('numero','19'));var m=raw.match(/\\d[\\d.]*/);var nu=document.getElementById('nu');nu.textContent=raw;caber(nu,300,1000);
if(m&&raw.indexOf(',')<0){var alvo=parseInt(m[0].replace(/\\./g,''),10),pre=raw.slice(0,m.index),pos=raw.slice(m.index+m[0].length),o={n:0};
var mostra=function(){nu.textContent=pre+Math.round(o.n).toLocaleString('pt-BR')+pos};mostra();tl.to(o,{n:alvo,duration:1.1,ease:'power2.out',onUpdate:mostra},.1)}
tl.fromTo('#ct',{y:40,opacity:0},{y:0,opacity:1,duration:.3,ease:'power3.out'},0);
tl.fromTo('#ln>div',{scaleX:0},{scaleX:1,duration:1.1,ease:'power2.out'},.1);
tl.to('#ct',{y:-30,opacity:0,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 14 · Marcação: marca-texto que passa por trás da frase */
const marcacao = doc({
  titulo: "Marcação", dur: 2.5,
  variaveis: [{ id: "texto", type: "string", label: "Frase", default: "isso muda tudo" }, POS, { id: "tinta", type: "color", label: "Cor do texto", default: "#111111" }, { id: "cor", type: "color", label: "Marca-texto", default: "#FFE14D" }],
  css: `#mk{position:relative;padding:6px 22px;transform:rotate(-1.5deg)}
#bg{position:absolute;inset:0;background:var(--cor);border-radius:6px;transform-origin:0 50%}
#t{position:relative;font-weight:700;font-size:92px;white-space:nowrap}`,
  corpo: `<div id="pos"><div id="mk"><div id="bg"></div><div id="t"></div></div></div>`,
  script: `txt('#t','texto','isso muda tudo');
tl.fromTo('#bg',{scaleX:0},{scaleX:1,duration:.4,ease:'power3.inOut'},0);
tl.fromTo('#t',{opacity:0,y:12},{opacity:1,y:0,duration:.25,ease:'power3.out'},.18);
tl.to('#mk',{opacity:0,y:-20,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 15 · Legenda amarela: até 3 palavras, uma de cada vez, com pulo */
const legenda = doc({
  titulo: "Legenda amarela", dur: 2,
  variaveis: [{ id: "texto", type: "string", label: "Palavras (até 3)", default: "ISSO É LEGENDA" }, POS, { id: "tinta", type: "color", label: "Cor", default: "#FFD400" }],
  css: `#lg{font-weight:800;font-size:104px;line-height:1;text-transform:uppercase;white-space:nowrap;text-shadow:0 5px 0 rgba(0,0,0,.55),0 0 30px rgba(0,0,0,.35)}`,
  corpo: `<div id="pos"><div id="lg"></div></div>`,
  script: `var W=partes('#lg','texto','ISSO É LEGENDA','palavra');caber(document.getElementById('lg'),110,980);
tl.fromTo(W,{scale:.7,opacity:0},{scale:1,opacity:1,duration:.22,ease:'back.out(3)',stagger:.16},0);
tl.to('#lg',{opacity:0,duration:.12,ease:'none'},D-.14);`,
});

/* 16 · Tela dividida: papel quadriculado em cima com passo e objeto, rosto embaixo (a metade de baixo fica transparente) */
const dividida = doc({
  titulo: "Tela dividida", dur: 3,
  variaveis: [{ id: "numero", type: "string", label: "Número", default: "Passo 1." }, { id: "texto", type: "string", label: "Frase", default: "Monta o ambiente" }, { id: "objeto", type: "string", label: "Objeto (emoji ou palavra)", default: "📁" }, { id: "legenda", type: "string", label: "Nome do objeto", default: "Editor de vídeo" }, { id: "fundo", type: "color", label: "Papel", default: "#F4F1EA" }, { id: "tinta", type: "color", label: "Texto", default: "#1A1A1A" }],
  css: `#pp{position:absolute;left:0;top:0;width:1080px;height:960px;background-color:var(--fundo);background-image:linear-gradient(rgba(0,0,0,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(0,0,0,.06) 1px,transparent 1px);background-size:36px 36px}
#hd{position:absolute;left:0;right:0;top:260px;display:flex;justify-content:center;gap:18px;align-items:baseline;white-space:nowrap}
#hd .k{overflow:hidden;padding-bottom:10px}#hd .k>div{display:inline-block}
#n{font-family:"Playfair Display",serif;font-style:italic;font-weight:500;font-size:64px}#t{font-weight:700;font-size:62px}
#ob{position:absolute;left:0;right:0;top:420px;display:flex;flex-direction:column;align-items:center;gap:16px}
#ic{width:240px;height:240px;border-radius:52px;background:#fff;box-shadow:0 18px 50px rgba(0,0,0,.12);display:flex;align-items:center;justify-content:center;font-size:140px;font-weight:800}
#lb{font-weight:600;font-size:34px}`,
  corpo: `<div id="pp"><div id="hd"><div class="k"><div id="n"></div></div><div class="k"><div id="t"></div></div></div><div id="ob"><div id="ic"></div><div id="lb"></div></div></div>`,
  script: `document.getElementById('pp').style.setProperty('--fundo',v('fundo','#F4F1EA'));txt('#n','numero','Passo 1.');txt('#t','texto','Monta o ambiente');txt('#lb','legenda','Editor de vídeo');
var ic=txt('#ic','objeto','📁');if(String(ic.textContent).length>3){ic.style.fontSize='54px';ic.style.width='auto';ic.style.padding='0 48px'}
tl.fromTo(['#n','#t'],{yPercent:110},{yPercent:0,duration:.5,ease:'expo.out',stagger:.1},0);
tl.fromTo('#ic',{scale:0,rotation:-10},{scale:1,rotation:0,duration:.45,ease:'back.out(2.2)'},.25);
tl.fromTo('#lb',{opacity:0,y:12},{opacity:1,y:0,duration:.25,ease:'power3.out'},.5);
tl.to('#ic',{y:-10,duration:D-1,ease:'sine.inOut'},.7);`,
});


/* 17 · Título empilhado: palavras pequenas à mão em volta de uma palavra enorme e condensada (referência: Revisor, @midtrack.co) */
const empilhado = doc({
  titulo: "Título empilhado", dur: 2.6,
  variaveis: [{ id: "antes", type: "string", label: "Antes (à mão)", default: "o seu" }, { id: "texto", type: "string", label: "Palavra grande", default: "CLAUDE" }, { id: "depois", type: "string", label: "Depois (à mão)", default: "em um editor" }, POS, { id: "cor", type: "color", label: "Palavra grande", default: "#F2C230" }, { id: "tinta", type: "color", label: "Palavras à mão", default: "#FFFFFF" }],
  css: `#ep{position:relative;display:flex;flex-direction:column;align-items:center}
#big{font-family:Anton,Impact,sans-serif;font-size:250px;line-height:.9;color:var(--cor);text-transform:uppercase;white-space:nowrap;text-shadow:0 8px 30px rgba(0,0,0,.35)}
.hw{position:relative;z-index:2;font-family:Caveat,cursive;font-weight:700;font-size:78px;line-height:1;white-space:nowrap}
#a1{margin-bottom:-40px;margin-left:200px;transform:rotate(-4deg)}#a2{margin-top:-34px;margin-left:-160px;transform:rotate(-3deg)}`,
  corpo: `<div id="pos"><div id="ep"><div id="a1" class="hw sh"></div><div id="big"></div><div id="a2" class="hw sh"></div></div></div>`,
  script: `txt('#a1','antes','o seu');txt('#a2','depois','em um editor');var L=partes('#big','texto','CLAUDE','letra');caber(document.getElementById('big'),260,1150);
tl.fromTo(L,{yPercent:40,scale:1.25,opacity:0},{yPercent:0,scale:1,opacity:1,duration:.4,ease:'expo.out',stagger:.035},0);
tl.fromTo('#a1',{opacity:0,x:-30},{opacity:1,x:0,duration:.3,ease:'power3.out'},.2);
tl.fromTo('#a2',{opacity:0,x:30},{opacity:1,x:0,duration:.3,ease:'power3.out'},.42);
tl.to('#ep',{scale:1.04,duration:D-.7,ease:'none'},.4);
tl.to('#ep',{opacity:0,y:-30,duration:.2,ease:'power3.in'},D-.22);`,
});

/* ---- Funções vistas em reels de edição com IA (28/11): régua, mapa, busca, pílulas, capa de revista, cadeia e antes/depois ---- */

/* 18 · Régua: uma linha com marcas se desenha medindo algo e o número conta até a medida (ref.: piscina medida, @eightsenses.media) */
const regua = doc({
  titulo: "Régua (medida)", dur: 3,
  variaveis: [
    { id: "numero", type: "string", label: "Medida", default: "112" },
    { id: "unidade", type: "string", label: "Unidade", default: "cm" },
    { id: "texto", type: "string", label: "O que foi medido", default: "do ombro à barra" },
    { id: "orientacao", type: "select", label: "Direção", default: "vertical", options: ["vertical", "horizontal"] },
    { id: "x", type: "string", label: "Início X (px, 0 a 1080)", default: "780" },
    { id: "y", type: "string", label: "Início Y (px, 0 a 1920)", default: "420" },
    { id: "comprimento", type: "string", label: "Comprimento (px)", default: "1000" },
    { id: "tinta", type: "color", label: "Régua e texto", default: "#FFFFFF" },
    { id: "cor", type: "color", label: "Número", default: "#E8242B" },
  ],
  css: `.rl{position:absolute;background:var(--tinta);box-shadow:0 2px 12px rgba(0,0,0,.35)}
#lb{position:absolute;white-space:nowrap;background:rgba(0,0,0,.45);border-radius:28px;padding:20px 30px 22px;text-shadow:0 2px 12px rgba(0,0,0,.35)}
#nu{font-weight:800;font-size:150px;line-height:.9;color:var(--cor);font-variant-numeric:tabular-nums}
#un{font-weight:700;font-size:64px;margin-left:10px;color:var(--tinta)}
#sb{font-weight:500;font-size:36px;margin-top:10px;color:var(--tinta)}`,
  corpo: `<div id="rg"></div><div id="lb"><div><span id="nu"></span><span id="un"></span></div><div id="sb"></div></div>`,
  script: `var HZ=v('orientacao','vertical')==='horizontal';var X=parseFloat(v('x','780'))||780,Y=parseFloat(v('y','420'))||420,L=Math.max(160,Math.min(1700,parseFloat(v('comprimento','1000'))||1000));
var rg=document.getElementById('rg');function el(css){var e=document.createElement('div');e.className='rl';for(var k in css)e.style[k]=css[k];rg.appendChild(e);return e}
var ln=HZ?el({left:X+'px',top:(Y-3)+'px',width:L+'px',height:'6px',transformOrigin:'0 50%'}):el({left:(X-3)+'px',top:Y+'px',width:'6px',height:L+'px',transformOrigin:'50% 0'});
var c1=HZ?el({left:(X-3)+'px',top:(Y-40)+'px',width:'6px',height:'80px'}):el({left:(X-40)+'px',top:(Y-3)+'px',width:'80px',height:'6px'});
var c2=HZ?el({left:(X+L-3)+'px',top:(Y-40)+'px',width:'6px',height:'80px'}):el({left:(X-40)+'px',top:(Y+L-3)+'px',width:'80px',height:'6px'});
var tk=[],n=Math.floor(L/50);for(var i=1;i<n;i++){var g=i%5===0?34:18;tk.push(HZ?el({left:(X+i*50-1)+'px',top:(Y+3)+'px',width:'3px',height:g+'px'}):el({left:(X+3)+'px',top:(Y+i*50-1)+'px',width:g+'px',height:'3px'}))}
txt('#un','unidade','cm');txt('#sb','texto','do ombro à barra');var lb=document.getElementById('lb');
if(HZ){lb.style.left=(X+L/2)+'px';lb.style.top=(Y-60)+'px';lb.style.transform='translate(-50%,-100%)';lb.style.textAlign='center'}
else if(X>540){lb.style.left=(X-60)+'px';lb.style.top=(Y+L/2)+'px';lb.style.transform='translate(-100%,-50%)';lb.style.textAlign='right'}
else{lb.style.left=(X+60)+'px';lb.style.top=(Y+L/2)+'px';lb.style.transform='translate(0,-50%)'}
var raw=String(v('numero','112'));var nu=document.getElementById('nu');nu.textContent=raw;var num=parseFloat(raw.replace(',','.'));
if(!isNaN(num)){var dec=(raw.split(/[.,]/)[1]||'').length,o={n:0};var mostra=function(){nu.textContent=o.n.toFixed(dec).replace('.',raw.indexOf(',')>=0?',':'.')};mostra();tl.to(o,{n:num,duration:1.2,ease:'power2.out',onUpdate:mostra},.35)}
tl.fromTo(c1,HZ?{scaleY:0}:{scaleX:0},HZ?{scaleY:1,duration:.25,ease:'back.out(3)'}:{scaleX:1,duration:.25,ease:'back.out(3)'},0);
tl.fromTo(ln,HZ?{scaleX:0}:{scaleY:0},HZ?{scaleX:1,duration:1.2,ease:'power2.inOut'}:{scaleY:1,duration:1.2,ease:'power2.inOut'},.12);
tk.forEach(function(t,i){tl.fromTo(t,{opacity:0},{opacity:1,duration:.05},.12+1.2*(i+1)/n)});
tl.fromTo(c2,HZ?{scaleY:0}:{scaleX:0},HZ?{scaleY:1,duration:.25,ease:'back.out(3)'}:{scaleX:1,duration:.25,ease:'back.out(3)'},1.3);
tl.fromTo(lb,{opacity:0},{opacity:1,duration:.3,ease:'power2.out'},.3);
tl.to(['#rg','#lb'],{opacity:0,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 19 · Mapa com pino: ruas se desenham, a rota corre até o pino, que cai e pulsa, e o endereço entra embaixo (ref.: mapa de Marbella, @eightsenses.media) */
const mapa = doc({
  titulo: "Mapa com pino", dur: 3.5,
  variaveis: [
    { id: "texto", type: "string", label: "Lugar", default: "Loja ISYS" },
    { id: "apoio", type: "string", label: "Endereço ou cidade", default: "Centro · Divinópolis" },
    POS,
    { id: "fundo", type: "color", label: "Mapa", default: "#F2EEE7" },
    { id: "tinta", type: "color", label: "Texto", default: "#1A1A1A" },
    { id: "cor", type: "color", label: "Rota e pino", default: "#E8242B" },
  ],
  css: `#mp{position:relative;width:820px;height:820px;border-radius:56px;overflow:hidden;background:var(--fundo);box-shadow:0 30px 80px rgba(0,0,0,.35)}
#mp svg{position:absolute;inset:0}
.blk{fill:rgba(0,0,0,.05)}.rua{fill:none;stroke:#fff;stroke-linecap:round}.av{stroke-width:30}.rm{stroke-width:14}
#rota{fill:none;stroke:var(--cor);stroke-width:12;stroke-linecap:round;stroke-dasharray:1 0}
#pin{position:absolute;left:560px;top:300px;width:96px;height:96px;margin:-96px 0 0 -48px;border-radius:50% 50% 50% 0;background:var(--cor);transform:rotate(-45deg);box-shadow:0 10px 24px rgba(0,0,0,.3)}
#pin:after{content:"";position:absolute;left:30px;top:30px;width:36px;height:36px;border-radius:50%;background:var(--fundo)}
#pz{position:absolute;left:560px;top:300px;width:60px;height:24px;margin:-12px 0 0 -30px;border-radius:50%;border:5px solid var(--cor);opacity:0}
#cd{position:absolute;left:40px;right:40px;bottom:40px;background:#fff;border-radius:32px;padding:30px 36px;box-shadow:0 10px 30px rgba(0,0,0,.12)}
#lg{font-weight:700;font-size:54px;color:var(--tinta);white-space:nowrap}#ap{font-weight:500;font-size:34px;color:var(--tinta);opacity:.6;margin-top:4px;white-space:nowrap}`,
  corpo: `<div id="pos"><div id="mp"><svg viewBox="0 0 820 820">
<rect class="blk" x="60" y="40" width="250" height="180" rx="16"/><rect class="blk" x="360" y="40" width="420" height="130" rx="16"/><rect class="blk" x="60" y="280" width="170" height="260" rx="16"/><rect class="blk" x="290" y="230" width="200" height="200" rx="16"/><rect class="blk" x="610" y="360" width="180" height="210" rx="16"/>
<path class="rua av" pathLength="1" d="M-20 250 L840 210"/><path class="rua av" pathLength="1" d="M330 -20 L270 840"/><path class="rua rm" pathLength="1" d="M-20 560 C200 520 420 600 840 520"/><path class="rua rm" pathLength="1" d="M560 -20 L590 840"/><path class="rua rm" pathLength="1" d="M-20 110 L840 90"/><path class="rua rm" pathLength="1" d="M120 840 L180 260"/>
<path id="rota" pathLength="1" d="M90 800 C120 640 160 580 280 560 S420 420 470 320 S540 290 560 300"/>
</svg><div id="pz"></div><div id="pin"></div><div id="cd"><div id="lg"></div><div id="ap"></div></div></div></div>`,
  script: `document.getElementById('mp').style.setProperty('--fundo',v('fundo','#F2EEE7'));R.setProperty('--fundo',v('fundo','#F2EEE7'));txt('#lg','texto','Loja ISYS');txt('#ap','apoio','Centro · Divinópolis');
var ruas=[].slice.call(document.querySelectorAll('.rua'));
tl.fromTo('#mp',{scale:.85,opacity:0,y:40},{scale:1,opacity:1,y:0,duration:.45,ease:'back.out(1.6)'},0);
tl.fromTo('.blk',{opacity:0},{opacity:1,duration:.4,stagger:.05},.15);
tl.fromTo(ruas,{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:.6,ease:'power2.out',stagger:.06},.2);
tl.fromTo('#rota',{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:1,ease:'power2.inOut'},.7);
tl.fromTo('#pin',{y:-260,opacity:0},{y:0,opacity:1,duration:.5,ease:'bounce.out'},1.55);
tl.fromTo('#pz',{scale:.3,opacity:.9},{scale:2.4,opacity:0,duration:.8,ease:'power2.out'},1.95);
tl.fromTo('#pz',{scale:.3,opacity:.9},{scale:2.4,opacity:0,duration:.8,ease:'power2.out',immediateRender:false},2.6);
tl.fromTo('#cd',{y:180,opacity:0},{y:0,opacity:1,duration:.45,ease:'expo.out'},2);
tl.to('#mp',{scale:1.03,duration:1.2,ease:'none'},2.1);
tl.to('#mp',{opacity:0,y:-30,duration:.22,ease:'power3.in'},D-.24);`,
});

/* 20 · Barra de busca: a pergunta é digitada, o cursor clica em enviar e a busca carrega (ref.: "how do I show up on ChatGPT", @prime_animator) */
const busca = doc({
  titulo: "Barra de busca", dur: 3.4,
  variaveis: [
    { id: "texto", type: "string", label: "Pergunta digitada", default: "vestido de natal do 38 ao 46" },
    { id: "apoio", type: "string", label: "Título acima da barra", default: "O que você procura?" },
    POS,
    { id: "tinta", type: "color", label: "Texto", default: "#1A1A1A" },
    { id: "cor", type: "color", label: "Botão", default: "#E8242B" },
  ],
  css: `#bx{position:relative;width:940px}
#tt{font-weight:600;font-size:40px;color:#fff;text-align:center;margin-bottom:22px;text-shadow:0 4px 24px rgba(0,0,0,.45)}
#br{position:relative;display:flex;align-items:center;gap:22px;background:#fff;border-radius:999px;padding:30px 30px 30px 44px;box-shadow:0 24px 70px rgba(0,0,0,.35)}
#lp{width:44px;height:44px;flex:none;border:6px solid #9a9a9a;border-radius:50%;position:relative}#lp:after{content:"";position:absolute;width:6px;height:20px;background:#9a9a9a;right:-10px;bottom:-16px;transform:rotate(-45deg);border-radius:3px}
#q{flex:1;font-weight:500;font-size:46px;color:var(--tinta);white-space:nowrap;overflow:hidden}
#q span{display:none}#cr{display:inline-block;width:4px;height:52px;background:var(--tinta);vertical-align:middle;margin-left:4px}
#bt{width:96px;height:96px;flex:none;border-radius:50%;background:var(--cor);display:flex;align-items:center;justify-content:center}
#bt i{width:0;height:0;border-left:30px solid #fff;border-top:18px solid transparent;border-bottom:18px solid transparent;margin-left:8px}
#ld{position:absolute;left:60px;right:60px;bottom:10px;height:6px;border-radius:3px;background:var(--cor);transform-origin:0 50%;transform:scaleX(0)}
#cu{position:absolute;right:-30px;top:240px;width:70px;height:70px;opacity:0}`,
  corpo: `<div id="pos"><div id="bx"><div id="tt"></div><div id="br"><div id="lp"></div><div id="q"></div><div id="bt"><i></i></div><div id="ld"></div></div>
<svg id="cu" viewBox="0 0 24 24"><path d="M4 2 L4 19 L8.5 14.8 L11.6 21.5 L14.4 20.2 L11.3 13.6 L17.5 13.6 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg></div></div>`,
  script: `txt('#tt','apoio','O que você procura?');var q=document.getElementById('q');var s=String(v('texto','vestido de natal do 38 ao 46'));
var L=s.split('').map(function(ch){var e=document.createElement('span');e.textContent=ch===' '?String.fromCharCode(160):ch;q.appendChild(e);return e});var cr=document.createElement('i');cr.id='cr';q.appendChild(cr);
if(s.length>24)q.style.fontSize=Math.max(30,Math.floor(46*24/s.length))+'px';
var dt=Math.min(.06,1.3/Math.max(1,L.length));
tl.fromTo('#bx',{scale:.8,opacity:0,y:30},{scale:1,opacity:1,y:0,duration:.4,ease:'back.out(1.8)'},0);
L.forEach(function(e,i){tl.set(e,{display:'inline'},.45+i*dt)});
for(var k=0;k<8;k++){tl.set(cr,{opacity:k%2?1:0},.1+k*.38)}
var tc=.45+L.length*dt+.15;
tl.fromTo('#cu',{opacity:0,x:60,y:80},{opacity:1,x:-50,y:-70,duration:.45,ease:'power3.out'},tc);
tl.to('#bt',{scale:.86,duration:.08,ease:'power2.in'},tc+.48);tl.to('#bt',{scale:1,duration:.2,ease:'back.out(3)'},tc+.56);
tl.to('#cu',{scale:.85,duration:.08,yoyo:true,repeat:1},tc+.48);
tl.fromTo('#ld',{scaleX:0},{scaleX:.97,duration:Math.max(.3,D-tc-.9),ease:'power1.out'},tc+.6);
tl.to('#bx',{opacity:0,y:-30,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 21 · Pílulas empilhadas: até 3 pílulas coloridas com ícone entram uma de cada vez, na hora da fala (ref.: Consistent / Content / Showing up, @prime_animator) */
const pilulas = doc({
  titulo: "Pílulas empilhadas", dur: 4,
  variaveis: [
    { id: "i1", type: "string", label: "Pílula 1", default: "Tecido que não marca" },
    { id: "i2", type: "string", label: "Pílula 2", default: "Do 38 ao 46" },
    { id: "i3", type: "string", label: "Pílula 3", default: "Pronta para a ceia" },
    { id: "e1", type: "string", label: "Ícone 1 (emoji)", default: "🧵" },
    { id: "e2", type: "string", label: "Ícone 2 (emoji)", default: "📏" },
    { id: "e3", type: "string", label: "Ícone 3 (emoji)", default: "🎄" },
    { id: "t1", type: "string", label: "Pílula 1 entra em (s)", default: "0.2" },
    { id: "t2", type: "string", label: "Pílula 2 entra em (s)", default: "1.0" },
    { id: "t3", type: "string", label: "Pílula 3 entra em (s)", default: "1.8" },
    { id: "posicao", type: "select", label: "Altura na tela", default: "base", options: ["topo", "meio", "base"] },
    { id: "c1", type: "color", label: "Cor 1", default: "#F2A93B" },
    { id: "c2", type: "color", label: "Cor 2", default: "#C04BE0" },
    { id: "c3", type: "color", label: "Cor 3", default: "#E8613C" },
  ],
  css: `#pl{display:flex;flex-direction:column;align-items:center;gap:22px}
.p{display:flex;align-items:center;gap:20px;padding:14px 40px 14px 14px;border-radius:26px;color:#fff;font-weight:600;font-size:52px;white-space:nowrap;box-shadow:0 14px 40px rgba(0,0,0,.3);border:3px solid rgba(255,255,255,.35)}
.p b{width:84px;height:84px;border-radius:20px;background:rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center;font-size:48px}`,
  corpo: `<div id="pos"><div id="pl"></div></div>`,
  script: `var pl=document.getElementById('pl');var cs=[v('c1','#F2A93B'),v('c2','#C04BE0'),v('c3','#E8613C')];var df=[['Tecido que não marca','🧵','0.2'],['Do 38 ao 46','📏','1.0'],['Pronta para a ceia','🎄','1.8']];
var P=[];[1,2,3].forEach(function(k,i){var t=String(v('i'+k,df[i][0])).trim();if(!t)return;var e=document.createElement('div');e.className='p';e.style.background=cs[i];
var b=document.createElement('b');b.textContent=v('e'+k,df[i][1]);var s=document.createElement('span');s.textContent=t;if(String(b.textContent).trim())e.appendChild(b);e.appendChild(s);pl.appendChild(e);P.push({e:e,t:parseFloat(v('t'+k,df[i][2]))||i*.8})});
P.forEach(function(p){tl.fromTo(p.e,{scale:0,opacity:0,rotation:-6,x:-80},{scale:1,opacity:1,rotation:0,x:0,duration:.5,ease:'back.out(2)'},p.t);tl.fromTo(p.e.firstChild,{rotation:-90},{rotation:0,duration:.5,ease:'back.out(2)'},p.t+.05)});
tl.to('#pl',{opacity:0,y:-30,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 22 · Capa de revista: nome da revista enorme no topo, edição, chamadas da capa, selo e código de barras (ref.: estilo editorial, @edita.visuals) */
const revista = doc({
  titulo: "Capa de revista", dur: 4,
  variaveis: [
    { id: "texto", type: "string", label: "Nome da revista", default: "ISYS" },
    { id: "edicao", type: "string", label: "Linha da edição", default: "EDIÇÃO DE NATAL · 2026" },
    { id: "chamada", type: "string", label: "Chamada pequena", default: "COLEÇÃO NOVA" },
    { id: "apoio", type: "string", label: "Chamada grande", default: "O vestido que veste você" },
    { id: "selo", type: "string", label: "Selo (vazio = sem selo)", default: "DO 38 AO 46" },
    { id: "tinta", type: "color", label: "Texto", default: "#FFFFFF" },
    { id: "cor", type: "color", label: "Nome e selo", default: "#E8242B" },
  ],
  css: `#mh{position:absolute;left:0;right:0;top:110px;text-align:center;font-family:"Playfair Display",Georgia,serif;font-weight:700;font-size:330px;line-height:.9;letter-spacing:-.03em;color:var(--cor);white-space:nowrap;text-shadow:0 6px 30px rgba(0,0,0,.25)}
#mh span{display:inline-block}
#ed{position:absolute;left:90px;right:90px;top:440px;display:flex;align-items:center;gap:22px;color:var(--tinta);font-weight:600;font-size:28px;letter-spacing:.32em;white-space:nowrap;text-shadow:0 2px 12px rgba(0,0,0,.4)}
#ed i{flex:1;height:2px;background:var(--tinta);transform-origin:50% 50%}
#cl{position:absolute;left:90px;top:1240px;width:560px;color:var(--tinta);text-shadow:0 4px 24px rgba(0,0,0,.45)}
#k{font-weight:700;font-size:32px;letter-spacing:.24em;color:var(--cor);overflow:hidden}#k>div{display:inline-block}
#g{font-family:"Playfair Display",Georgia,serif;font-style:italic;font-weight:500;font-size:86px;line-height:1.02;margin-top:8px}
#g span{display:inline-block}
#sl{position:absolute;right:90px;top:1180px;width:230px;height:230px;border-radius:50%;background:var(--cor);color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800;font-size:36px;line-height:1.05;padding:26px;box-shadow:0 12px 30px rgba(0,0,0,.3)}
#bc{position:absolute;right:90px;bottom:130px;background:#fff;padding:14px 16px 10px;display:flex;gap:3px;align-items:flex-end;height:110px}
#bc i{display:block;background:#111;height:80px}`,
  corpo: `<div id="mh"></div><div id="ed"><i></i><span id="et"></span><i></i></div><div id="cl"><div id="k"><div></div></div><div id="g"></div></div><div id="sl"></div><div id="bc"></div>`,
  script: `var M=partes('#mh','texto','ISYS','letra');var mh=document.getElementById('mh');var nl=String(v('texto','ISYS')).length;if(nl>5)mh.style.fontSize=Math.max(140,Math.floor(330*5/nl))+'px';
txt('#et','edicao','EDIÇÃO DE NATAL · 2026');txt('#k>div','chamada','COLEÇÃO NOVA');var G=partes('#g','apoio','O vestido que veste você','palavra');
var sl=txt('#sl','selo','DO 38 AO 46');if(!String(sl.textContent).trim())sl.style.display='none';
var bc=document.getElementById('bc');var w=[3,1,2,1,3,1,1,2,3,1,2,1,1,3,2,1,3,1,2,2,1,3];w.forEach(function(x){var e=document.createElement('i');e.style.width=(x*2)+'px';bc.appendChild(e)});
tl.fromTo(M,{yPercent:-60,opacity:0},{yPercent:0,opacity:1,duration:.6,ease:'expo.out',stagger:.07},0);
tl.fromTo('#ed i',{scaleX:0},{scaleX:1,duration:.5,ease:'power3.out'},.35);tl.fromTo('#et',{opacity:0},{opacity:1,duration:.3},.45);
tl.fromTo('#k>div',{yPercent:110},{yPercent:0,duration:.4,ease:'expo.out'},.7);
tl.fromTo(G,{y:40,opacity:0},{y:0,opacity:1,duration:.45,ease:'expo.out',stagger:.07},.8);
tl.fromTo('#sl',{scale:0,rotation:-40},{scale:1,rotation:-12,duration:.5,ease:'back.out(2.2)'},1.3);
tl.fromTo('#bc',{opacity:0,y:20},{opacity:1,y:0,duration:.3,ease:'power2.out'},1.5);
tl.to('#sl',{rotation:-6,duration:D-2,ease:'sine.inOut'},1.8);
tl.to(['#mh','#ed','#cl','#sl','#bc'],{opacity:0,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 23 · Cadeia: três ideias com ícone ligadas por "=" que entram na hora da fala, e uma linha que corre por baixo (ref.: views = tráfego = vendas, @prime_animator) */
const cadeia = doc({
  titulo: "Cadeia (A = B = C)", dur: 3.4,
  variaveis: [
    { id: "a", type: "string", label: "Ideia 1", default: "Views" },
    { id: "b", type: "string", label: "Ideia 2", default: "Visitas" },
    { id: "c", type: "string", label: "Ideia 3", default: "Vendas" },
    { id: "ea", type: "string", label: "Ícone 1 (emoji)", default: "👀" },
    { id: "eb", type: "string", label: "Ícone 2 (emoji)", default: "🛍️" },
    { id: "ec", type: "string", label: "Ícone 3 (emoji)", default: "💸" },
    { id: "sinal", type: "string", label: "Sinal entre elas", default: "=" },
    { id: "t1", type: "string", label: "Ideia 1 entra em (s)", default: "0.1" },
    { id: "t2", type: "string", label: "Ideia 2 entra em (s)", default: "0.8" },
    { id: "t3", type: "string", label: "Ideia 3 entra em (s)", default: "1.5" },
    POS,
    { id: "tinta", type: "color", label: "Texto", default: "#FFFFFF" },
    { id: "cor", type: "color", label: "Linha e sinal", default: "#F2C230" },
  ],
  css: `#cd{position:relative;display:flex;align-items:flex-start;gap:26px;color:var(--tinta);text-shadow:0 4px 24px rgba(0,0,0,.45)}
.it{display:flex;flex-direction:column;align-items:center;gap:14px;width:240px}
.ic{width:130px;height:130px;border-radius:50%;background:rgba(255,255,255,.16);border:3px solid rgba(255,255,255,.5);display:flex;align-items:center;justify-content:center;font-size:66px;text-shadow:none}
.w{font-weight:700;font-size:52px;white-space:nowrap}
.eq{font-weight:800;font-size:90px;line-height:130px;color:var(--cor)}
#ln{position:absolute;left:40px;right:40px;top:250px;height:8px;border-radius:4px;background:var(--cor);transform-origin:0 50%}`,
  corpo: `<div id="pos"><div id="cd">
<div class="it" id="A"><div class="ic"></div><div class="w"></div></div><div class="eq" id="Q1"></div>
<div class="it" id="B"><div class="ic"></div><div class="w"></div></div><div class="eq" id="Q2"></div>
<div class="it" id="C"><div class="ic"></div><div class="w"></div></div><div id="ln"></div></div></div>`,
  script: `var sg=v('sinal','=');txt('#Q1','sinal','=');txt('#Q2','sinal','=');
[['A','a','Views','ea','👀','t1','0.1'],['B','b','Visitas','eb','🛍️','t2','0.8'],['C','c','Vendas','ec','💸','t3','1.5']].forEach(function(d,i){
  txt('#'+d[0]+' .w',d[1],d[2]);txt('#'+d[0]+' .ic',d[3],d[4]);var t=parseFloat(v(d[5],d[6]))||i*.7;
  tl.fromTo('#'+d[0]+' .ic',{scale:0,rotation:-30},{scale:1,rotation:0,duration:.45,ease:'back.out(2.4)'},t);
  tl.fromTo('#'+d[0]+' .w',{opacity:0,y:20},{opacity:1,y:0,duration:.3,ease:'power3.out'},t+.1);
  if(i>0)tl.fromTo('#Q'+i,{scale:0,opacity:0},{scale:1,opacity:1,duration:.3,ease:'back.out(3)'},t-.12);
});
var t3=parseFloat(v('t3','1.5'))||1.5;tl.fromTo('#ln',{scaleX:0},{scaleX:1,duration:.6,ease:'power2.inOut'},t3+.35);
tl.to('#cd',{opacity:0,y:-30,duration:.2,ease:'power3.in'},D-.22);`,
});

/* 24 · Antes e depois: título no topo, divisória no meio e etiquetas com contador de tempo em cada metade, para o bruto ao lado do editado (ref.: "I filmed it / Claude edited it", @viashaan) */
const antesdepois = doc({
  titulo: "Antes e depois", dur: 4,
  variaveis: [
    { id: "texto", type: "string", label: "Título linha 1", default: "EU GRAVEI" },
    { id: "apoio", type: "string", label: "Título linha 2", default: "O HUB EDITOU" },
    { id: "antes", type: "string", label: "Etiqueta da esquerda", default: "BRUTO" },
    { id: "depois", type: "string", label: "Etiqueta da direita", default: "EDITADO" },
    { id: "tinta", type: "color", label: "Texto", default: "#FFFFFF" },
    { id: "cor", type: "color", label: "Ponto do editado", default: "#F2C230" },
  ],
  css: `#hd{position:absolute;left:0;right:0;top:150px;text-align:center;color:var(--tinta);text-shadow:0 4px 24px rgba(0,0,0,.5)}
#h1{font-weight:500;font-size:40px;letter-spacing:.32em}#h2{font-weight:800;font-size:58px;letter-spacing:.12em;margin-top:6px}
#dv{position:absolute;left:538px;top:330px;width:4px;height:1340px;background:var(--tinta);opacity:.85;transform-origin:50% 0}
.tg{position:absolute;top:350px;display:flex;align-items:center;gap:12px;background:rgba(0,0,0,.55);color:#fff;border-radius:999px;padding:12px 24px;font-weight:700;font-size:28px;letter-spacing:.16em}
.tg i{width:16px;height:16px;border-radius:50%}
#tA{left:40px}#tA i{background:#E8242B}#tB{left:580px}#tB i{background:var(--cor)}
.tc{position:absolute;top:1620px;color:#fff;font-weight:600;font-size:30px;letter-spacing:.08em;font-variant-numeric:tabular-nums;text-shadow:0 2px 10px rgba(0,0,0,.6)}
#cA{left:40px}#cB{left:580px;color:var(--cor)}`,
  corpo: `<div id="hd"><div id="h1"></div><div id="h2"></div></div><div id="dv"></div>
<div class="tg" id="tA"><i></i><span></span></div><div class="tg" id="tB"><i></i><span></span></div><div class="tc" id="cA"></div><div class="tc" id="cB"></div>`,
  script: `txt('#h1','texto','EU GRAVEI');txt('#h2','apoio','O HUB EDITOU');txt('#tA span','antes','BRUTO');txt('#tB span','depois','EDITADO');
var o={s:0};function tc(s){var f=Math.floor((s%1)*30),ss=Math.floor(s)%60,mm=Math.floor(s/60);function z(n){return(n<10?'0':'')+n}return'00:'+z(mm)+':'+z(ss)+':'+z(f)}
var cA=document.getElementById('cA'),cB=document.getElementById('cB');function mostra(){cA.textContent=tc(o.s);cB.textContent=tc(o.s)}mostra();tl.to(o,{s:D,duration:D,ease:'none',onUpdate:mostra},0);
tl.fromTo('#h1',{opacity:0,y:-20},{opacity:1,y:0,duration:.35,ease:'power3.out'},0);tl.fromTo('#h2',{opacity:0,y:-20},{opacity:1,y:0,duration:.35,ease:'power3.out'},.15);
tl.fromTo('#dv',{scaleY:0},{scaleY:1,duration:.6,ease:'power2.inOut'},.1);
tl.fromTo(['#tA','#tB'],{opacity:0,y:-16},{opacity:1,y:0,duration:.3,ease:'power3.out',stagger:.12},.4);
tl.fromTo(['#cA','#cB'],{opacity:0},{opacity:1,duration:.3},.6);
for(var k=0;k<Math.floor(D/.5);k++){tl.set('#tA i',{opacity:k%2?1:.25},k*.5)}`,
});

const E = (id: string, nome: string, desc: string, duracao: number, html: string): ModeloHtml => ({ id: `texto-${id}`, nome, desc, marca: "Texto", duracao, html });

/** Estilos de texto por nome, em fundo transparente, para pôr por cima de quem fala. */
export const ESTILOS_TEXTO: ModeloHtml[] = [
  E("gigante", "Palavra gigante", "Uma palavra enorme que entra passando do ponto. Para o gancho.", 2.2, gigante),
  E("vazado", "Texto vazado", "Contorno que entra letra a letra e se enche de cor.", 2.5, vazado),
  E("vidro", "Texto de vidro", "Cartão translúcido com borda clara.", 2.5, vidro),
  E("arco", "Texto em arco", "Texto girando em círculo em volta de um ponto.", 3, arco),
  E("manuscrita", "Manuscrita", "Letra de mão que se escreve, com sublinhado.", 2.6, manuscrita),
  E("seta", "Seta com nota", "Seta desenhada apontando para algo, com a nota na ponta.", 2.8, seta),
  E("intertitulo", "Intertítulo (passo)", "\"Passo 1.\" em serifa itálica e a frase em sans.", 2.6, intertitulo),
  E("manchetes", "Manchetes", "Duas faixas inclinadas correndo em sentidos opostos.", 3, manchetes),
  E("topo", "Título no topo", "Título fixo no alto com um traço que desce até quem fala.", 3, topo),
  E("citacao", "Citação", "Aspas grandes e a frase em serifa itálica.", 3, citacao),
  E("carimbo", "Carimbo", "Bate inclinado na tela e treme. Para um veredito.", 2.2, carimbo),
  E("etiqueta", "Etiqueta de nome", "Nome em caixa branca e cargo numa pílula de cor.", 3, etiqueta),
  E("contador", "Contador", "O número conta até o valor, com rótulo e linha.", 2.6, contador),
  E("marcacao", "Marcação", "Marca-texto que passa por trás da frase.", 2.5, marcacao),
  E("legenda", "Legenda amarela", "Até 3 palavras, uma de cada vez, com pulo.", 2, legenda),
  E("empilhado", "Título empilhado", "Palavra enorme e condensada com palavras pequenas à mão em volta.", 2.6, empilhado),
  E("regua", "Régua (medida)", "Linha com marcas que se desenha medindo algo, e o número conta até a medida. Para comprimento e caimento da peça.", 3, regua),
  E("mapa", "Mapa com pino", "Ruas se desenham, a rota corre até o pino e o endereço entra embaixo. Para mostrar onde fica a loja.", 3.5, mapa),
  E("busca", "Barra de busca", "A pergunta é digitada, o cursor clica em enviar e a busca carrega. Para \"o que as pessoas procuram\".", 3.4, busca),
  E("pilulas", "Pílulas empilhadas", "Até 3 pílulas coloridas com ícone, cada uma na hora da fala. Para listas curtas.", 4, pilulas),
  E("revista", "Capa de revista", "Nome da revista enorme no topo, edição, chamadas, selo e código de barras. Para o gancho ou a abertura.", 4, revista),
  E("cadeia", "Cadeia (A = B = C)", "Três ideias com ícone ligadas por um sinal, na hora da fala. Para \"views = visitas = vendas\".", 3.4, cadeia),
  E("antesdepois", "Antes e depois", "Título, divisória e etiquetas com contador de tempo para o bruto ao lado do editado.", 4, antesdepois),
  E("dividida", "Tela dividida", "Papel quadriculado em cima com passo e objeto; a metade de baixo fica livre para o rosto.", 3, dividida),
];

/** Nomes para o brief (o Claude escolhe um por cena quando o texto vai por cima do vídeo). */
export const NOMES_ESTILOS = ESTILOS_TEXTO.map((e) => e.nome);
