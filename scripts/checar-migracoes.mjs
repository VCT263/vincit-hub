#!/usr/bin/env node
// Checagem de deriva das migrações: compara supabase/migrations/ com o que está registrado no banco
// (supabase_migrations.schema_migrations), pela API de gestão do Supabase.
//
// Variáveis:
//   SUPABASE_ACCESS_TOKEN  token de acesso do Supabase (segredo do GitHub). Sem ele, só a checagem local roda.
//   PROJECT_REF            projeto do Supabase (padrão: hxylhqtdhdsunjmgamqc)
//   ESCOPO                 hub (tudo menos cerebro_*) ou cerebro (só cerebro_*); o banco é o mesmo para os dois repositórios
//   MODO                   pr: arquivo novo ainda não registrado vira aviso; main: vira erro
//   MIGRACOES_DIR          padrão: supabase/migrations
import { readdirSync, appendFileSync } from "node:fs";

const dir = process.env.MIGRACOES_DIR || "supabase/migrations";
const ref = process.env.PROJECT_REF || "hxylhqtdhdsunjmgamqc";
const escopo = process.env.ESCOPO || "hub";
const modo = process.env.MODO || "main";
const token = process.env.SUPABASE_ACCESS_TOKEN || "";
const noEscopo = (nome) => (escopo === "cerebro" ? nome.startsWith("cerebro_") : !nome.startsWith("cerebro_"));

const erros = [];
const avisos = [];
const linhas = [];

// 1) Checagem local: nome do arquivo e versão única
const repo = new Map();
for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  const m = /^(\d{14})_([a-z0-9_]+)\.sql$/.exec(f);
  if (!m) { erros.push(`${f}: nome fora do padrão <versão de 14 dígitos>_<nome>.sql`); continue; }
  const [, versao, nome] = m;
  if (!noEscopo(nome)) { erros.push(`${f}: migração fora do escopo "${escopo}" deste repositório`); continue; }
  if (repo.has(versao)) { erros.push(`${f}: versão ${versao} repetida (${repo.get(versao)})`); continue; }
  repo.set(versao, nome);
}
linhas.push(`Arquivos de migração no repositório (${escopo}): ${repo.size}`);

// 2) Comparação com o banco
if (!token) {
  avisos.push("SUPABASE_ACCESS_TOKEN não configurado: só a checagem local rodou. Cadastre o segredo para comparar com o banco.");
} else {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/migrations`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (!r.ok) {
    erros.push(`API do Supabase respondeu ${r.status} ao listar as migrações: ${(await r.text()).slice(0, 300)}`);
  } else {
    const corpo = await r.json();
    const lista = Array.isArray(corpo) ? corpo : corpo.migrations || [];
    const banco = new Map(lista.map((x) => [String(x.version), String(x.name || "")]).filter(([, n]) => noEscopo(n)));
    linhas.push(`Migrações registradas no banco (${escopo}): ${banco.size}`);
    for (const [v, n] of banco) {
      if (!repo.has(v)) erros.push(`${v}_${n}: está no banco e não tem arquivo no repositório (SQL avulso ou arquivo com outra versão). Crie supabase/migrations/${v}_${n}.sql.`);
      else if (repo.get(v) !== n) erros.push(`${v}: nome no banco "${n}", no arquivo "${repo.get(v)}". Renomeie o arquivo para ${v}_${n}.sql.`);
    }
    for (const [v, n] of repo) {
      if (banco.has(v)) continue;
      const msg = `${v}_${n}.sql: arquivo sem registro no banco. Aplique com apply_migration e renomeie o arquivo com a versão que o banco registrar (list_migrations).`;
      (modo === "pr" ? avisos : erros).push(msg);
    }
  }
}

for (const a of avisos) console.log(`::warning title=Migrações::${a}`);
for (const e of erros) console.log(`::error title=Migrações::${e}`);
linhas.push(erros.length ? `Deriva encontrada: ${erros.length} problema(s).` : "Sem deriva.");
console.log(linhas.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, ["### Migrações", ...linhas, ...avisos.map((a) => `- aviso: ${a}`), ...erros.map((e) => `- erro: ${e}`), ""].join("\n"));
}
process.exit(erros.length ? 1 : 0);
