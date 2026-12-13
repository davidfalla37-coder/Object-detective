begin;
do $$
declare a text:=repeat('a',64); b text:=repeat('b',64); c text:=repeat('c',64);
 r record; i integer; prev date:=(date_trunc('month',now() at time zone 'UTC')-interval '1 month')::date;
begin
 for i in 1..3 loop
  select * into r from od_billing.reserve_ai_unit(a,false);
  if not r.allowed or r.used_units<>i or r.limit_units<>3 then raise exception 'Free allowance failed'; end if;
 end loop;
 select * into r from od_billing.reserve_ai_unit(a,false);
 if r.allowed or r.used_units<>3 then raise exception 'Free cap exceeded'; end if;
 for i in 4..30 loop
  select * into r from od_billing.reserve_ai_unit(a,true);
  if not r.allowed or r.used_units<>i or r.limit_units<>30 then raise exception 'Upgrade did not retain usage'; end if;
 end loop;
 select * into r from od_billing.reserve_ai_unit(a,true);
 if r.allowed or r.used_units<>30 then raise exception 'Pro cap exceeded'; end if;
 select * into r from od_billing.reserve_ai_unit(a,false);
 if r.allowed or r.used_units<>30 then raise exception 'Downgrade reset allowance'; end if;
 select * into r from od_billing.reserve_ai_unit(b,false);
 if not r.allowed or r.used_units<>1 then raise exception 'Accounts not independent'; end if;
 insert into od_billing.monthly_ai_usage values(c,prev,30);
 select * into r from od_billing.reserve_ai_unit(c,false);
 if not r.allowed or r.used_units<>1 then raise exception 'New month did not reset'; end if;
 begin
  perform od_billing.reserve_ai_unit(a,null);
  raise exception 'Null entitlement accepted';
 exception when others then
  if sqlerrm<>'Verified account and entitlement required' then raise; end if;
 end;
 begin
  perform od_billing.reserve_ai_unit('invalid',true);
  raise exception 'Invalid account accepted';
 exception when others then
  if sqlerrm<>'Verified account and entitlement required' then raise; end if;
 end;
 if exists(select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid='od_billing.reserve_ai_unit(text,boolean)'::regprocedure and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'Public function access'; end if;
end;
$$;
rollback;
