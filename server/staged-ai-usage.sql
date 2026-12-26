-- STAGING ONLY. Not applied to production. No user photos or text stored.
-- The trusted server must authenticate the account, independently verify its
-- entitlement and reserve one unit BEFORE every billable AI request.
-- Never expose this function to clients or take p_pro from the request body.
create table if not exists od_billing.monthly_ai_usage (
 account_id text not null check (account_id ~ '^[a-f0-9]{64}$'),
 month_start date not null check (extract(day from month_start)=1),
 used integer not null check (used between 1 and 30),
 primary key (account_id,month_start)
);
alter table od_billing.monthly_ai_usage enable row level security;
revoke all on od_billing.monthly_ai_usage from public;
create or replace function od_billing.reserve_ai_unit(p_account text,p_pro boolean)
returns table(allowed boolean,used_units integer,limit_units integer,period_start date)
language plpgsql security invoker set search_path = '' as $$
declare
 v_month date := date_trunc('month',now() at time zone 'UTC')::date;
 v_limit integer := case when p_pro is true then 30 else 3 end;
 v_used integer;
begin
 if p_account is null or p_account !~ '^[a-f0-9]{64}$' or p_pro is null then
  raise exception 'Verified account and entitlement required';
 end if;
 -- Atomic conditional update prevents simultaneous requests exceeding quota.
 insert into od_billing.monthly_ai_usage as u(account_id,month_start,used)
 values(p_account,v_month,1)
 on conflict(account_id,month_start) do update set used=u.used+1
 where u.used<v_limit
 returning u.used into v_used;
 if found then return query select true,v_used,v_limit,v_month;
 else
  select u.used into v_used from od_billing.monthly_ai_usage u
   where u.account_id=p_account and u.month_start=v_month;
  return query select false,v_used,v_limit,v_month;
 end if;
end;
$$;
revoke all on function od_billing.reserve_ai_unit(text,boolean) from public;
-- No grants here. The future backend role must have only the required access.
-- UTC calendar months; upgrade adds capacity, never resets prior usage.
-- No automatic refund: a failed client response may still have incurred AI cost.

-- Only after a fresh, independently verified, acknowledged Play record.
-- The purchase binding, linked-token revocation and usage reservation are one
-- transaction. A denied or revoked token cannot consume or grant paid quota.
create or replace function od_billing.reserve_verified_play_ai_unit(
 p_hash text,p_account text,p_product text,p_expiry timestamptz,p_linked_hash text
) returns table(entitled boolean,allowed boolean,used_units integer,limit_units integer,period_start date)
language plpgsql security invoker set search_path = '' as $$
declare v_bound boolean;
begin
 if p_hash is null or p_hash !~ '^[a-f0-9]{64}$'
    or p_account is null or p_account !~ '^[a-f0-9]{64}$'
    or p_product is null or length(trim(p_product))=0 or length(p_product)>256
    or p_expiry is null or not isfinite(p_expiry) or p_expiry<=now()
    or (p_linked_hash is not null and (p_linked_hash !~ '^[a-f0-9]{64}$' or p_linked_hash=p_hash)) then
  return query select false,false,null::integer,null::integer,null::date;
  return;
 end if;
 if p_linked_hash is null then
  v_bound:=od_billing.bind_purchase(p_hash,p_account,p_product,p_expiry,true);
 else
  v_bound:=od_billing.bind_purchase_with_linked(p_hash,p_account,p_product,p_expiry,true,p_linked_hash);
 end if;
 if v_bound is distinct from true then
  return query select false,false,null::integer,null::integer,null::date;
  return;
 end if;
 return query select true,r.allowed,r.used_units,r.limit_units,r.period_start
  from od_billing.reserve_ai_unit(p_account,true) r;
end;
$$;
revoke all on function od_billing.reserve_verified_play_ai_unit(text,text,text,timestamptz,text) from public;

