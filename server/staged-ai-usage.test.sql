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
