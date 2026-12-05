-- Rotina: cada pessoa escolhe o próprio ciclo de planejar e revisar (período, dias, blocos e perguntas)
-- e guarda as prioridades e as respostas de cada período. Só aditivo.
create table if not exists public.rotina_ciclos (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.rotina_registros (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  periodo text not null default 'semana',
  inicio date not null,
  fim date not null,
  foco jsonb not null default '[]'::jsonb,
  respostas jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, inicio, periodo)
);
create index if not exists rotina_registros_owner_inicio on public.rotina_registros (owner_id, inicio desc);

alter table public.rotina_ciclos enable row level security;
alter table public.rotina_registros enable row level security;
drop policy if exists rotina_ciclos_dono on public.rotina_ciclos;
create policy rotina_ciclos_dono on public.rotina_ciclos for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists rotina_registros_dono on public.rotina_registros;
create policy rotina_registros_dono on public.rotina_registros for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
