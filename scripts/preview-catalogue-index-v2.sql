create function public.od_preview_catalogue_code_hashes_v2(r jsonb)
returns text[] language sql immutable security invoker set search_path = ''
as $$
 select coalesce(array_agg(distinct encode(sha256(convert_to(regexp_replace(lower(c),'[^a-z0-9]','','g'),'UTF8')),'hex')),array[]::text[])
 from jsonb_array_elements_text(r->'codes') as x(c)
$$;
revoke all on function public.od_preview_catalogue_code_hashes_v2(jsonb) from public,anon,authenticated;
grant execute on function public.od_preview_catalogue_code_hashes_v2(jsonb) to service_role;
create index od_preview_catalogue_hash_idx_v2 on public.od_preview_catalogue_v1 using gin (public.od_preview_catalogue_code_hashes_v2(record));
create function public.od_preview_catalogue_find_v2(p_brand text,p_hashes text[])
returns table(record jsonb) language sql stable security invoker set search_path = ''
as $$
 select c.record from public.od_preview_catalogue_v1 c
 where p_brand ~ '^[a-z0-9 ]{1,100}$'
 and coalesce(cardinality(p_hashes),0)<=1024
 and c.brand_key=p_brand
 and (c.record->>'sourcePolicy' is distinct from 'external-ocr-only'
      or c.record->>'type'='car model'
      or public.od_preview_catalogue_code_hashes_v2(c.record) && coalesce(p_hashes,array[]::text[]))
 order by c.id limit 251
$$;
revoke all on function public.od_preview_catalogue_find_v2(text,text[]) from public,anon,authenticated;
grant execute on function public.od_preview_catalogue_find_v2(text,text[]) to service_role;