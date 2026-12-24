create schema od_entitlements;
revoke all on schema od_entitlements from public, anon, authenticated;
grant usage on schema od_entitlements to service_role;
create table od_entitlements.founding_testers (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz
);
alter table od_entitlements.founding_testers enable row level security;
revoke all on od_entitlements.founding_testers from public, anon, authenticated, service_role;
grant select (token_hash, revoked_at) on od_entitlements.founding_testers to service_role;
create function od_entitlements.issue_founding_tester()
returns text language plpgsql security invoker set search_path = '' as $$
declare
  code text := replace(pg_catalog.gen_random_uuid()::text, '-', '') || replace(pg_catalog.gen_random_uuid()::text, '-', '');
begin
  insert into od_entitlements.founding_testers(token_hash)
  values (pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(code, 'UTF8')), 'hex'));
  return code;
end;
$$;
revoke all on function od_entitlements.issue_founding_tester() from public, anon, authenticated, service_role;
grant execute on function od_entitlements.issue_founding_tester() to postgres;
create function public.od_verify_founding_tester(p_token_hash text)
returns boolean language sql stable security invoker set search_path = '' as $$
 select exists(select 1 from od_entitlements.founding_testers
 where token_hash = p_token_hash and revoked_at is null);
$$;
revoke all on function public.od_verify_founding_tester(text) from public, anon, authenticated, service_role;
grant execute on function public.od_verify_founding_tester(text) to service_role;
comment on table od_entitlements.founding_testers is 'Permanent complimentary Pro grants for approved founding testers. No expiry or payment dependency. Revoke only for credential compromise or explicit removal; replace compromised keys without losing eligibility.';
