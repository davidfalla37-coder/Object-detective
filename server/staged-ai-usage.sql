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