-- Service-wide safety ceiling, UTC calendar days. No price or limit is chosen
-- here: the trusted deployment owner must set a positive limit and separately
-- set provider spend safeguards. A lower configuration wins for the day.
-- Never accept this cap from a client's request.
create table if not exists od_billing.daily_global_ai_usage (
 day_start date primary key,
 used integer not null check (used between 0 and 100000),
 limit_units integer not null check (limit_units between 1 and 100000)
);
alter table od_billing.daily_global_ai_usage enable row level security;
revoke all on od_billing.daily_global_ai_usage from public;

create or replace function od_billing.reserve_ai_unit_capped(p_account text,p_pro boolean,p_global_limit integer)
returns table(allowed boolean,used_units integer,limit_units integer,period_start date,global_exhausted boolean)
language plpgsql security invoker set search_path = '' as $$
declare
 v_day date := (now() at time zone 'UTC')::date;
 v_month date := date_trunc('month',now() at time zone 'UTC')::date;
 v_account_limit integer := case when p_pro is true then 30 else 3 end;
 v_global_used integer;
 v_global_limit integer;
 v_result record;
begin
 if p_account is null or p_account !~ '^[a-f0-9]{64}$' or p_pro is null or
    p_global_limit is null or p_global_limit not between 1 and 100000 then
   raise exception 'Verified account and configured daily capacity required';
 end if;
 -- On-conflict update takes and holds the one daily row lock through the
 -- transaction. A rejected monthly reservation never consumes global capacity.
 -- A misconfigured worker cannot raise the limit once the day is established.
 insert into od_billing.daily_global_ai_usage as g(day_start,used,limit_units)
 values(v_day,0,p_global_limit)
 on conflict(day_start) do update set limit_units=least(g.limit_units,excluded.limit_units)
 returning g.used,g.limit_units into v_global_used,v_global_limit;
 if v_global_used>=v_global_limit then
   return query select false,null::integer,v_account_limit,v_month,true;
   return;
 end if;
 select * into v_result from od_billing.reserve_ai_unit(p_account,p_pro);
 if v_result.allowed is true then
   update od_billing.daily_global_ai_usage g set used=g.used+1 where g.day_start=v_day;
 end if;
 return query select v_result.allowed,v_result.used_units,v_result.limit_units,v_result.period_start,false;
end;
$$;
revoke all on function od_billing.reserve_ai_unit_capped(text,boolean,integer) from public;

create or replace function od_billing.reserve_verified_play_ai_unit_capped(
 p_hash text,p_account text,p_product text,p_expiry timestamptz,p_linked_hash text,p_global_limit integer
) returns table(entitled boolean,allowed boolean,used_units integer,limit_units integer,period_start date,global_exhausted boolean)
language plpgsql security invoker set search_path = '' as $$
declare v_bound boolean;
begin
 if p_global_limit is null or p_global_limit not between 1 and 100000 then
   raise exception 'Configured daily capacity required';
 end if;
 if p_hash is null or p_hash !~ '^[a-f0-9]{64}$'
    or p_account is null or p_account !~ '^[a-f0-9]{64}$'
    or p_product is null or length(trim(p_product))=0 or length(p_product)>256
    or p_expiry is null or not isfinite(p_expiry) or p_expiry<=now()
    or (p_linked_hash is not null and (p_linked_hash !~ '^[a-f0-9]{64}$' or p_linked_hash=p_hash)) then
  return query select false,false,null::integer,null::integer,null::date,false;
  return;
 end if;
 if p_linked_hash is null then
  v_bound:=od_billing.bind_purchase(p_hash,p_account,p_product,p_expiry,true);
 else
  v_bound:=od_billing.bind_purchase_with_linked(p_hash,p_account,p_product,p_expiry,true,p_linked_hash);
 end if;
 if v_bound is distinct from true then
  return query select false,false,null::integer,null::integer,null::date,false;
  return;
 end if;
 return query select true,r.allowed,r.used_units,r.limit_units,r.period_start,r.global_exhausted
  from od_billing.reserve_ai_unit_capped(p_account,true,p_global_limit) r;
end;
$$;
revoke all on function od_billing.reserve_verified_play_ai_unit_capped(text,text,text,timestamptz,text,integer) from public;
-- Previous uncapped SQL helpers remain internal callable functions only, not
-- permissioned API routes. Only the capped functions may be wired to a client
-- operation. Restrict the actual service role before deployment.
