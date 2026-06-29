-- Next Step Flooring: imported PO cleanup and stricter PO assignment.
-- Run this after job-po-foundation.sql. It is safe to rerun.
--
-- Goal:
-- - Keep one real install PO per material/work scope.
-- - Stop generic Xero/import codes from creating fake POs like -S, -TRV, -MIXED, -MATERIAL, or -ADDITONAL.
-- - Keep legitimate service POs only when the line is explicitly service/repair/callback/touch-up work.

begin;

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

create or replace function public.nsf_labor_po_suffix(value text)
returns text
language sql
immutable
as $$
  select case lower(public.nsf_labor_po_material(value))
    when 'carpet' then 'CPT'
    when 'hwd' then 'HWD'
    when 'lam' then 'LAM'
    when 'lvp (gd)' then 'LVPGD'
    when 'lvp (click)' then 'LVPCL'
    when 'cer' then 'CER'
    when 'sheet vinyl' then 'SV'
    when 'wall base' then 'WB'
    when 'padding' then 'P'
    when 'service' then 'S'
    when 'general' then 'GEN'
    else coalesce(nullif(upper(regexp_replace(public.nsf_labor_po_material(value), '[^a-zA-Z0-9]+', '', 'g')), ''), 'GEN')
  end;
$$;

create or replace function public.nsf_labor_po_type(value text)
returns text
language sql
immutable
as $$
  select case lower(public.nsf_labor_po_material(value))
    when 'service' then 'service'
    when 'padding' then 'padding'
    when 'general' then 'general'
    else 'install'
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

update public.job_line_items jli
set line_scope = case
  when lower(concat_ws(' ', jli.material_type, jli.material_label, jli.line_details)) ~ '(^|[^a-z0-9])(travel|trv|travel fee)([^a-z0-9]|$)' then 'Travel'
  when lower(concat_ws(' ', jli.material_type, jli.material_label, jli.line_details)) ~ '(^|[^a-z0-9])(material only|supply)([^a-z0-9]|$)' then 'Material Only'
  when lower(concat_ws(' ', jli.material_type, jli.material_label, jli.line_details)) ~ '(^|[^a-z0-9])(labor|install)([^a-z0-9]|$)' then 'Labor'
  else 'Labor'
end
where lower(trim(coalesce(jli.line_scope, ''))) = 'service'
  and not public.nsf_is_explicit_service_po_line(
    jli.material_type,
    jli.material_label,
    jli.line_scope,
    jli.line_details
  );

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

with remap_schedule as (
  select distinct on (target_jp.id)
    target_jp.id as target_po_id,
    old_jp.schedule_date,
    old_jp.installer_id,
    old_jp.arrival_window,
    old_jp.route_order
  from public.job_line_items jli
  join public.jobs j on j.id = jli.job_id
  join public.job_pos old_jp on old_jp.id = jli.job_po_id
  join public.job_pos target_jp
    on target_jp.job_id = jli.job_id
   and target_jp.po_number = concat(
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
    and old_jp.id <> target_jp.id
    and (
      old_jp.schedule_date is not null
      or old_jp.installer_id is not null
      or old_jp.arrival_window is not null
      or old_jp.route_order is not null
    )
    and (
      public.nsf_is_generic_imported_po_material(old_jp.material_type)
      or public.nsf_is_generic_imported_po_material(old_jp.material_label)
      or public.nsf_is_generic_imported_po_material(regexp_replace(coalesce(old_jp.po_number, ''), '^.*-', ''))
      or lower(coalesce(old_jp.po_type, '')) = 'service'
      or lower(coalesce(old_jp.material_type, '')) = 'service'
      or upper(coalesce(old_jp.po_number, '')) like '%-S'
    )
  order by
    target_jp.id,
    case when old_jp.schedule_date is null then 1 else 0 end,
    old_jp.schedule_date
)
update public.job_pos target_jp
set
  schedule_date = coalesce(target_jp.schedule_date, remap_schedule.schedule_date),
  installer_id = coalesce(target_jp.installer_id, remap_schedule.installer_id),
  arrival_window = coalesce(target_jp.arrival_window, remap_schedule.arrival_window),
  route_order = coalesce(target_jp.route_order, remap_schedule.route_order),
  updated_at = now()
from remap_schedule
where target_jp.id = remap_schedule.target_po_id;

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

do $$
begin
  if to_regclass('public.job_schedule_entries') is not null then
    update public.job_schedule_entries schedule
    set is_active = false
    where schedule.is_active is distinct from false
      and (
        upper(trim(coalesce(schedule.stop_label, ''))) like '%-S'
        or upper(trim(coalesce(schedule.notes, ''))) like '%-S'
      )
      and exists (
        select 1
        from public.jobs j
        where j.id = schedule.job_id
          and not exists (
            select 1
            from public.job_line_items service_line
            where service_line.job_id = j.id
              and public.nsf_is_explicit_service_po_line(
                service_line.material_type,
                service_line.material_label,
                service_line.line_scope,
                service_line.line_details
              )
          )
      );
  end if;
end $$;

do $$
declare
  has_visits boolean := to_regclass('public.job_po_visits') is not null;
  has_schedule_po boolean := exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'job_schedule_entries'
      and column_name = 'job_po_id'
  );
  cleanup_sql text;
