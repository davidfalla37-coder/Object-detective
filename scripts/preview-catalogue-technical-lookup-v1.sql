-- Preserve lookup bounds, identity guards and original records.
-- Only attach technical evidence while the original brand, code and source agree.
create or replace function public.od_preview_catalogue_find_v2(p_brand text,p_hashes text[])
returns table(record jsonb) language sql stable security invoker set search_path = ''
as $$
 select case when t.catalogue_id is not null and not (c.record ? 'specifications') then
   c.record || jsonb_build_object('specifications',t.specifications,'specificationSource',t.source,'specificationChecked',t.checked)
 else c.record end
 from public.od_preview_catalogue_v1 c
 left join public.od_preview_catalogue_technical_v1 t on t.catalogue_id=c.id
 and t.source=c.record->>'source'
 and regexp_replace(lower(t.brand),'[^a-z0-9]','','g')=regexp_replace(lower(c.record->>'brand'),'[^a-z0-9]','','g')
 and exists(select 1 from jsonb_array_elements_text(c.record->'codes') as z(code)
 where regexp_replace(lower(z.code),'[^a-z0-9]','','g')=regexp_replace(lower(t.model_code),'[^a-z0-9]','','g'))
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
