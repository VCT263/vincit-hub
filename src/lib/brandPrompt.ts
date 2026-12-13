/* Direcionamento da marca para a IA: um texto só, montado a partir da marca criada no Design,
   que vai junto de todo pedido de post, legenda, roteiro e edição de vídeo (fila do HUB e conector do Claude).
   Sem React: roda no navegador, nas rotas de API e no conector MCP. */
import { regrasText } from "./regrasMarca";
import { verbalCompleto } from "./brand-coerencia";
import { corEscura, usa603010 } from "./corRegra";

const arr = (v: any): string[] => (Array.isArray(v) ? v.filter(Boolean).map(String) : v ? String(v).split(/\n+/).filter(Boolean) : []);
const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** escala de letras fixa da marca (ex.: Palas Brand System v1.5), quando não segue uma razão modular */
const escalaFixaTexto = (t: any) => { const e = t?.escala_v15; if (!e) return ""; const n: [string, string][] = [["h1", "h1"], ["h1_celular", "h1 no celular"], ["h2", "h2"], ["frase", "frase"], ["h3", "h3"], ["lead", "lead"], ["corpo", "corpo"], ["rotulo", "rótulo"]]; return n.filter(([k]) => e[k]).map(([k, l]) => `${l} ${e[k]}`).join(", "); };
const line = (label: string, v: any) => { const t = Array.isArray(v) ? v.filter(Boolean).join("; ") : (v || "").toString().trim(); return t ? `- ${label}: ${t}` : ""; };
const block = (title: string, lines: (string | false | undefined | null)[]) => { const l = lines.filter(Boolean) as string[]; return l.length ? `## ${title}\n${l.join("\n")}` : ""; };

/** fundo principal: a cor que lidera a proporção da paleta (ex.: "Preto 70%") */
function leadColor(d: any) {
  const pal: any[] = d.palette || [];
  if (usa603010(d)) { const p = pal.find((s) => s.role === "Primária"); if (p) return p; }
  const first = norm(d.brief?.proporcao || "").trim().split(/[\s,]+/)[0] || "";
  return pal.find((p) => first && norm(p.name || "").startsWith(first)) || pal.find((p) => p.role === "Claro");
}

/** o kit de edição de vídeo que nasce da marca (formato do av_style_kits.data) */
export function brandVideoKit(d: any) {
  const pal: any[] = d.palette || [];
  const C = (r: string) => pal.find((p) => p.role === r)?.hex;
  const lead = leadColor(d);
  const dark = lead && (lead.role === "Escuro" || (usa603010(d) && corEscura(lead.hex)));
  const regra = usa603010(d);
  const t = d.type || {};
  const serif = /bodoni|playfair|serif|garamond|cormorant|didot|fraunces|gloock|dm serif/i.test(t.title || "");
  const tom = norm(d.brief?.matriz_tom || "");
  const voz = tom + " " + norm((d.brief?.palavras || []).join(" "));
  const conta = (re: RegExp) => (voz.match(re) || []).length;
  // ritmo de edição pelo tom da marca: elegante e acolhedora = calmo; direta e provocadora = rápido
  const calmo = conta(/eleg|sofistic|acolhe|leve|calm|delica|suave/g) > conta(/diret|firme|provoca|ousad|rapid|energ|intens|cinemat/g);
  return {
    cores: regra
      ? { destaque: C("Destaque") || C("Primária") || "#F5C84C", texto: dark ? C("Claro") || "#FFFFFF" : C("Escuro") || "#111111", fundo: lead?.hex || C("Primária") || "#000000" }
      : { destaque: C("Primária") || "#F5C84C", texto: dark ? C("Claro") || "#FFFFFF" : C("Escuro") || "#111111", fundo: dark ? C("Escuro") || "#000000" : C("Claro") || "#FFFFFF" },
    fontes: { titulo: t.title || "Anton", legenda: `${t.body || "Inter"} ${serif ? "Bold" : "Black"}` },
    legenda: { estilo: serif ? (calmo ? "editorial" : "serifa") : "impacto", palavras_por_tela: calmo ? 4 : 3, caixa_alta: !serif, altura: 0.64 },
    regras: { corte_max_s: calmo ? 5 : 3.5, silencio_ms: calmo ? 450 : 300, trilha_db: -18 },
    camera: { intensidade: calmo ? 1 : 2, movimentos: calmo ? ["push"] : ["punch", "push", "tremida"] },
    lettering: { tipos: serif ? ["gancho", "frase", "palavra", "cta"] : ["gancho", "palavra", "vazado", "riscado", "frase", "cta"], frequencia: calmo ? "pouco" : "medio" },
    insercao: { modo: calmo ? "pagina" : "cheia", frequencia: "medio" },
    motion: { tipos: ["numero", "checklist", "progresso"], frequencia: calmo ? "pouco" : "medio" },
  };
}

