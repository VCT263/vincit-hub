// Confere que src/lib/editor/primeiroCorte.ts e premiere-plugin/cortes.js acham os mesmos cortes.
// Uso: node scripts/testar-primeiro-corte.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";
const require = createRequire(import.meta.url);
const js = require("../premiere-plugin/cortes.js");
const src = readFileSync(new URL("../src/lib/editor/primeiroCorte.ts", import.meta.url), "utf8")
  .replace(/import \{[^}]*\} from "\.\/model";/, 'const segLen=(s)=>s.out-s.in;const uid=()=>Math.random().toString(36).slice(2,10);');
const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", "require", out)(mod, mod.exports, require);
const ts_ = mod.exports;

const fala = "oi gente gente hoje eu vou falar sobre moda . hoje eu vou falar sobre moda de natal . tipo isso e pronto".split(" ");
let t = 0.3; const w = [];
fala.forEach((x, i) => { if (i === 11) t += 1.2; w.push({ s: t, e: t + 0.3, t: x }); t += 0.35; });
const a = js.acharPausas(w.map((x) => ({ inicio: x.s, fim: x.e, texto: x.t })), t + 2, 0.35, 0.1).map((c) => [c.inicio, c.fim]);
const b = ts_.acharPausas(w, t + 2, 0.35, 0.1).map((c) => [c.inicio, c.fim]);
const c = js.acharTropecos(w.map((x) => ({ inicio: x.s, fim: x.e, texto: x.t }))).map((c) => [c.inicio, c.fim, c.tipo]);
const d = ts_.acharTropecos(w).map((c) => [c.inicio, c.fim, c.tipo]);
const eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
console.log("pausas", eq(a, b) ? "ok" : "DIFERENTE", JSON.stringify(b));
console.log("tropeços", eq(c, d) ? "ok" : "DIFERENTE", JSON.stringify(d));
const seg = { id: "s", mediaId: "m", in: 0, out: 20 };
console.log("subtrair", JSON.stringify(ts_.subtrair(seg, [{ inicio: 5, fim: 6 }, { inicio: 19.95, fim: 20 }].map((x) => ({ ...x, motivo: "", tipo: "pausa" })))));
process.exit(eq(a, b) && eq(c, d) ? 0 : 1);
