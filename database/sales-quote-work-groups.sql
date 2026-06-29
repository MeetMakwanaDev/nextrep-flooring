-- Durable quote work groups
-- Run after database/sales-workspace.sql.
-- This lets material quote lines attach to the exact quote work-order group before quote-to-job conversion.

begin;

alter table public.sales_quote_lines
  add column if not exists quote_work_group_id uuid null;

create index if not exists sales_quote_lines_work_group_idx
  on public.sales_quote_lines (lead_id, quote_work_group_id)
  where quote_work_group_id is not null;

create or replace function public.nsf_quote_work_group_key(
  material_type text,
  product_name text,
  scope text,
  notes text,
  fallback_material text
)
returns text
language plpgsql
immutable
as $$
declare
  haystack text := lower(concat_ws(' ', material_type, product_name, scope, notes, fallback_material));
  fallback text := lower(coalesce(nullif(trim(material_type), ''), nullif(trim(scope), ''), nullif(trim(product_name), ''), nullif(trim(fallback_material), ''), 'general'));
begin
  if haystack ~ '\m(carpet|cpt)\M' then
    return 'carpet';
  elsif haystack ~ '\m(hwd|hardwood|wood)\M' then
    return 'hardwood';
  elsif haystack ~ '\m(lam|laminate)\M' then
    return 'laminate';
  elsif haystack ~ '\m(lvp|vinyl)\M' and haystack ~ '\m(glue|gd|glue-down|gluedown)\M' then
    return 'lvp-glue-down';
  elsif haystack ~ '\m(lvp|vinyl)\M' and haystack ~ '\m(click|floating)\M' then
    return 'lvp-click';
  elsif haystack ~ '\m(cer|ceramic|tile)\M' then
    return 'ceramic';
  elsif haystack ~ '\m(sheet vinyl|sheet-vinyl)\M' then
    return 'sheet-vinyl';
  elsif haystack ~ '\m(wall base|rubber base|base)\M' then
    return 'wall-base';
  elsif haystack ~ '\m(service|callback|warranty|repair)\M' then
    return 'service';
  end if;

  return regexp_replace(fallback, '[^a-z0-9]+', '-', 'g');
end;
$$;

with line_groups as (
  select distinct
    line.lead_id,
    public.nsf_quote_work_group_key(
      line.material_type,
      line.product_name,
      line.scope,
      line.notes,
      lead.desired_material_type
    ) as group_key
  from public.sales_quote_lines line
  left join public.sales_leads lead on lead.id = line.lead_id
  where line.quote_work_group_id is null
),
backfill as (
  select
    lead_id,
    group_key,
    gen_random_uuid() as quote_work_group_id
  from line_groups
  where nullif(group_key, '') is not null
)
update public.sales_quote_lines line
set quote_work_group_id = backfill.quote_work_group_id
from public.sales_leads lead, backfill
where line.lead_id = lead.id
  and backfill.lead_id = lead.id
  and line.quote_work_group_id is null
  and backfill.group_key = public.nsf_quote_work_group_key(
    line.material_type,
    line.product_name,
    line.scope,
    line.notes,
    lead.desired_material_type
  );

drop function if exists public.nsf_quote_work_group_key(text, text, text, text, text);

commit;

select
  count(*) filter (where quote_work_group_id is not null) as quote_lines_with_work_group,
  count(*) filter (where quote_work_group_id is null) as quote_lines_without_work_group
from public.sales_quote_lines;