begin
  cleanup_sql := '
    delete from public.job_pos jp
    where (
        public.nsf_is_generic_imported_po_material(jp.material_type)
        or public.nsf_is_generic_imported_po_material(jp.material_label)
        or public.nsf_is_generic_imported_po_material(regexp_replace(coalesce(jp.po_number, ''''), ''^.*-'', ''''))
        or (
          lower(coalesce(jp.po_type, '''')) = ''service''
          and not exists (
            select 1
            from public.job_line_items service_line
            where service_line.job_id = jp.job_id
              and public.nsf_is_explicit_service_po_line(
                service_line.material_type,
                service_line.material_label,
                service_line.line_scope,
                service_line.line_details
              )
          )
        )
      )
      and not exists (
        select 1
        from public.job_line_items linked_line
        where linked_line.job_po_id = jp.id
      )';

  if has_visits then
    cleanup_sql := cleanup_sql || '
      and not exists (
        select 1
        from public.job_po_visits visit
        where visit.job_po_id = jp.id
      )';
  end if;

  if has_schedule_po then
    cleanup_sql := cleanup_sql || '
      and not exists (
        select 1
        from public.job_schedule_entries schedule
        where schedule.job_po_id = jp.id
      )';
  end if;

  execute cleanup_sql;
end $$;

commit;

notify pgrst, 'reload schema';

select
  j.job_number,
  jp.po_number,
  jp.po_type,
  jp.material_type,
  jp.material_label,
  count(jli.id) as linked_line_count
from public.job_pos jp
join public.jobs j on j.id = jp.job_id
left join public.job_line_items jli on jli.job_po_id = jp.id
where public.nsf_is_generic_imported_po_material(jp.material_type)
   or public.nsf_is_generic_imported_po_material(jp.material_label)
   or public.nsf_is_generic_imported_po_material(regexp_replace(coalesce(jp.po_number, ''), '^.*-', ''))
group by j.job_number, jp.po_number, jp.po_type, jp.material_type, jp.material_label
order by j.job_number, jp.po_number;

select
  j.job_number,
  jp.po_number,
  jp.po_type,
  jp.material_type,
  jp.material_label,
  count(jli.id) as linked_line_count
from public.job_pos jp
join public.jobs j on j.id = jp.job_id
left join public.job_line_items jli on jli.job_po_id = jp.id
where (
    lower(coalesce(jp.po_type, '')) = 'service'
    or lower(coalesce(jp.material_type, '')) = 'service'
    or lower(coalesce(jp.material_label, '')) = 'service'
    or upper(coalesce(jp.po_number, '')) like '%-S'
  )
  and not exists (
    select 1
    from public.job_line_items service_line
    where service_line.job_po_id = jp.id
      and public.nsf_is_explicit_service_po_line(
        service_line.material_type,
        service_line.material_label,
        service_line.line_scope,
        service_line.line_details
      )
  )
group by j.job_number, jp.po_number, jp.po_type, jp.material_type, jp.material_label
order by j.job_number, jp.po_number;
