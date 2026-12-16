-- Reviewed CC0 vehicle model badge leads only; never a trim, VIN or fitment claim.
with chosen as (
 select s.* from public.od_preview_wikidata_review_v1 s where qid in ('Q289637','Q289643','Q177855','Q358171','Q358202','Q358211','Q358215','Q186187','Q387566','Q59043','Q223405','Q445171','Q263618','Q328386','Q264646','Q255946','Q127370','Q344813','Q448991','Q482572','Q449174','Q169964','Q285278','Q39360','Q429018','Q139491','Q210893','Q135926') and item_type='car model' and record->>'catalogueDomain'='cars'
 and record->>'source'='https://www.wikidata.org/wiki/'||qid and record->>'license'='CC0-1.0' and record->>'status'='pending_review' and record->>'codeOrigin'='vehicle model label'
 and jsonb_array_length(record->'codes')=1 and length(trim(regexp_replace(lower(record->'codes'->>0),'[^a-z0-9]+',' ','g')))>=4
 and lower(record->>'name')=lower(maker||' '||(record->'codes'->>0))
), candidates as (
 select 'wd-'||lower(qid) as id,trim(regexp_replace(lower(maker),'[^a-z0-9]+',' ','g')) as brand_key,
 jsonb_build_object('id','wd-'||lower(qid),'brand',maker,'name',record->>'name','type','car model','codes',record->'codes','aliases','[]'::jsonb,'source',record->>'source','checked','2026-12-16','imageRights','link-only','sourceLicense','CC0-1.0','sourcePolicy','external-ocr-only','codeOrigin','vehicle model label') as record from chosen
 where qid in (select qid from chosen group by qid having count(*)=1)
), admitted as (
 select c.* from candidates c where not exists(select 1 from public.od_preview_catalogue_v1 a where a.id=c.id or (a.brand_key=c.brand_key and exists(select 1 from jsonb_array_elements_text(a.record->'codes') ac(code) where regexp_replace(lower(ac.code),'[^a-z0-9]','','g')=regexp_replace(lower(c.record->'codes'->>0),'[^a-z0-9]','','g'))))
), inserted as (insert into public.od_preview_catalogue_v1(id,brand_key,record) select id,brand_key,record from admitted on conflict(id) do nothing returning record) select count(*) as added,array_agg(record->>'name') as names from inserted;