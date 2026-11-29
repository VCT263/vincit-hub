-- Compras em tempo real da Nuvemshop para a landing de lançamento (29/11/2026).
-- Pedido do Vinícius: mostrar na página do Grupo VIP quem acabou de comprar, com pedidos reais.
-- LGPD: guarda só primeiro nome, cidade/UF, peça, tamanho e hora. Nada de sobrenome, contato ou endereço.
-- Some sozinho depois de 30 dias. O token da loja fica no schema private (fora da API).

create table if not exists private.ns_lojas (
  store_id text primary key,
  owner_id uuid references auth.users(id) on delete cascade,
  access_token text not null,
  scope text,
  criado_em timestamptz not null default now()
);

create table if not exists public.ns_compras (
  id bigserial primary key,
  store_id text not null,
  order_id text not null,
  primeiro_nome text,
  cidade text,
  uf text,
  itens jsonb not null default '[]'::jsonb,
  pago_em timestamptz not null default now(),
  unique (store_id, order_id)
);
create index if not exists ns_compras_loja_pago on public.ns_compras (store_id, pago_em desc);
alter table public.ns_compras enable row level security;
-- sem policies: só as funções abaixo leem e gravam

create or replace function public.ns_salvar_loja(p_secret text, p_owner uuid, p_store_id text, p_token text, p_scope text)
returns void language plpgsql security definer set search_path to '' as $$
begin
  perform private.check_secret(p_secret);
  insert into private.ns_lojas (store_id, owner_id, access_token, scope) values (p_store_id, p_owner, p_token, p_scope)
  on conflict (store_id) do update set owner_id = excluded.owner_id, access_token = excluded.access_token, scope = excluded.scope, criado_em = now();
end $$;

create or replace function public.ns_token(p_secret text, p_store_id text)
returns text language plpgsql security definer set search_path to '' as $$
begin
  perform private.check_secret(p_secret);
  return (select access_token from private.ns_lojas where store_id = p_store_id);
end $$;

create or replace function public.ns_registrar_compra(p_secret text, p_store_id text, p_order_id text, p_nome text, p_cidade text, p_uf text, p_itens jsonb, p_pago_em timestamptz)
returns void language plpgsql security definer set search_path to '' as $$
begin
  perform private.check_secret(p_secret);
  insert into public.ns_compras (store_id, order_id, primeiro_nome, cidade, uf, itens, pago_em)
  values (p_store_id, p_order_id, p_nome, p_cidade, p_uf, coalesce(p_itens, '[]'::jsonb), coalesce(p_pago_em, now()))
  on conflict (store_id, order_id) do nothing;
  delete from public.ns_compras where store_id = p_store_id and pago_em < now() - interval '30 days';
end $$;

-- LGPD da Nuvemshop: loja desinstalou (store/redact) apaga tudo da loja
create or replace function public.ns_apagar_loja(p_secret text, p_store_id text)
returns void language plpgsql security definer set search_path to '' as $$
begin
  perform private.check_secret(p_secret);
  delete from public.ns_compras where store_id = p_store_id;
  delete from private.ns_lojas where store_id = p_store_id;
end $$;

-- Leitura pública para a landing: só o que aparece na tela, das últimas 72 horas (ou desde p_desde)
create or replace function public.ns_ao_vivo(p_store_id text, p_desde timestamptz default null)
returns jsonb language sql stable security definer set search_path to '' as $$
  with c as (
    select * from public.ns_compras
    where store_id = p_store_id and pago_em >= coalesce(p_desde, now() - interval '72 hours')
  )
  select jsonb_build_object(
    'pecas', coalesce((select sum(coalesce((i->>'qtd')::int, 1)) from c, jsonb_array_elements(c.itens) i), 0),
    'pedidos', (select count(*) from c),
    'cidades', (select count(distinct lower(cidade)) from c where cidade is not null),
    'ultimas', coalesce((select jsonb_agg(x order by x.pago_em desc) from (
      select primeiro_nome as nome, cidade, uf, itens, pago_em from c order by pago_em desc limit 20) x), '[]'::jsonb)
  );
$$;

revoke all on function public.ns_salvar_loja(text, uuid, text, text, text) from public;
revoke all on function public.ns_token(text, text) from public;
revoke all on function public.ns_registrar_compra(text, text, text, text, text, text, jsonb, timestamptz) from public;
revoke all on function public.ns_apagar_loja(text, text) from public;
grant execute on function public.ns_salvar_loja(text, uuid, text, text, text) to anon, authenticated;
grant execute on function public.ns_token(text, text) to anon, authenticated;
grant execute on function public.ns_registrar_compra(text, text, text, text, text, text, jsonb, timestamptz) to anon, authenticated;
grant execute on function public.ns_apagar_loja(text, text) to anon, authenticated;
grant execute on function public.ns_ao_vivo(text, timestamptz) to anon, authenticated;
