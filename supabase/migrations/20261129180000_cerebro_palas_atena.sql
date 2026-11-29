-- Cérebro Palas Atena (pedido do Vinícius, 29/11): base de conhecimento da VINCIT que os agentes
-- consultam e alimentam pelo conector (cerebro_buscar, cerebro_salvar_nota, cerebro_validar_nota).
-- Toda nota de agente entra como rascunho; só vira validada com o ok do Vinícius.
-- array_to_string não é immutable: o embrulho deixa usar as áreas na coluna gerada de busca
create or replace function public.cerebro_areas_txt(text[]) returns text
  language sql immutable parallel safe set search_path = '' as $$ select coalesce(array_to_string($1, ' '), '') $$;

create table if not exists public.cerebro_notas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- o título é a conclusão da nota, numa frase
  titulo text not null check (char_length(titulo) between 5 and 200),
  corpo text not null default '',
  tipo text not null check (tipo in ('achado', 'conceito', 'decisao', 'processo', 'referencia', 'teste', 'pergunta')),
  areas text[] not null default '{}' check (cardinality(areas) between 1 and 8),
  fonte text not null check (char_length(fonte) >= 3),
  confianca text not null check (confianca in ('alta', 'media', 'baixa')),
  status text not null default 'rascunho' check (status in ('rascunho', 'validada', 'descartada')),
  autor text not null default 'agente' check (autor in ('agente', 'pessoa')),
  validada_em timestamptz,
  busca tsvector generated always as (
    setweight(to_tsvector('portuguese'::regconfig, coalesce(titulo, '')), 'A') ||
    setweight(to_tsvector('portuguese'::regconfig, public.cerebro_areas_txt(areas)), 'B') ||
    setweight(to_tsvector('portuguese'::regconfig, coalesce(corpo, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cerebro_notas_owner_idx on public.cerebro_notas (owner_id, status, updated_at desc);
create index if not exists cerebro_notas_busca_idx on public.cerebro_notas using gin (busca);
create index if not exists cerebro_notas_areas_idx on public.cerebro_notas using gin (areas);

alter table public.cerebro_notas enable row level security;
drop policy if exists cerebro_notas_own on public.cerebro_notas;
create policy cerebro_notas_own on public.cerebro_notas for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.cerebro_notas from anon;

create or replace trigger cerebro_notas_touch before update on public.cerebro_notas
  for each row execute function public.design_touch();

-- ligação entre notas: toda nota nova se liga a pelo menos 1 existente, dizendo por quê
create table if not exists public.cerebro_ligacoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  de_id uuid not null references public.cerebro_notas(id) on delete cascade,
  para_id uuid not null references public.cerebro_notas(id) on delete cascade,
  motivo text not null check (char_length(motivo) >= 5),
  created_at timestamptz not null default now(),
  unique (de_id, para_id),
  check (de_id <> para_id)
);
create index if not exists cerebro_ligacoes_para_idx on public.cerebro_ligacoes (para_id);

alter table public.cerebro_ligacoes enable row level security;
drop policy if exists cerebro_ligacoes_own on public.cerebro_ligacoes;
create policy cerebro_ligacoes_own on public.cerebro_ligacoes for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.cerebro_ligacoes from anon;
