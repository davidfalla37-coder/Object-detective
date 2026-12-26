-- STAGING ONLY. Founding testers receive lifetime Pro only after owner-approved
-- allocation to a verified opaque account. No grants are inserted by migration.
create table if not exists od_billing.lifetime_pro_grants (
 account_id text primary key check (account_id ~ '^[a-f0-9]{64}$'),
 granted_at timestamptz not null default now(),
 revoked_at timestamptz
);
alter table od_billing.lifetime_pro_grants enable row level security;
revoke all on od_billing.lifetime_pro_grants from public;
create or replace function od_billing.has_lifetime_pro_grant(p_account text)
returns boolean language sql stable security invoker set search_path = '' as $$
 select exists(select 1 from od_billing.lifetime_pro_grants
 where account_id=p_account and revoked_at is null)
$$;
revoke all on function od_billing.has_lifetime_pro_grant(text) from public;
-- Only a trusted restricted server role may check grants. Issuance and revocation
-- require a separate privileged owner workflow; never expose them to the client.
