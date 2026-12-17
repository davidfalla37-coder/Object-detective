-- Source-backed technical evidence for EXISTING preview catalogue models only.
-- Separate from full catalogue admission: no new product or photo match is created.
create table public.od_preview_catalogue_technical_v1 (
 catalogue_id text primary key references public.od_preview_catalogue_v1(id) on delete cascade,
 brand text not null check (length(brand) between 1 and 160),
 model_code text not null check (length(model_code) between 4 and 80),
 source text not null check (source ~ '^https://data[.]energystar[.]gov/d/[a-z0-9]{4}-[a-z0-9]{4}$'),
 checked date not null,
 specifications jsonb not null check (jsonb_typeof(specifications)='object' and specifications <> '{}'::jsonb)
);
alter table public.od_preview_catalogue_technical_v1 enable row level security;
revoke all on public.od_preview_catalogue_technical_v1 from public,anon,authenticated,service_role;
grant select on public.od_preview_catalogue_technical_v1 to service_role;
