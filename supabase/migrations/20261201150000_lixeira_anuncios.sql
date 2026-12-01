-- Central de anúncios: liga a lixeira geral nas tabelas novas (o botão de lixeira da campanha dava "tabela sem lixeira").
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'lixeira_ligar') then
    perform private.lixeira_ligar('ad_campaigns');
    perform private.lixeira_ligar('ad_readings');
  end if;
end $$;
