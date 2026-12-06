-- Modelos de passagem B1 (ficha da venda), B2 (briefing do job) e B6 (corte para aprovação).
-- Estudo das profissões da operação, 06/12/2026 (nota ab1d5748 da Atena). Só aditiva.
create table if not exists public.ag_passagens (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null references public.ag_clients(id) on delete cascade,
  project_id uuid references public.ag_projects(id) on delete set null,
  tipo text not null check (tipo in ('venda','briefing','corte')),
  titulo text,
  dados jsonb not null default '{}'::jsonb,
  venda_id uuid references public.ag_passagens(id) on delete set null,
  briefing_id uuid references public.ag_passagens(id) on delete set null,
  versao int,
  rodada int,
  repeticoes int not null default 0,
  status text not null default 'rascunho',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ag_passagens enable row level security;
drop policy if exists own_all on public.ag_passagens;
create policy own_all on public.ag_passagens for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create index if not exists ag_passagens_cliente on public.ag_passagens(client_id, tipo, created_at);
create index if not exists ag_passagens_owner on public.ag_passagens(owner_id);
