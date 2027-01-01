-- Test the existing usage SQL against the exact purchase migration.
-- Run with psql only on a disposable staging database.
create role anon;
create role authenticated;
\ir ../supabase/migrations/20261231184628_object_detective_private_purchase_bindings.sql
\ir staged-ai-usage.sql
do $$
begin
 if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='od_billing' and (has_function_privilege('anon',p.oid,'execute')
 or has_function_privilege('authenticated',p.oid,'execute'))) then
 raise exception 'Private billing routine exposed';
 end if;
end $$;
