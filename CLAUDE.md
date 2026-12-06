# VINCIT HUB: regras deste repositório

O HUB é a plataforma de gestão do grupo e tem DADO REAL de cliente. Supabase hxylhqtdhdsunjmgamqc é produção (o mesmo banco do conector Palas Atena). Deploy na Vercel.

## Antes de mudar
- Nada se testa onde há dado real ou cliente vendo. Teste no preview da Vercel que cada PR gera, nunca direto em produção.
- Toda mudança entra por PR. A Checagem (GitHub Actions) roda `tsc --noEmit` em cada PR; a Vercel faz o build do preview. Os dois precisam estar verdes antes de juntar.
- Rode local antes de subir: `npm ci && npx tsc --noEmit`.

## Banco
- Migração só aditiva (criar tabela, coluna, índice), sempre idempotente (`if not exists`). Apagar coluna, tabela ou dado pede o ok do Vinícius.
- Toda mudança de banco é migração registrada. Nunca rode DDL com `execute_sql` (SQL avulso): ele não fica em `supabase_migrations.schema_migrations` e o banco se afasta do repositório.
- Como aplicar: `apply_migration` (nome em snake_case) → `list_migrations` para ver a versão que o banco deu → salve o SQL em `supabase/migrations/<essa versão>_<nome>.sql` no mesmo PR. Versão e nome do arquivo precisam ser iguais aos do banco.
- A workflow "Migrações sem deriva" compara o repositório com o banco em todo PR, na main e todo dia às 7h17. Vermelho = há migração no banco sem arquivo, ou arquivo sem registro. Corrija antes do merge.
- Arquivos com `select 1;` e o cabeçalho "aplicada em produção antes de o repositório guardar o SQL" são marcadores das migrações antigas (out/nov 2026). O SQL delas está só no banco. Não reaplique.
- O conector Palas Atena (tabelas `cerebro_*`) mora em outro repositório, VCT263/palas-atena. Não mexa nessas tabelas daqui. As migrações `cerebro_*` ficam lá; a checagem daqui ignora esse prefixo.

## Onde fica o quê
- Conector MCP do HUB: `src/lib/mcp.ts` e `src/app/api/mcp/route.ts`. OAuth: `/api/oauth/metadata` e `/api/oauth/register`.
- `premiere-plugin/`: plugin do HUB para o Premiere. O editor de vídeo do IPM fica em outro repositório (VCT263/edits).

## Tela
- Escala de 90% no computador (decisão do Vinícius, 05/12/2026): `html { font-size: 90% }` a partir de 768 px em `globals.css`. Toda medida nova em rem (px ÷ 16), nunca em px; só borda e fio de até 2 px ficam em px. Celular segue o `lib/compacto.ts`.

## Escrita
- Português do Brasil, direto. Nada inventado: número, nome, case e depoimento só reais.
- Passo técnico para o Vinícius: um por vez, dizendo onde rodar (Terminal, Claude Code ou chat), o comando pronto e o risco.
- Revisão de 1 em 1 hora (regra do grupo, 01/12/2026): em sessão de trabalho, a cada 1 hora mande um resumo curto do que está ocioso, do que precisa ser respondido e do que está pendente (PR aberto, Checagem vermelha, publicação esperando ok). Só o que precisa do Vinícius; se nada mudou, não mande.
- Documento em PDF (regra do grupo, 01/12/2026): todo documento entregue, seja qual for, sai em PDF visual e caprichado (com a marca certa: Palas, VINCIT ou cliente), anexado na entrega.
