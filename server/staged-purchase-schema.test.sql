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
do $$
declare
  old_hash text := repeat('c',64);
  new_hash text := repeat('d',64);
  unseen_hash text := repeat('e',64);
  newest_hash text := repeat('f',64);
begin
  if not od_billing.bind_purchase(old_hash,'old-owner','pro',now()+interval '30 days',true) then raise exception 'Old purchase bind failed'; end if;
  if not od_billing.bind_purchase_with_linked(new_hash,'new-owner','pro',now()+interval '30 days',false,old_hash) then raise exception 'Replacement bind failed'; end if;
  if not exists(select 1 from od_billing.purchases where token_hash=old_hash and account_id='old-owner' and revoked) then raise exception 'Old ownership not preserved and retired'; end if;
  if od_billing.bind_purchase(old_hash,'old-owner','pro',now()+interval '30 days',true) then raise exception 'Retired purchase replay accepted'; end if;
  if not od_billing.mark_acknowledged(new_hash,'new-owner') then raise exception 'Replacement not acknowledged'; end if;
  if od_billing.bind_purchase_with_linked(new_hash,'different','pro',now()+interval '30 days',true,unseen_hash) then raise exception 'Invalid replacement succeeded'; end if;
  if exists(select 1 from od_billing.purchases where token_hash=unseen_hash) then raise exception 'Failed replacement retired another token'; end if;
  if not od_billing.bind_purchase_with_linked(newest_hash,'new-owner','pro',now()+interval '30 days',true,unseen_hash) then raise exception 'Unseen predecessor not retired'; end if;
  if od_billing.bind_purchase(unseen_hash,'new-owner','pro',now()+interval '30 days',true) then raise exception 'Delayed predecessor replay accepted'; end if;
  if od_billing.bind_purchase_with_linked(newest_hash,'new-owner','pro',now()+interval '30 days',true,newest_hash) then raise exception 'Self-link accepted'; end if;
end;
$$;
do $$
declare h text:=repeat('1',64); other_hash text:=repeat('2',64);
begin
 if od_billing.has_bound_acknowledged_purchase(h,'owner','pro') then raise exception 'Unknown token shown as Pro'; end if;
 if not od_billing.bind_purchase(h,'owner','pro',now()+interval '1 day',false) then raise exception 'Test bind failed'; end if;
 if od_billing.has_bound_acknowledged_purchase(h,'owner','pro') then raise exception 'Pending acknowledgement shown as Pro'; end if;
 if not od_billing.mark_acknowledged(h,'owner') then raise exception 'Test acknowledge failed'; end if;
 if not od_billing.has_bound_acknowledged_purchase(h,'owner','pro') then raise exception 'Bound acknowledged token missing'; end if;
 if od_billing.has_bound_acknowledged_purchase(h,'other','pro') or od_billing.has_bound_acknowledged_purchase(h,'owner','other') then raise exception 'Wrong account/product shown as Pro'; end if;
 if not od_billing.bind_purchase_with_linked(other_hash,'owner','pro',now()+interval '1 day',true,h) then raise exception 'Test replacement failed'; end if;
 if od_billing.has_bound_acknowledged_purchase(h,'owner','pro') then raise exception 'Retired purchase shown as Pro'; end if;
 if not od_billing.has_bound_acknowledged_purchase(other_hash,'owner','pro') then raise exception 'Replacement missing'; end if;
 if not od_billing.revoke_purchase(other_hash,'owner') then raise exception 'Revocation call failed'; end if;
 if od_billing.has_bound_acknowledged_purchase(other_hash,'owner','pro') then raise exception 'Revoked purchase shown as Pro'; end if;
end;
$$;
rollback;
