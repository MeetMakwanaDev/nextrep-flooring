create or replace function public.nsf_is_removal_po_signal(value text)
returns boolean
language sql
immutable
as $$
  select lower(coalesce(value, '')) ~ '(^|[^a-z0-9])(rip|haul|remove|removal|demo|demolition|tearout)([^a-z0-9]|$)'
    or lower(coalesce(value, '')) ~ '(^|[^a-z0-9])tear[[:space:]]*out([^a-z0-9]|$)';
$$;

create or replace function public.nsf_has_padding_po_signal(value text)
returns boolean
language sql
immutable
as $$
  select nullif(trim(coalesce(value, '')), '') is not null
    and not public.nsf_is_removal_po_signal(value)
    and lower(coalesce(value, '')) !~ '(^|[^a-z0-9])(glue|glue-down|gluedown)([^a-z0-9]|$)'
    and lower(coalesce(value, '')) !~ '(^|[^a-z0-9])(no|not|without)[[:space:]]+(pad|padding)([^a-z0-9]|$)'
    and lower(coalesce(value, '')) !~ '(^|[^a-z0-9])(pad|padding)[[:space:]]+(not required|not needed|not applicable)([^a-z0-9]|$)'
    and lower(coalesce(value, '')) ~ '(^|[^a-z0-9])(tack|pad|padding)([^a-z0-9]|$)';
$$;

create or replace function public.nsf_has_accessory_po_signal(value text)
returns boolean
language sql
immutable
as $$
  select lower(coalesce(value, '')) ~ '(^|[^a-z0-9])(base|baseboard|shoe|shoemold|molding|trim|quarter[[:space:]]*round|transition|threshold)([^a-z0-9]|$)';
$$;

create or replace function public.nsf_labor_po_material(value text)
returns text
language sql
immutable
as $$
  select case
    when nullif(trim(coalesce(value, '')), '') is null then 'General'
    when lower(trim(value)) in ('labor', 'install labor', 'general') then 'General'
    when lower(trim(value)) = 'service'
      or lower(value) like 'service po%'
      or lower(value) like 'service for%'
      then 'Service'
    when lower(value) like '%pad%' and lower(value) not like '%ipad%' and not public.nsf_is_removal_po_signal(value) then 'Padding'
    when lower(value) like '%carpet%' then 'Carpet'
    when lower(value) like '%hardwood%' or lower(trim(value)) = 'hwd' then 'HWD'
    when lower(value) like '%laminate%' or lower(trim(value)) = 'lam' then 'LAM'
    when lower(value) like '%glue%' or lower(value) like '%gd%' then 'LVP (GD)'
    when lower(value) like '%click%' then 'LVP (Click)'
    when lower(value) like '%lvp%' then 'LVP (Click)'
    when lower(value) like '%ceramic%' or lower(value) like '%tile%' or lower(trim(value)) = 'cer' then 'CER'
    when lower(value) like '%sheet%' then 'Sheet Vinyl'
    when lower(value) like '%wall%' or lower(value) like '%rubber base%' then 'Wall Base'
    else trim(value)
  end;
$$;

create or replace function public.nsf_is_generic_imported_po_material(value text)
returns boolean
language sql
immutable
as $$
  select lower(trim(coalesce(value, ''))) in (
      'additional',
      'additonal',
      'add-on',
      'addon',
      'general',
      'labor',
      'labour',
      'material',
      'materials',
      'mixed',
      'misc',
      'other',
      'product',
      'supply',
      'trv',
      'travel'
    )
    or lower(trim(coalesce(value, ''))) ~ '^(additional|additonal|material|mixed|misc|travel|trv)([^a-z0-9]|$)';
$$;

create or replace function public.nsf_is_likely_product_or_color_po_material(value text)
returns boolean
language sql
immutable
as $$
  select nullif(trim(coalesce(value, '')), '') is not null
    and not public.nsf_is_generic_imported_po_material(value)
    and lower(public.nsf_labor_po_material(value)) not in (
      'carpet',
      'hwd',
      'lam',
      'lvp (gd)',
      'lvp (click)',
      'cer',
      'sheet vinyl',
      'wall base',
      'padding',
      'service',
      'general',
      'other',
      'mixed'
    )
    and (
      lower(value) ~ '(^|[^a-z0-9])(resort|tradition|traditions|collection|series|oak|maple|walnut|gray|grey|dovetail|honey|prefinished|waterproof|coastal)([^a-z0-9]|$)'
      or value ~ '[-/]'
    );
$$;

