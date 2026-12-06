-- Função do post e teste de gancho (ideia da Atena 563f17ec, 30/11/2026)
-- funcao: uma só por post. ganchos_teste: até 5 ganchos da mesma ideia para Trial Reels,
-- cada um { tipo, texto, post_url? }.
alter table public.content_ideas add column if not exists funcao text;
alter table public.content_ideas drop constraint if exists content_ideas_funcao_check;
alter table public.content_ideas add constraint content_ideas_funcao_check
  check (funcao is null or funcao in ('alcancar','provar','conectar','salvar','proximo_passo'));
alter table public.content_ideas add column if not exists ganchos_teste jsonb not null default '[]'::jsonb;
comment on column public.content_ideas.funcao is 'Função única do post: alcancar, provar, conectar, salvar ou proximo_passo';
comment on column public.content_ideas.ganchos_teste is 'Teste de gancho (Trial Reels): [{tipo, texto, post_url?}] com a mesma ideia em até 5 ganchos';
