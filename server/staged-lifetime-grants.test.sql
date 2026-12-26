begin;
do $$
declare a text:=repeat('a',64); b text:=repeat('b',64);
begin
 if od_billing.has_lifetime_pro_grant(a) then raise exception 'Unassigned account granted Pro'; end if;
 insert into od_billing.lifetime_pro_grants(account_id) values(a);
 if not od_billing.has_lifetime_pro_grant(a) or od_billing.has_lifetime_pro_grant(b) then raise exception 'Account-bound grant failed'; end if;
 update od_billing.lifetime_pro_grants set revoked_at=now() where account_id=a;
 if od_billing.has_lifetime_pro_grant(a) then raise exception 'Revoked complimentary grant still active'; end if;
 if exists(select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x where p.oid='od_billing.has_lifetime_pro_grant(text)'::regprocedure and x.grantee=0 and x.privilege_type='EXECUTE') then raise exception 'Public grant lookup'; end if;
end;
$$;
rollback;
