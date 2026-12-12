begin;
do $$
declare
  token text := repeat('a',64);
  other_token text := repeat('b',64);
begin
  if not od_billing.bind_purchase(token,'owner','pro',now()+interval '30 days',false) then raise exception 'Initial bind failed'; end if;
  if od_billing.bind_purchase(token,'other','pro',now()+interval '30 days',true) then raise exception 'Token ownership transfer allowed'; end if;
  if od_billing.bind_purchase(token,'owner','different',now()+interval '30 days',true) then raise exception 'Product transfer allowed'; end if;
  if od_billing.mark_acknowledged(token,'other') then raise exception 'Wrong owner acknowledged'; end if;
  if not od_billing.mark_acknowledged(token,'owner') then raise exception 'Owner acknowledgement failed'; end if;
  if not exists(select 1 from od_billing.purchases where token_hash=token and acknowledged) then raise exception 'Acknowledgement not recorded'; end if;
  if od_billing.bind_purchase(other_token,'owner','pro',now()-interval '1 day',true) then raise exception 'Expired purchase accepted'; end if;
  if not od_billing.revoke_purchase(token,'owner') then raise exception 'Revocation failed'; end if;
  if od_billing.mark_acknowledged(token,'owner') then raise exception 'Revoked purchase acknowledged'; end if;
  if od_billing.bind_purchase(token,'owner','pro',now()+interval '30 days',true) then raise exception 'Revoked purchase restored'; end if;
end;
$$;
rollback;