create or replace function public.nsf_is_explicit_service_po_line(
  line_material_type text,
  line_material_label text,
  line_scope text,
  line_details text
)
returns boolean
language sql
immutable
as $$
  select case
    when lower(trim(coalesce(line_material_label, ''))) like 'service po%'
      or lower(trim(coalesce(line_material_label, ''))) like 'service for%'
      then true
    when lower(trim(coalesce(line_scope, ''))) <> 'service'
      and lower(trim(coalesce(line_material_type, ''))) <> 'service'
      then false
    when lower(concat_ws(' ', line_material_label, line_details)) ~
      '(^|[^a-z0-9])(additional labor|travel fee|freight|delivery|material only|supply riser|supply risers)([^a-z0-9]|$)'
      then false
    when lower(concat_ws(' ', line_material_label, line_details)) ~ '(^|[^a-z0-9])custom labor([^a-z0-9]|$)'
      and lower(concat_ws(' ', line_material_label, line_details)) ~
        '(^|[^a-z0-9])(weave|patch|change[[:space:]]*out|replace|repair|scratch|scratching|touch[ -]*up|restretch|callback|call[[:space:]]*back|return trip|warranty)([^a-z0-9]|$)|bed[[:space:]]+was[[:space:]]+removed'
      then true
    else lower(concat_ws(' ', line_material_label, line_details)) ~
      '(^|[^a-z0-9])(service|repair|callback|call[[:space:]]*back|touch[ -]*up|restretch|warranty|courtesy|return trip)([^a-z0-9]|$)'
  end;
$$;

create or replace function public.nsf_job_line_item_po_material(
  line_material_type text,
  line_material_label text,
  line_scope text,
  line_details text,
  fallback_material text
)
returns text
language sql
immutable
as $$
  select case
    when public.nsf_is_explicit_service_po_line(line_material_type, line_material_label, line_scope, line_details)
      then 'Service'
    when public.nsf_is_removal_po_signal(concat_ws(' ', line_material_label, line_scope, line_details))
      and lower(public.nsf_labor_po_material(fallback_material)) not in ('', 'general', 'service', 'mixed', 'other')
      and not public.nsf_is_generic_imported_po_material(fallback_material)
      then public.nsf_labor_po_material(fallback_material)
    when public.nsf_has_accessory_po_signal(concat_ws(' ', line_material_type, line_material_label, line_scope, line_details))
      and lower(public.nsf_labor_po_material(fallback_material)) not in ('', 'general', 'service', 'mixed', 'other')
      and not public.nsf_is_generic_imported_po_material(fallback_material)
      then public.nsf_labor_po_material(fallback_material)
    when public.nsf_has_padding_po_signal(concat_ws(' ', line_material_type, line_material_label, line_scope, line_details))
      then 'Padding'
    when lower(trim(coalesce(line_material_type, ''))) not in ('', 'labor', 'install labor', 'general', 'other', 'mixed', 'base')
      and not public.nsf_is_generic_imported_po_material(line_material_type)
      and public.nsf_is_likely_product_or_color_po_material(line_material_type)
      and lower(public.nsf_labor_po_material(fallback_material)) not in ('', 'general', 'service', 'mixed', 'other')
      and not public.nsf_is_generic_imported_po_material(fallback_material)
      then public.nsf_labor_po_material(fallback_material)
    when lower(trim(coalesce(line_material_type, ''))) not in ('', 'labor', 'install labor', 'general', 'other', 'mixed', 'base')
      and not public.nsf_is_generic_imported_po_material(line_material_type)
      then public.nsf_labor_po_material(line_material_type)
    else public.nsf_labor_po_material(
      coalesce(
        case
          when lower(trim(coalesce(line_material_type, ''))) in ('labor', 'install labor', 'general', 'other', 'mixed', 'base')
            or public.nsf_is_generic_imported_po_material(line_material_type) then null
          else nullif(trim(line_material_type), '')
        end,
        case
          when public.nsf_is_generic_imported_po_material(fallback_material) then null
          else nullif(trim(fallback_material), '')
        end,
        'General'
      )
    )
  end;
$$;

with raw_source_pos as (
  select distinct
    j.id as job_id,
    j.job_number,
    public.nsf_job_line_item_po_material(
      jli.material_type,
      jli.material_label,
      jli.line_scope,
      jli.line_details,
      j.material_type
    ) as po_material
  from public.jobs j
  left join public.job_line_items jli on jli.job_id = j.id
  where j.job_number is not null
),
source_pos as (
  select distinct
    job_id,
    concat(job_number::text, '-', public.nsf_labor_po_suffix(po_material)) as po_number,
    public.nsf_labor_po_type(po_material) as po_type,
    po_material as material_type,
    public.nsf_labor_po_material(po_material) as material_label
  from raw_source_pos
)
insert into public.job_pos (job_id, po_number, po_type, material_type, material_label)
select job_id, po_number, po_type, material_type, material_label
from source_pos
on conflict (job_id, po_number) do update
set
  po_type = excluded.po_type,
  material_type = excluded.material_type,
  material_label = excluded.material_label,
  updated_at = now();

with matched as (
  select
    jli.id as line_id,
    jp.id as po_id
  from public.job_line_items jli
  join public.jobs j on j.id = jli.job_id
  join public.job_pos jp
    on jp.job_id = jli.job_id
   and jp.po_number = concat(
     j.job_number::text,
     '-',
     public.nsf_labor_po_suffix(
       public.nsf_job_line_item_po_material(
         jli.material_type,
         jli.material_label,
         jli.line_scope,
         jli.line_details,
         j.material_type
       )
     )
   )
  where j.job_number is not null
)
update public.job_line_items jli
set job_po_id = matched.po_id
from matched
where jli.id = matched.line_id
  and (jli.job_po_id is distinct from matched.po_id);
