-- Central de anúncios (01/12/2026): campanhas pagas por perfil e as leituras do Gerenciador de Anúncios.
-- Só aditivo e idempotente. Os anúncios em si continuam sendo cards do Quadro (content_ideas.is_ad + ad_brief),
-- ligados à campanha por ad_brief.campanha_id. Quem lê o Gerenciador é o Claude (MCP oficial da Meta, só leitura);
-- o HUB guarda a campanha, a leitura e a decisão.

create table if not exists public.ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null references public.ig_accounts(id) on delete cascade,
  nome text not null,
  objetivo text not null default 'vendas',      -- vendas | mensagens | trafego | engajamento | cadastros | reconhecimento
  status text not null default 'rascunho',      -- rascunho | no_ar | pausada | encerrada
  inicio date,
  fim date,
  verba_diaria numeric,
  verba_total numeric,
  oferta text,
  destino_url text,
  utm_campaign text,
  publico jsonb not null default '{}'::jsonb,   -- regiao, idade, descoberta_pct, aquecimento_pct, observacao
  metrica text,                                 -- a métrica que decide (cpa, custo_conversa, roas, ctr…)
  alvo numeric,                                 -- valor-alvo da métrica (ex.: CPA de R$ 40)
  estrutura text,                               -- como a campanha está montada no Gerenciador
  meta_ids jsonb not null default '{}'::jsonb,  -- ids no Gerenciador (campanha, conjuntos), quando houver
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists ad_campaigns_account_idx on public.ad_campaigns(account_id, created_at desc);

create table if not exists public.ad_readings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null references public.ig_accounts(id) on delete cascade,
  campaign_id uuid references public.ad_campaigns(id) on delete set null,
  de date,
  ate date,
  fonte text not null default 'meta_mcp',       -- meta_mcp | exportacao | manual
  totais jsonb not null default '{}'::jsonb,     -- gasto, impressoes, alcance, frequencia, cliques_link, conversas, compras, receita
  anuncios jsonb not null default '[]'::jsonb,   -- uma linha por anúncio: nome, conteudo_id, métricas, decisao, motivo
  texto text,                                    -- leitura em Markdown (o que fazer na semana)
  created_at timestamptz not null default now()
);
create index if not exists ad_readings_account_idx on public.ad_readings(account_id, created_at desc);
create index if not exists ad_readings_campaign_idx on public.ad_readings(campaign_id, created_at desc);

alter table public.ad_campaigns enable row level security;
alter table public.ad_readings enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'ad_campaigns' and policyname = 'adc_sel') then
    create policy adc_sel on public.ad_campaigns for select to authenticated using (public.ig_can(account_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ad_campaigns' and policyname = 'adc_ins') then
    create policy adc_ins on public.ad_campaigns for insert to authenticated with check (public.ig_can(account_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ad_campaigns' and policyname = 'adc_upd') then
    create policy adc_upd on public.ad_campaigns for update to authenticated using (public.ig_can(account_id)) with check (public.ig_can(account_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ad_campaigns' and policyname = 'adc_del') then
    create policy adc_del on public.ad_campaigns for delete to authenticated using (public.ig_can_admin(account_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ad_readings' and policyname = 'adr_sel') then
    create policy adr_sel on public.ad_readings for select to authenticated using (public.ig_can(account_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ad_readings' and policyname = 'adr_ins') then
    create policy adr_ins on public.ad_readings for insert to authenticated with check (public.ig_can(account_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ad_readings' and policyname = 'adr_upd') then
    create policy adr_upd on public.ad_readings for update to authenticated using (public.ig_can(account_id)) with check (public.ig_can(account_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ad_readings' and policyname = 'adr_del') then
    create policy adr_del on public.ad_readings for delete to authenticated using (public.ig_can_admin(account_id));
  end if;
end $$;

grant select, insert, update, delete on public.ad_campaigns, public.ad_readings to authenticated;
