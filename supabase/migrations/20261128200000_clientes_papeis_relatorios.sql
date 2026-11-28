-- HUB pronto para novos clientes (28/11/2026)
-- 1) papéis por pessoa (agência, cliente, editor) e pedido de acesso que espera a aprovação do administrador
-- 2) convites ligados a um perfil, com o papel da pessoa nele
-- 3) editor e cliente veem os cards do perfil no Quadro (editor também move e edita)
-- 4) modelo de negócio do cliente, relatórios mensais e situação do cadastro do cliente

-- ── papéis ──
alter table public.profiles add column if not exists papel text;
alter table public.profiles add column if not exists pedido jsonb;
alter table public.profiles drop constraint if exists profiles_papel_check;
alter table public.profiles add constraint profiles_papel_check check (papel is null or papel in ('agencia','cliente','editor'));

alter table public.invites add column if not exists papel text;
alter table public.invites add column if not exists account_id uuid references public.ig_accounts(id) on delete set null;
alter table public.invites add column if not exists client_id uuid references public.ag_clients(id) on delete set null;

alter table public.ig_account_members drop constraint if exists ig_account_members_role_check;
alter table public.ig_account_members add constraint ig_account_members_role_check check (role in ('admin','leitura','cliente','editor'));

-- papel da pessoa num perfil em que ela é membro (null se não for membro)
create or replace function public.ig_member_role(p_account uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.role from public.ig_account_members m where m.account_id = p_account and m.user_id = auth.uid();
$$;
revoke all on function public.ig_member_role(uuid) from public, anon;
grant execute on function public.ig_member_role(uuid) to authenticated;

-- donos dos cards que a pessoa vê como editor ou cliente (para mostrar as colunas certas do Quadro)
create or replace function public.content_shared_owners() returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct c.owner_id from public.content_ideas c
  join public.ig_account_members m on m.account_id = c.account_id
  where m.user_id = auth.uid() and m.role in ('editor','cliente') and c.owner_id <> auth.uid();
$$;
revoke all on function public.content_shared_owners() from public, anon;
grant execute on function public.content_shared_owners() to authenticated;

drop policy if exists member_select on public.content_ideas;
create policy member_select on public.content_ideas for select to authenticated
  using (account_id is not null and public.ig_member_role(account_id) in ('editor','cliente','admin'));
drop policy if exists member_update on public.content_ideas;
create policy member_update on public.content_ideas for update to authenticated
  using (account_id is not null and public.ig_member_role(account_id) in ('editor','admin'))
  with check (account_id is not null and public.ig_member_role(account_id) in ('editor','admin'));

drop policy if exists shared_select on public.content_statuses;
create policy shared_select on public.content_statuses for select to authenticated
  using (owner_id in (select public.content_shared_owners()));

-- ── cadastro: guarda o pedido, aplica o convite e avisa o administrador ──
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare inv record; m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb); v_cpf text; v_papel text; adm record;
begin
  v_cpf := nullif(regexp_replace(coalesce(m->>'cpf', ''), '\D', '', 'g'), '');
  if v_cpf is not null and not public.is_valid_cpf(v_cpf) then raise exception 'CPF_INVALIDO'; end if;
  if v_cpf is not null and exists (select 1 from public.profiles where cpf = v_cpf) then raise exception 'CPF_DUPLICADO'; end if;
  select * into inv from public.invites where lower(email) = lower(new.email) and accepted_at is null limit 1;
  v_papel := coalesce(inv.papel, case when m->>'papel' in ('agencia','cliente','editor') then m->>'papel' end);
  insert into public.profiles (id, email, name, company, cpf, phone, terms_accepted_at, status, plan_id, tools, expires_at, papel, pedido)
  values (new.id, new.email, coalesce(nullif(m->>'name', ''), inv.name), coalesce(inv.company, nullif(m->>'company', '')), v_cpf, nullif(m->>'phone', ''),
          case when coalesce((m->>'terms')::boolean, false) then now() end,
          case when inv.id is not null then 'ativo' else 'pendente' end, inv.plan_id, inv.tools, inv.expires_at, v_papel,
          case when inv.id is null then jsonb_strip_nulls(jsonb_build_object('papel', m->>'papel', 'empresa', nullif(m->>'company', ''), 'mensagem', nullif(m->>'mensagem', ''), 'em', now())) end)
  on conflict (id) do nothing;
  if inv.id is not null then
    update public.invites set accepted_at = now() where id = inv.id;
    -- convite ligado a um perfil: a pessoa já entra como membro com o papel do convite
    if inv.account_id is not null then
      insert into public.ig_account_members(account_id, user_id, role)
      values (inv.account_id, new.id, case when inv.papel = 'agencia' then 'admin' when inv.papel in ('cliente','editor') then inv.papel else 'leitura' end)
      on conflict (account_id, user_id) do nothing;
      insert into public.ec_members(store_id, user_id) select st.id, new.id from public.ec_stores st where st.account_id = inv.account_id on conflict do nothing;
    end if;
  else
    -- pedido de acesso: aviso (e push) para cada administrador
    for adm in select id from public.profiles where role = 'superadmin' loop
      insert into public.notifications(owner_id, kind, title, body, href, source_type, source_id, dedup_key)
      values (adm.id, 'acesso', 'Pedido de acesso: ' || coalesce(nullif(m->>'name', ''), new.email),
              concat_ws(' · ', case m->>'papel' when 'cliente' then 'Cliente' when 'editor' then 'Editor' when 'agencia' then 'Agência' end, nullif(m->>'company', ''), new.email),
              '/admin?status=pendente', 'profile', new.id, 'acesso:' || new.id)
      on conflict (owner_id, dedup_key) do nothing;
    end loop;
  end if;
  return new;
