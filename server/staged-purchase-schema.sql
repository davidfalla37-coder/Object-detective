-- Staged schema, not applied to any live database.
-- Opaque account IDs only; store SHA-256 token digests rather than raw purchase tokens.
-- No direct client access. Backend must authenticate account and verify Google first.
create schema if not exists od_billing;
revoke all on schema od_billing from public;
create table if not exists od_billing.purchases (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  account_id text not null check (length(account_id) between 1 and 64),
  product_id text not null,
  expires_at timestamptz not null,
  acknowledged boolean not null default false,
  revoked boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table od_billing.purchases enable row level security;
revoke all on od_billing.purchases from public;

-- Bind only after independent purchase verification; never transfer token ownership.
-- A revoked token cannot be restored by a delayed request.
create or replace function od_billing.bind_purchase(
  p_hash text, p_account text, p_product text, p_expiry timestamptz, p_ack boolean
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_expiry <= now() then return false; end if;
  insert into od_billing.purchases as existing(token_hash,account_id,product_id,expires_at,acknowledged)
  values(p_hash,p_account,p_product,p_expiry,p_ack)
  on conflict(token_hash) do update set
    expires_at=excluded.expires_at,
    acknowledged=existing.acknowledged or excluded.acknowledged,
    updated_at=now()
  where existing.account_id=excluded.account_id and existing.product_id=excluded.product_id
    and not existing.revoked;
  return found;
end;
$$;
-- Only call with the linked token from a verified Google purchase. Atomically
-- bind the replacement and revoke the linked entitlement (even if the old
-- token was not yet seen). Keep the previous owner recorded, never transfer it.
-- A tombstone prevents a delayed request from granting the retired token.
create or replace function od_billing.bind_purchase_with_linked(
  p_hash text, p_account text, p_product text, p_expiry timestamptz, p_ack boolean, p_linked_hash text
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_linked_hash is null or p_linked_hash !~ '^[a-f0-9]{64}$' or p_linked_hash=p_hash then return false; end if;
  if not od_billing.bind_purchase(p_hash,p_account,p_product,p_expiry,p_ack) then return false; end if;
  insert into od_billing.purchases(token_hash,account_id,product_id,expires_at,acknowledged,revoked)
  values(p_linked_hash,p_account,p_product,now(),false,true)
  on conflict(token_hash) do update set revoked=true,updated_at=now();
  return true;
end;
$$;
create or replace function od_billing.mark_acknowledged(p_hash text,p_account text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update od_billing.purchases set acknowledged=true,updated_at=now()
  where token_hash=p_hash and account_id=p_account and not revoked and expires_at>now();
  return found;
end;
$$;
create or replace function od_billing.revoke_purchase(p_hash text,p_account text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update od_billing.purchases set revoked=true,updated_at=now()
  where token_hash=p_hash and account_id=p_account;
  return found;
end;
$$;
revoke all on all functions in schema od_billing from public;
-- No grants are made here. A restricted backend role must be configured at deployment.
-- Never use these rows alone as proof of current access: revalidate with Google.

-- STAGING ONLY: a UI status probe verifies provider eligibility/expiry first.
-- This local read checks that restoration has already bound/acknowledged the
-- current token and it has not been revoked. Local expires_at may predate a
-- verified renewal; this function alone is NEVER proof of paid access.
create or replace function od_billing.has_bound_acknowledged_purchase(p_hash text,p_account text,p_product text)
returns boolean language sql stable security invoker set search_path = '' as $$
 select exists(select 1 from od_billing.purchases
 where token_hash=p_hash and account_id=p_account and product_id=p_product
   and acknowledged and not revoked)
$$;
revoke all on function od_billing.has_bound_acknowledged_purchase(text,text,text) from public;
