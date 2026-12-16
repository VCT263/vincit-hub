-- Painel do Grupo (grupo Palas): uso só do superadmin, 6 meses a partir de jan/2027 (revisão em abril/2027).
-- Tabelas com prefixo pg_, RLS ligado, acesso só superadmin (public.is_superadmin()).
-- Sem DROP, sem dado de teste. A carga inicial vem do pedido do Vinícius de 16/12/2026 e está marcada como não conferida.

create table if not exists public.pg_config (
  chave text primary key,
  valor numeric not null,
  rotulo text not null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.pg_empresas (
  slug text primary key,
  nome text not null,
  regime text not null default 'não conferido',
  regime_conferido boolean not null default false,
  observacao text,
  ordem int not null default 0
);

create table if not exists public.pg_metricas (
  id uuid primary key default gen_random_uuid(),
  empresa text not null references public.pg_empresas(slug),
  mes date not null,                       -- primeiro dia do mês (ou do mês final da janela)
  janela_meses int not null default 1,     -- 1 = mês; 12 = soma dos últimos 12 meses
  receita numeric,
  custo numeric,
  caixa numeric,
  meta numeric,
  maior_cliente numeric,                   -- valor do maior cliente no período
  horas numeric,
  nota text,
  fonte text not null,
  responsavel text not null,
  data_ref date not null,
  exemplo boolean not null default false,
  unique (empresa, mes, janela_meses, exemplo)
);

create table if not exists public.pg_marcos (
  id uuid primary key default gen_random_uuid(),
  rotulo text not null,
  valor numeric not null,
  prazo date not null,
  responsavel text not null default 'Vinícius',
  fonte text not null,
  data_ref date not null,
  unique (rotulo)
);

create table if not exists public.pg_registro (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('risco','oportunidade')),
  codigo text not null unique,
  titulo text not null,
  categoria text not null,
  gravidade text not null check (gravidade in ('alta','média','baixa')),
  sinal text not null,
  dono text not null,
  proximo_passo text not null,
  revisar_em date not null,
  status text not null default 'aberto',
  fonte text not null,
  data_ref date not null,
  exemplo boolean not null default false
);

create table if not exists public.pg_prazos (
  id uuid primary key default gen_random_uuid(),
  empresa text not null references public.pg_empresas(slug),
  tipo text not null check (tipo in ('documento','vesting','regime')),
  titulo text not null,
  prazo date,
  situacao text not null default 'não conferido',
  responsavel text not null,
  fonte text not null,
  data_ref date not null,
  exemplo boolean not null default false,
  unique (empresa, tipo, titulo)
);

create table if not exists public.pg_distribuicoes (
  id uuid primary key default gen_random_uuid(),
  mes date not null,
  fonte_pagadora text not null,
  valor numeric not null,
  responsavel text not null,
  fonte text not null,
  data_ref date not null,
  exemplo boolean not null default false
);

create table if not exists public.pg_decisoes (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  depois_do_sim text not null,
  responsavel text not null default 'Vinícius',
  criada_em date not null default current_date,
  decidida_em date,
  exemplo boolean not null default false
);

create table if not exists public.pg_testes (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  inicio date not null,
  prazo date not null,                     -- início + 4 semanas
  concluido boolean not null default false,
  responsavel text not null,
  exemplo boolean not null default false
);

