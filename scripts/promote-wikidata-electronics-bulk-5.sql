-- Reviewed staged CC0 leads. Same-photo maker and model evidence only, no exact-match promotion.
with
active_codes as (
 select distinct regexp_replace(lower(code),'[^a-z0-9]','','g') as k
 from public.od_preview_catalogue_v1 cross join lateral jsonb_array_elements_text(record->'codes') c(code)
),
source_codes as (
 select qid,regexp_replace(lower(code),'[^a-z0-9]','','g') as k
 from public.od_preview_wikidata_review_v1 cross join lateral jsonb_array_elements_text(record->'codes') c(code)
),
unique_codes as (
 select k from source_codes group by k having count(distinct qid)=1
),
eligible as (
 select s.qid,s.maker,s.item_type,s.record,
 trim(regexp_replace(lower(s.maker),'[^a-z0-9]+',' ','g')) as brand_key,
 case s.item_type when 'digital camera model' then 'digital camera' when 'smartphone model' then 'smartphone' when 'laptop model' then 'laptop' when 'cell phone model' then 'mobile phone' when 'tablet computer model' then 'tablet' when 'miter saw model' then 'mitre saw' when 'computer keyboard model' then 'computer keyboard' when 'calculator' then 'calculator' when 'calculator model' then 'calculator' when 'game calculator' then 'calculator' end as product_type
 from public.od_preview_wikidata_review_v1 s
 where ((s.item_type='digital camera model' and lower(s.maker) in ('hasselblad','leaf','sanyo','jvc','minolta','kyocera','gopro')) or (s.item_type='laptop model' and lower(s.maker) in ('olivetti','gateway','thunderobot','alienware')) or (s.item_type in ('smartphone model','cell phone model') and lower(s.maker) in ('sewon','maxcom','nec','ninetology','ningbo bird','vk mobile','kyocera','lava','infocus','inq','fujitsu','zte','general mobile','micromax','infinix','blackview','elephone','archos','sagem','oukitel','i-mate','jxd')) or (s.item_type='tablet computer model' and lower(s.maker)='jxd') or (s.item_type='miter saw model' and lower(s.maker) in ('tradesman','global machinery company')) or (s.item_type='computer keyboard model' and lower(s.maker)='olkb') or (s.item_type in ('calculator','calculator model','game calculator') and lower(s.maker)='casio'))
 and s.qid ~ '^Q[1-9][0-9]*$'
 and s.record->>'source'='https://www.wikidata.org/wiki/'||s.qid
 and s.record->>'license'='CC0-1.0' and s.record->>'status'='pending_review'
 and (s.record->>'codeOrigin' in ('model label','model number') or (s.record->>'codeOrigin' is null and s.item_type in ('calculator','calculator model','game calculator','computer keyboard model')))
  and not (lower(s.maker)='casio' and s.item_type='smartphone model')
 and length(s.record->>'name') between 5 and 160
 and left(lower(s.record->>'name'),length(s.maker)+1)=lower(s.maker)||' '
 and not exists(select 1 from public.od_preview_catalogue_v1 a where a.id='wd-'||lower(s.qid))
),
unambiguous as (
 select e.* from eligible e join (select qid from eligible group by qid having count(*)=1) u using(qid)
),
code_rows as (
 select e.qid,e.maker,e.item_type,u.k,min(c.code) as code
 from unambiguous e cross join lateral jsonb_array_elements_text(e.record->'codes') c(code)
 join unique_codes u on u.k=regexp_replace(lower(c.code),'[^a-z0-9]','','g')
 where length(c.code) between 4 and 80
 and c.code ~ '[a-zA-Z]' and c.code ~ '[0-9]'
 and cardinality(regexp_split_to_array(trim(regexp_replace(lower(c.code),'[^a-z0-9]+',' ','g')),' '))<=8
 and length(u.k)>=4 and not exists(select 1 from active_codes a where a.k=u.k)
 group by e.qid,e.maker,e.item_type,u.k
),
ready as (
 select e.qid,e.maker,e.brand_key,e.product_type,e.record,jsonb_agg(c.code order by c.code) as codes
 from unambiguous e join code_rows c using(qid,maker,item_type)
 group by e.qid,e.maker,e.brand_key,e.product_type,e.record
 having count(*) between 1 and 20
),
brand_counts as (
 select brand_key,count(*) as n from public.od_preview_catalogue_v1 group by brand_key
),
ranked as (
 select r.*,coalesce(b.n,0) as existing,row_number() over(partition by r.brand_key order by case when r.record->>'codeOrigin'='model number' then 0 else 1 end,r.qid) as rn
 from ready r left join brand_counts b using(brand_key)
),
admitted as (
 select 'wd-'||lower(qid) as id,brand_key,jsonb_build_object(
 'id','wd-'||lower(qid),'brand',maker,'name',record->>'name','type',product_type,
 'codes',codes,'aliases','[]'::jsonb,'source',record->>'source',
 'checked','2026-12-16','imageRights','link-only','sourceLicense','CC0-1.0',
 'sourcePolicy','external-ocr-only','codeOrigin',record->>'codeOrigin'
 ) as record
 from ranked where existing+rn<=200
)
 , inserted as (
 insert into public.od_preview_catalogue_v1(id,brand_key,record)
 select id,brand_key,record from admitted on conflict(id) do nothing returning 1
 ) select count(*) as added from inserted;