-- Fila de render de Reel em servidor (render-worker/): o bruto sobe para o Storage, o worker renderiza e devolve o mp4.
create table if not exists public.av_render_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  content_id uuid references public.content_ideas(id) on delete set null,
  kit_id uuid,
  status text not null default 'aguardando' check (status in ('aguardando','renderizando','pronto','erro')),
  source_path text not null,
  source_name text,
  job jsonb,
  result_path text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists av_render_jobs_owner on public.av_render_jobs(owner_id, created_at desc);
alter table public.av_render_jobs enable row level security;
drop policy if exists av_render_jobs_own on public.av_render_jobs;
create policy av_render_jobs_own on public.av_render_jobs for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- bucket privado: <owner_id>/<arquivo>
insert into storage.buckets (id, name, public) values ('reels', 'reels', false) on conflict (id) do nothing;
drop policy if exists reels_read on storage.objects;
create policy reels_read on storage.objects for select using (bucket_id = 'reels' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists reels_insert on storage.objects;
create policy reels_insert on storage.objects for insert with check (bucket_id = 'reels' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists reels_delete on storage.objects;
create policy reels_delete on storage.objects for delete using (bucket_id = 'reels' and (storage.foldername(name))[1] = (select auth.uid())::text);