do $$
declare t text;
begin
  foreach t in array array['pg_config','pg_empresas','pg_metricas','pg_marcos','pg_registro','pg_prazos','pg_distribuicoes','pg_decisoes','pg_testes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    if not exists (select 1 from pg_policies where schemaname='public' and tablename=t and policyname=t||'_superadmin') then
      execute format('create policy %I on public.%I for all to authenticated using ((select public.is_superadmin())) with check ((select public.is_superadmin()))', t||'_superadmin', t);
    end if;
  end loop;
end $$;

-- Carga inicial (pedido do Vinícius, 16/12/2026). Nada aqui foi conferido com documento.
insert into public.pg_config (chave, valor, rotulo) values
  ('limite_cliente_pct', 60, 'Maior cliente acima de (% da receita)'),
  ('limite_horas_mes', 100, 'Horas acima de (por mês)'),
  ('alerta_lucro', 50000, 'Alerta de distribuição de lucro perto de (R$)')
on conflict (chave) do nothing;

insert into public.pg_empresas (slug, nome, regime, regime_conferido, observacao, ordem) values
  ('vincit', 'VINCIT', 'não conferido', false, 'Enquadramento (MEI ou Simples) não conferido. MEI e Simples não aceitam sócio PJ: conferir com o contador.', 1),
  ('isys', 'Isys', 'não conferido', false, 'Vinícius COO a partir de 15%, com vesting (cliff de 12 meses).', 2),
  ('ipm', 'IPM Studio', 'não conferido', false, 'Produto e case. Propriedade em aberto.', 3)
on conflict (slug) do nothing;

insert into public.pg_metricas (empresa, mes, janela_meses, receita, maior_cliente, horas, nota, fonte, responsavel, data_ref) values
  ('vincit', '2026-11-01', 12, 100100, 91000, 100,
   'Domus/IPM R$ 91,0 mil (91%); avulsos R$ 9,1 mil; pró-labore R$ 97,4 mil; capacidade 100 h/mês (cerca de R$ 25 mil/mês).',
   'Pedido do Vinícius, 16/12/2026 (12 meses até nov/2026). Não conferido com extrato.', 'Vinícius', '2026-12-16')
on conflict do nothing;

insert into public.pg_marcos (rotulo, valor, prazo, fonte, data_ref) values
  ('R$ 25 mil por mês', 25000, '2027-01-31', 'Pedido do Vinícius, 16/12/2026', '2026-12-16'),
  ('R$ 60 mil por mês', 60000, '2027-05-31', 'Pedido do Vinícius, 16/12/2026', '2026-12-16')
on conflict do nothing;

insert into public.pg_registro (tipo, codigo, titulo, categoria, gravidade, sinal, dono, proximo_passo, revisar_em, fonte, data_ref) values
  ('risco','R1','Cliente único: 91% da receita vem da Domus/IPM','Receita','alta','Maior cliente acima de 60% da receita do mês','Vinícius','Abrir 2 frentes de receita fora da Domus (O1 e O2) e acompanhar o % todo mês','2027-04-30','Estudo da holding, 16/12/2026. Gravidade proposta, não validada.','2026-12-16'),
  ('risco','R2','Pessoa-chave: a operação depende só do Vinícius','Pessoas','alta','Horas acima de 100 por mês','Vinícius','Listar o que só ele faz e escolher 1 item para documentar ou delegar por mês','2027-04-30','Estudo da holding, 16/12/2026. Gravidade proposta, não validada.','2026-12-16'),
  ('risco','R3','Estrutura: MEI e Simples não aceitam sócio PJ; enquadramento da VINCIT não conferido','Jurídico e tributário','média','Qualquer decisão de sociedade sem parecer do contador','Vinícius','Perguntar ao contador o enquadramento atual da VINCIT e o efeito de entrar como sócio em outra empresa','2027-01-31','Estudo da holding, 16/12/2026. Não conferido com o contador.','2026-12-16'),
  ('risco','R4','Caixa: falta visão do caixa por empresa','Caixa','alta','Distância até R$ 25 mil (31/01/2027) e R$ 60 mil (31/05/2027) piorando mês a mês','Vinícius','Lançar receita e custo do mês das 3 empresas no painel até o dia 5','2027-04-30','Estudo da holding, 16/12/2026. Gravidade proposta, não validada.','2026-12-16'),
  ('oportunidade','O1','Oferta mensal padrão para diluir a dependência da Domus','Receita','média','Teste de 4 semanas com 1 cliente novo','Vinícius','Definir a oferta e rodar o teste de 4 semanas','2027-04-30','Estudo da holding, 16/12/2026.','2026-12-16'),
  ('oportunidade','O2','Parceria com plataforma','Receita','média','Resposta de 1 plataforma ao contato','Vinícius','Escolher 1 plataforma e fazer o primeiro contato','2027-04-30','Estudo da holding, 16/12/2026.','2026-12-16'),
  ('oportunidade','O3','Nova sociedade (máximo 1 por semestre, só com a meta da VINCIT batida)','Capital','baixa','Meta de R$ 25 mil batida por 2 meses seguidos','Vinícius','Não abrir antes da meta; revisar em abril/2027','2027-04-30','Estudo da holding, 16/12/2026.','2026-12-16')
on conflict (codigo) do nothing;

insert into public.pg_prazos (empresa, tipo, titulo, prazo, situacao, responsavel, fonte, data_ref) values
  ('vincit','regime','Regime tributário da VINCIT', null, 'não conferido', 'Vinícius', 'Conferir com o contador', '2026-12-16'),
  ('isys','regime','Regime da Isys', null, 'não conferido', 'Vinícius', 'Conferir com o contador', '2026-12-16'),
  ('ipm','regime','Regime e propriedade do IPM Studio', null, 'em aberto', 'Vinícius', 'Pedido do Vinícius, 16/12/2026', '2026-12-16'),
  ('isys','documento','Documentos societários da Isys (contrato social, acordo de sócios)', null, 'não conferido', 'Vinícius', 'Conferir o que existe assinado', '2026-12-16'),
  ('isys','vesting','Vesting do Vinícius na Isys: cliff de 12 meses (início não informado)', null, 'início não conferido', 'Vinícius', 'Pedido do Vinícius, 16/12/2026', '2026-12-16')
on conflict do nothing;

-- Registrar a versão (rodar depois do SQL acima, no SQL Editor do Supabase):
-- insert into supabase_migrations.schema_migrations (version, name) values ('20261216000100', 'painel_grupo') on conflict do nothing;
