-- Busca e SEO (pedido do Vinícius, 01/12/2026): ferramenta geral do HUB, para qualquer perfil.
-- Uma ficha de busca por perfil (termos e perguntas que o cliente usa para procurar, dados do negócio
-- e o andamento por canal: site, Google, Instagram e IAs) e o SEO de cada tela no criador de páginas.
-- Só aditivo e idempotente.
create table if not exists public.seo_fichas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null unique references public.ig_accounts(id) on delete cascade,
  -- {nome, categoria, descricao, cidade, area_atendida, endereco, cep, telefone, whatsapp, email, horario, site, google_perfil, instagram}
  negocio jsonb not null default '{}'::jsonb,
  -- [{termo, intencao: comprar|saber|local|marca, prioridade: 1|2|3, nota}]
  termos jsonb not null default '[]'::jsonb,
  -- [{pergunta, resposta}]: viram FAQ no site e base para as IAs citarem o negócio
  perguntas jsonb not null default '[]'::jsonb,
  -- itens marcados à mão por canal: {"google": {"fotos": true, ...}, "ia": {...}}
  canais jsonb not null default '{}'::jsonb,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.seo_fichas enable row level security;
drop policy if exists seo_fichas_ler on public.seo_fichas;
create policy seo_fichas_ler on public.seo_fichas for select to authenticated using (public.ig_can(account_id));
drop policy if exists seo_fichas_criar on public.seo_fichas;
create policy seo_fichas_criar on public.seo_fichas for insert to authenticated with check (public.ig_can_admin(account_id));
drop policy if exists seo_fichas_mudar on public.seo_fichas;
create policy seo_fichas_mudar on public.seo_fichas for update to authenticated using (public.ig_can_admin(account_id)) with check (public.ig_can_admin(account_id));
revoke all on public.seo_fichas from anon;

create or replace trigger seo_fichas_touch before update on public.seo_fichas
  for each row execute function public.design_touch();

-- SEO por tela da página: {"<slug>": {titulo, descricao, endereco, imagem, indexar}}.
-- Fica fora das versões para não se perder quando o Claude grava uma versão nova.
alter table public.web_pages add column if not exists seo jsonb not null default '{}'::jsonb;
comment on column public.web_pages.seo is 'SEO por tela: {slug: {titulo, descricao, endereco, imagem, indexar}}';

-- Search Console do site do perfil (consultas e páginas dos últimos 28 dias), atualizado pela ficha
alter table public.seo_fichas add column if not exists console jsonb;
-- termo de busca do card do Quadro (vem da ficha): falado no gancho e na 1ª linha da legenda
alter table public.content_ideas add column if not exists termo_busca text;
comment on column public.content_ideas.termo_busca is 'Termo de busca do post, da ficha de Busca e SEO do perfil';
