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

begin;
do $$
declare a text:=repeat('a',64); b text:=repeat('b',64); old text:=repeat('1',64); replacement text:=repeat('2',64);
 future timestamptz:=now()+interval '1 month'; renewal timestamptz:=now()+interval '2 months'; r record; i integer;
begin
 -- Free usage survives first purchase.
 perform od_billing.reserve_ai_unit(a,false);
 select * into r from od_billing.reserve_verified_play_ai_unit(old,a,'fixture-pro',future,null);
 if r.entitled is distinct from true or r.allowed is distinct from true or r.used_units<>2 then raise exception 'First verified purchase failed'; end if;
 select * into r from od_billing.reserve_verified_play_ai_unit(old,b,'fixture-pro',future,null);
 if r.entitled is distinct from false or r.allowed is distinct from false then raise exception 'Token transferred'; end if;
 if exists(select 1 from od_billing.monthly_ai_usage where account_id=b) then raise exception 'Denied token consumed quota'; end if;
 -- Renewal refreshes the expiry, but not the used allowance.
 select * into r from od_billing.reserve_verified_play_ai_unit(old,a,'fixture-pro',renewal,null);
 if not r.entitled or not r.allowed or r.used_units<>3 or not exists(select 1 from od_billing.purchases where token_hash=old and expires_at=renewal and acknowledged and not revoked) then raise exception 'Renewal failed'; end if;
 select * into r from od_billing.reserve_verified_play_ai_unit(replacement,a,'fixture-pro',renewal,old);
 if not r.entitled or not r.allowed or r.used_units<>4 or not exists(select 1 from od_billing.purchases where token_hash=old and revoked) then raise exception 'Replacement failed'; end if;
 select * into r from od_billing.reserve_verified_play_ai_unit(old,a,'fixture-pro',renewal,null);
 if r.entitled is distinct from false or r.allowed is distinct from false then raise exception 'Retired token restored'; end if;
 for i in 5..30 loop
  select * into r from od_billing.reserve_verified_play_ai_unit(replacement,a,'fixture-pro',renewal,null);
  if not r.entitled or not r.allowed or r.used_units<>i then raise exception 'Paid reservation failed'; end if;
 end loop;
 select * into r from od_billing.reserve_verified_play_ai_unit(replacement,a,'fixture-pro',renewal,null);
 if not r.entitled or r.allowed is distinct from false or r.used_units<>30 then raise exception 'Paid cap exceeded'; end if;
 perform od_billing.revoke_purchase(replacement,a);
 select * into r from od_billing.reserve_verified_play_ai_unit(replacement,a,'fixture-pro',renewal,null);
 if r.entitled is distinct from false or r.allowed is distinct from false then raise exception 'Revoked token restored'; end if;
 select * into r from od_billing.reserve_verified_play_ai_unit(repeat('3',64),b,'fixture-pro',now()-interval '1 second',null);
 if r.entitled is distinct from false or r.allowed is distinct from false then raise exception 'Expired token accepted'; end if;
 select * into r from od_billing.reserve_verified_play_ai_unit(repeat('4',64),b,'fixture-pro',future,repeat('4',64));
 if r.entitled is distinct from false or r.allowed is distinct from false then raise exception 'Self-link accepted'; end if;
 if exists(select 1 from od_billing.monthly_ai_usage where account_id=b) then raise exception 'Invalid purchase consumed quota'; end if;
 if exists(select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid='od_billing.reserve_verified_play_ai_unit(text,text,text,timestamptz,text)'::regprocedure and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'Public paid function access'; end if;
end;
$$;
rollback;

begin;
do $$
declare a text:=repeat('a',64); b text:=repeat('b',64); c text:=repeat('c',64); d text:=repeat('d',64);
 token text:=repeat('1',64); day date:=(now() at time zone 'UTC')::date; r record; i integer;
begin
 -- Previous day usage cannot stop the new day.
 insert into od_billing.daily_global_ai_usage values(day-1,5,5);
 for i in 1..3 loop
  select * into r from od_billing.reserve_ai_unit_capped(a,false,5);
  if r.allowed is distinct from true or r.global_exhausted is distinct from false or r.used_units<>i then raise exception 'Free global reservation failed'; end if;
 end loop;
 select * into r from od_billing.reserve_ai_unit_capped(a,false,5);
 if r.allowed is distinct from false or r.global_exhausted is distinct from false or r.used_units<>3 then raise exception 'Monthly denial wrong'; end if;
 if (select used from od_billing.daily_global_ai_usage where day_start=day)<>3 then raise exception 'Monthly denial consumed global capacity'; end if;
 select * into r from od_billing.reserve_verified_play_ai_unit_capped(token,b,'fixture-pro',now()+interval '1 month',null,5);
 if r.entitled is distinct from true or r.allowed is distinct from true or r.used_units<>1 or r.global_exhausted is distinct from false then raise exception 'Paid global reservation failed'; end if;
 select * into r from od_billing.reserve_verified_play_ai_unit_capped(token,c,'fixture-pro',now()+interval '1 month',null,5);
 if r.entitled is distinct from false or r.allowed is distinct from false then raise exception 'Cross-account purchase granted'; end if;
 select * into r from od_billing.reserve_ai_unit_capped(c,false,5);
 if r.allowed is distinct from true or r.global_exhausted is distinct from false then raise exception 'Final global unit not granted'; end if;
 select * into r from od_billing.reserve_ai_unit_capped(d,true,5);
 if r.allowed is distinct from false or r.global_exhausted is distinct from true or r.used_units is not null then raise exception 'Global ceiling exceeded'; end if;
 if exists(select 1 from od_billing.monthly_ai_usage where account_id=d) then raise exception 'Global denial consumed account capacity'; end if;
 select * into r from od_billing.reserve_verified_play_ai_unit_capped(token,b,'fixture-pro',now()+interval '1 month',null,50);
 if r.entitled is distinct from true or r.allowed is distinct from false or r.global_exhausted is distinct from true then raise exception 'Configuration mismatch raised global ceiling'; end if;
 select * into r from od_billing.reserve_ai_unit_capped(d,false,4);
 if r.allowed is distinct from false or r.global_exhausted is distinct from true then raise exception 'Tightened cap reset usage'; end if;
 if not exists(select 1 from od_billing.daily_global_ai_usage where day_start=day and used=5 and limit_units=4) then raise exception 'Lower cap failed to persist'; end if;
 if (select sum(used) from od_billing.monthly_ai_usage)<>5 then raise exception 'Account usage not equal to reserved global units'; end if;
 begin
  perform od_billing.reserve_ai_unit_capped(d,false,0);
  raise exception 'Invalid global capacity accepted';
 exception when others then
  if sqlerrm<>'Verified account and configured daily capacity required' then raise; end if;
 end;
 if exists(select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid in ('od_billing.reserve_ai_unit_capped(text,boolean,integer)'::regprocedure,'od_billing.reserve_verified_play_ai_unit_capped(text,text,text,timestamptz,text,integer)'::regprocedure) and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'Public global capacity function access'; end if;
end;
$$;
rollback;
