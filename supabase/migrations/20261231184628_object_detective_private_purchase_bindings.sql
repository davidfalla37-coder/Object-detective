


create schema od_billing;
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







create or replace function od_billing.has_bound_acknowledged_purchase(p_hash text,p_account text,p_product text)
returns boolean language sql stable security invoker set search_path = '' as $$
 select exists(select 1 from od_billing.purchases
 where token_hash=p_hash and account_id=p_account and product_id=p_product
   and acknowledged and not revoked)
$$;
revoke all on function od_billing.has_bound_acknowledged_purchase(text,text,text) from public;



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



revoke all on schema od_billing from anon, authenticated;
revoke all on all tables in schema od_billing from anon, authenticated;
revoke all on all functions in schema od_billing from anon, authenticated;