end $function$;

-- administrador liga uma pessoa a um perfil com um papel (ao liberar o acesso)
create or replace function public.admin_link_member(p_account uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_superadmin() then raise exception 'Acesso negado'; end if;
  if p_role not in ('admin','leitura','cliente','editor') then raise exception 'Papel inválido'; end if;
  if exists (select 1 from public.ig_accounts where id = p_account and owner_id = p_user) then return; end if;
  insert into public.ig_account_members(account_id, user_id, role) values (p_account, p_user, p_role)
  on conflict (account_id, user_id) do update set role = excluded.role;
  insert into public.ec_members(store_id, user_id) select st.id, p_user from public.ec_stores st where st.account_id = p_account on conflict do nothing;
end $$;
revoke all on function public.admin_link_member(uuid, uuid, text) from public, anon;
grant execute on function public.admin_link_member(uuid, uuid, text) to authenticated;

-- avisa a pessoa quando o acesso é liberado
create or replace function public.profiles_aviso_liberado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'pendente' and new.status = 'ativo' then
    insert into public.notifications(owner_id, kind, title, body, href, source_type, source_id, dedup_key)
    values (new.id, 'acesso', 'Seu acesso ao VINCIT HUB foi liberado', 'Entre e siga os primeiros passos: conectar o Claude e o Google Drive.', '/conta/configurar', 'profile', new.id, 'liberado:' || new.id)
    on conflict (owner_id, dedup_key) do nothing;
  end if;
  return new;
end $$;
create or replace trigger profiles_aviso_liberado after update on public.profiles for each row execute function public.profiles_aviso_liberado();

-- ── cliente: modelo de negócio e relatórios ──
alter table public.ag_clients add column if not exists modelo text;

create table if not exists public.ag_reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null references public.ag_clients(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  data jsonb not null default '{}'::jsonb,
  analise text,
  ai_request_id uuid,
  status text not null default 'rascunho' check (status in ('rascunho','enviado')),
  share_token uuid not null default gen_random_uuid(),
  sent_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, month)
);
alter table public.ag_reports enable row level security;
drop policy if exists own_all on public.ag_reports;
create policy own_all on public.ag_reports for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create index if not exists ag_reports_owner on public.ag_reports(owner_id, month);

-- relatório pelo link do cliente (só o que foi marcado como enviado)
create or replace function public.report_public(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('month', r.month, 'data', r.data, 'analise', r.analise, 'cliente', coalesce(c.company, c.name),
                           'marca', (select json_build_object('nome', p.brand_name, 'logo', p.brand_logo_url, 'cor', p.brand_color) from public.profiles p where p.id = r.owner_id))
  from public.ag_reports r join public.ag_clients c on c.id = r.client_id
  where r.share_token = p_token and r.status = 'enviado' and r.archived_at is null;
$$;
revoke all on function public.report_public(uuid) from public;
grant execute on function public.report_public(uuid) to anon, authenticated;

-- situação do cadastro do cliente: quem entra, e se cada pessoa já ligou o Google e o Claude
create or replace function public.client_setup(p_client uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not exists (select 1 from public.ag_clients where id = p_client and owner_id = auth.uid()) then raise exception 'Acesso negado'; end if;
  select json_build_object(
    'perfis', coalesce((select json_agg(json_build_object('id', a.id, 'username', a.username, 'name', a.name, 'instagram', a.ig_user_id is not null,
                 'briefing', coalesce(jsonb_typeof(a.briefing) = 'object' and a.briefing <> '{}'::jsonb, false),
                 'entrevista', (select i.status from public.brand_interviews i where i.account_id = a.id order by i.updated_at desc limit 1),
                 'marca', (select d.id from public.design_projects d where d.kind = 'marca' and d.archived_at is null and (d.data->>'perfil_id' = a.id::text) limit 1)))
               from public.ig_accounts a where a.client_id = p_client), '[]'),
    'pessoas', coalesce((select json_agg(x) from (
        select distinct on (pr.id) pr.id, pr.name, pr.email, pr.status, pr.papel, m.role,
               exists (select 1 from private.google_tokens g where g.owner_id = pr.id and g.refresh_token is not null) as google,
               (exists (select 1 from public.hub_ai_seen h where h.user_id = pr.id) or exists (select 1 from public.ai_requests q where q.user_id = pr.id and q.status = 'done')) as claude
        from public.ig_accounts a
        join lateral (select a.owner_id as uid, 'dono'::text as role union all select mm.user_id, mm.role from public.ig_account_members mm where mm.account_id = a.id) m on true
        join public.profiles pr on pr.id = m.uid
        where a.client_id = p_client and pr.id <> auth.uid()) x), '[]'),
    'convites', coalesce((select json_agg(json_build_object('email', i.email, 'papel', i.papel, 'accepted_at', i.accepted_at)) from public.invites i where i.client_id = p_client), '[]')
  ) into r;
  return r;
end $$;
revoke all on function public.client_setup(uuid) from public, anon;
grant execute on function public.client_setup(uuid) to authenticated;
