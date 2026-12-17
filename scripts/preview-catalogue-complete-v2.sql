-- Applies only to the isolated preview catalogue. Existing records are preserved.
-- Incomplete acquisitions belong in review/staging, never promoted as complete.
alter table public.od_preview_catalogue_v1
add constraint od_catalogue_complete_v2 check (coalesce(
 jsonb_typeof(record)='object'
 and nullif(btrim(record->>'brand'),'') is not null
 and nullif(btrim(record->>'name'),'') is not null
 and nullif(btrim(record->>'type'),'') is not null
 and jsonb_typeof(record->'codes')='array'
 and (record->'codes') @? '$[*] ? (@.type() == "string" && @ like_regex "[0-9A-Za-z]{2,}")'
 and record->>'source' ~ '^https://[^ ]+'
 and record->>'checked' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 and record->>'dataRights' in ('CC0-1.0','commercial-permission','public-domain','verified-factual-data')
 and record->>'imageRights' = 'link-only'
 and record #>> '{referenceImage,licence}' in ('CC0-1.0','CC-BY-4.0','CC-BY-SA-4.0','public-domain','commercial-permission')
 and record #>> '{referenceImage,url}' ~ '^https://[^ ]+'
 and record #>> '{referenceImage,source}' ~ '^https://[^ ]+'
 and nullif(btrim(record #>> '{referenceImage,credit}'),'') is not null
 and record #>> '{referenceImage,licenceEvidence}' ~ '^https://[^ ]+'
 and record #>> '{referenceImage,match}' = 'exact-model'
 and record #>> '{referenceImage,checked}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 and jsonb_typeof(record->'specifications')='object' and record->'specifications' <> '{}'::jsonb
 and record->>'specificationSource' ~ '^https://[^ ]+'
 and jsonb_typeof(record->'identifyingFeatures')='array'
 and (record->'identifyingFeatures') @? '$[*] ? (@.type() == "string" && @ like_regex "[A-Za-z0-9]{3,}")'
 and jsonb_typeof(record->'aliases')='array'
 and jsonb_typeof(record->'barcodes')='array'
 and (record #>> '{price,status}' in ('unavailable','not-applicable') and nullif(btrim(record #>> '{price,reason}'),'') is not null
   or record #>> '{price,status}'='observed' and jsonb_typeof(record #> '{price,amount}')='number' and record #>> '{price,currency}' ~ '^[A-Z]{3}$' and record #>> '{price,source}' ~ '^https://[^ ]+' and record #>> '{price,checked}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
 and (record #>> '{fitment,status}'='not-applicable' or record #>> '{fitment,status}'='unconfirmed' and nullif(btrim(record #>> '{fitment,reason}'),'') is not null or record #>> '{fitment,status}'='source-backed' and record #>> '{fitment,source}' ~ '^https://[^ ]+' and jsonb_typeof(record #> '{fitment,applications}')='array' and record #> '{fitment,applications}' <> '[]'::jsonb)
,false)) not valid;