/** o direcionamento completo, em texto, para colar em qualquer IA ou mandar junto dos pedidos */
export function brandPrompt(d: any): string {
  const b = d.brief || {};
  const name = b.nome || "a marca";
  const terr = (d.territories || []).find((t: any) => t.id === d.territory_id) || {};
  const pal: any[] = d.palette || [];
  const t = d.type || {};
  const lead = leadColor(d);
  const kit = brandVideoKit(d);
  const fala = arr(b.fala);
  const nunca = Array.from(new Set([...arr(b.nunca), ...arr(b.proibido)]));
  const pilares = arr(b.pilares);
  const role: Record<string, string> = { Primária: "destaque", Apoio: "apoio", Destaque: "realce", Escuro: "escuro / texto", Claro: "claro / fundo" };

  return [
    `# Direcionamento da marca ${name}`,
    `Use este direcionamento em toda criação para ${name} (post, carrossel, legenda, roteiro, story, edição de vídeo). Ele vem do manual da marca no VINCIT HUB e vale mais que qualquer gosto genérico.`,
    block("Quem é", [
      line("O que faz", b.oque), line("Para quem", b.publico), line("Persona", b.persona),
      line("Frase-mãe", b.frase_mae), line("Propósito", b.proposito), line("Diferencial", b.diferencial),
      line("Arquétipo", b.arquetipo), line("Não é", arr(b.nao_e)),
    ]),
    block(`Território: ${terr.nome || b.territorio || ""}`.trim(), [
      line("Ideia", terr.ideia || b.territorio), line("Metáfora", terr.metafora), line("Palavras do território", arr(terr.palavras)),
    ]),
    block("Voz", [
      line("Tom", (b.matriz_tom || "").replace(/\n/g, "; ")),
      line("Palavras que a marca usa", arr(b.palavras)),
      fala.length ? `- Frases da marca (use como referência de ritmo, não copie sempre):\n${fala.map((f) => `  - "${f}"`).join("\n")}` : "",
      line("Slogan", b.slogan), line("Pilares de conteúdo", pilares), line("Valores", arr(b.valores)),
    ]),
    block("Voz em detalhe", (() => { const { verbal: v, auto } = verbalCompleto(d); const sug = (k: string) => (auto.includes(k) ? " (sugestão automática a partir do tom; revise)" : ""); const T: Record<string, [string, string]> = { formal: ["formal", "casual"], serio: ["séria", "divertida"], respeito: ["respeitosa", "irreverente"], energia: ["entusiasmada", "objetiva"] }; return [
      v.tom ? `- Tom (0 a 100): ${Object.entries(T).map(([k, [a, z]]) => `${a}↔${z} ${v.tom[k] ?? 50}`).join("; ")}` : "",
      (v.somos || []).length ? `- Somos / mas não somos${sug("somos")}: ${v.somos.map((r: any) => `${r.somos}, mas não ${r.nao}`).join("; ")}` : "",
      line("Palavras que usamos", v.usamos), line("Palavras que evitamos", v.evitamos),
      (v.trocas || []).length ? `- Trocas${sug("trocas")}:\n${v.trocas.map((t: any) => `  - em vez de "${t.em_vez}", diga "${t.dizemos}"`).join("\n")}` : "",
      (v.situacoes || []).length ? `- Tom por situação${sug("situacoes")}:\n${v.situacoes.map((t: any) => `  - ${t.quando}: ${t.tom} Ex.: "${t.exemplo}"`).join("\n")}` : "",
      (v.canais || []).length ? `- Por canal${sug("canais")}:\n${v.canais.map((t: any) => `  - ${t.canal}: ${t.como}`).join("\n")}` : "",
    ]; })()),
    block("Nunca", [nunca.length ? nunca.map((n) => `- ${n}`).join("\n") : "", "- Clichês de IA: 'O resultado?', 'Não é X, é Y', trios em sequência, 'jornada', 'elevar', 'potencializar', anúncio de sinceridade."]),
    block("Regras de ouro", arr(b.regras_ouro).map((r) => `- ${r}`)),
    block("Visual", [
      pal.length ? `- Paleta:\n${pal.map((p) => `  - ${p.name || p.role} ${String(p.hex).toUpperCase()} (${role[p.role] || p.role})`).join("\n")}` : "",
      line("Proporção", b.proporcao), usa603010(d) ? "- Regra 60-30-10: 60% primária (fundos e grandes áreas), 30% apoio (o claro e o escuro: respiro, texto e contraste), 10% destaque (só ação e ênfase: botão, preço, palavra-chave)." : "", lead ? `- Fundo principal: ${lead.name} ${String(lead.hex).toUpperCase()}` : "",
      line("Títulos", t.title && `${t.title}${t.tw ? ` ${t.tw}` : ""}`), line("Texto", t.body), line("Gesto (usar pouco, só em assinatura ou selo)", t.accent),
      line("Escala de letras (px)", escalaFixaTexto(t)), line("Uso das letras", terr.tipo), line("Grafismo", [terr.forma, d.pattern?.nome].filter(Boolean).map((x: string) => x.replace(/\.$/, "")).join("; ")),
      line("Cor no território", terr.cor), line("Regras visuais", arr(b.regras_visuais)), line("Elementos recorrentes", arr(b.elementos)),
    ]),
    block("Posts e carrosséis", [
      "- Um post, uma ideia. A primeira frase responde uma pergunta clara (busca do Instagram e das IAs).",
      `- Títulos em ${t.title || "fonte de título"}, texto em ${t.body || "fonte de texto"}, palavra-chave na cor de destaque${/degrade/.test(norm(terr.cor || "")) ? " (em degradê)" : ""}.`,
      lead ? `- Fundo em ${lead.name}; destaque só onde o manual manda.` : "",
      pilares.length ? `- Distribua a pauta entre os pilares: ${pilares.join(", ")}.` : "",
      "- Legenda: primeira linha com até 125 caracteres, no máximo 5 hashtags, fecho com pedido de ação específico (salvar, mandar para alguém).",
      "- Prefira número exato com referência, nome real e detalhe concreto; se faltar, pergunte em vez de inventar.",
    ]),
    block("Vídeo e edição", [
      `- Cores: destaque ${kit.cores.destaque}, texto ${kit.cores.texto}, fundo ${kit.cores.fundo}.`,
      `- Letras: título em ${kit.fontes.titulo}, legenda em ${kit.fontes.legenda}${kit.legenda.caixa_alta ? " em caixa alta" : ""}, ${kit.legenda.palavras_por_tela} palavras por tela.`,
      `- Ritmo: cortes de até ${kit.regras.corte_max_s} s, ${kit.camera.intensidade === 1 ? "câmera calma (só aproximação lenta)" : "câmera com punch e aproximação nos pontos fortes"}, lettering ${kit.lettering.frequencia === "pouco" ? "pontual" : "frequente"}.`,
      "- Gancho falado nos 2 primeiros segundos; um CTA só no fim.",
      line("Regras de ouro na edição", arr(b.regras_ouro).filter((r) => /camera|roteiro|ideia|corpo|nome|grav/i.test(norm(r)))),
    ]),
    regrasText(d),
    block("Antes de entregar, confira", [
      "- Soa como as frases da marca? Usa alguma palavra da lista Nunca?",
      "- Cores e letras são as do manual, na proporção certa?",
      "- Tem uma ideia só e um pedido de ação claro?",
    ]),
  ].filter(Boolean).join("\n\n");
}
