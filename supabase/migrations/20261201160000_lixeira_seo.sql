-- Busca e SEO: liga a lixeira geral na seo_fichas (sem ela, apagar pela lixeira dava "tabela sem lixeira"
-- e a ficha apagada junto com o perfil não voltava ao recuperar).
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'lixeira_ligar') then
    perform private.lixeira_ligar('seo_fichas');
  end if;
end $$;
