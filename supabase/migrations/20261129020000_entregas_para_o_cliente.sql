-- Entregas da agência visíveis para o cliente (29/11/2026, pedido do Vinícius:
-- "mande tudo que a VINCIT produziu para a ISYS no compartilhamento como cliente na conta dela").
-- Regra: quem é dono do perfil do Instagram (ig_accounts.owner_id) ou membro dele (ig_can) LÊ o que
-- a agência gravou ligado a esse perfil: site e páginas, motions, kit de estilo e cards do Quadro.
-- Só leitura: editar e apagar continuam com quem criou. Nada do Gestor (dinheiro) entra aqui.

-- site e páginas do estúdio (Design › Páginas e sites)
drop policy if exists web_pages_perfil_select on public.web_pages;
create policy web_pages_perfil_select on public.web_pages for select to authenticated
  using (account_id is not null and archived_at is null and public.ig_can(account_id));

-- motions do Audiovisual
drop policy if exists av_motions_perfil_select on public.av_motions;
create policy av_motions_perfil_select on public.av_motions for select to authenticated
  using (account_id is not null and public.ig_can(account_id));

-- kit de estilo / kit de marca
drop policy if exists av_style_kits_perfil_select on public.av_style_kits;
create policy av_style_kits_perfil_select on public.av_style_kits for select to authenticated
  using (account_id is not null and public.ig_can(account_id));

-- cards do Quadro (roteiros, ideias): o dono do perfil também vê, não só os membros
drop policy if exists perfil_dono_select on public.content_ideas;
create policy perfil_dono_select on public.content_ideas for select to authenticated
  using (account_id is not null and exists (select 1 from public.ig_accounts a where a.id = content_ideas.account_id and a.owner_id = auth.uid()));

-- status dos cards de outra conta (para o Quadro pôr cada card na coluna da mesma etapa)
create or replace function public.content_shared_owners() returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct c.owner_id from public.content_ideas c
  join public.ig_account_members m on m.account_id = c.account_id
  where m.user_id = auth.uid() and m.role in ('editor','cliente') and c.owner_id <> auth.uid()
  union
  select distinct c.owner_id from public.content_ideas c
  join public.ig_accounts a on a.id = c.account_id
  where a.owner_id = auth.uid() and c.owner_id <> auth.uid();
$$;
revoke all on function public.content_shared_owners() from public, anon;
grant execute on function public.content_shared_owners() to authenticated;
