-- Next Step Flooring: imported/job interpretation cleanup.
-- Safe to rerun. Run after database/job-po-foundation.sql.
--
-- This does two things:
-- 1. Updates PO assignment functions so product/color names do not become PO suffixes
--    when a real material fallback exists, and custom repair-like labor can be a real
--    service PO.
-- 2. Repairs the known Dale Cirillo 413261 job from product-as-PO into one LVP glue-down
--    PO with explicit install, rip, prep, access, trim, and material rows.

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
      'dep',
      'deposit',
      'floor prep',
      'floorprep',
      'freight',
      'frt',
      'lday',
      'lost day',
      'mat',
      'prep',
      'supply',
      'trv',
      'travel'
    )
    or lower(trim(coalesce(value, ''))) ~ '^(additional|additonal|deposit|dep|floor[[:space:]]*prep|floorprep|freight|frt|lost[[:space:]]*day|lday|mat|material|mixed|misc|prep|travel|trv)([^a-z0-9]|$)';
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
    when lower(concat_ws(' ', line_material_label, line_details)) ~
      '(^|[^a-z0-9])(additional labor|travel fee|freight|delivery|material only|supply riser|supply risers)([^a-z0-9]|$)'
      then false
    when lower(concat_ws(' ', line_material_label, line_details)) ~ '(^|[^a-z0-9])custom labor([^a-z0-9]|$)'
      and lower(concat_ws(' ', line_material_label, line_details)) ~
        '(^|[^a-z0-9])(weave|patch|change[[:space:]]*out|replace|repair|scratch|scratching|touch[ -]*up|restretch|callback|call[[:space:]]*back|return trip|warranty)([^a-z0-9]|$)|bed[[:space:]]+was[[:space:]]+removed'
      then true
    when lower(concat_ws(' ', line_material_label, line_details)) ~
      '(^|[^a-z0-9])(repair|callback|call[[:space:]]*back|touch[ -]*up|restretch|warranty|courtesy|return trip|change[[:space:]]*out|scratch|scratching)([^a-z0-9]|$)'
      then true
    when lower(trim(coalesce(line_material_type, ''))) = 'service'
      then true
    when lower(trim(coalesce(line_scope, ''))) <> 'service'
      then false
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
    when lower(public.nsf_labor_po_material(line_material_type)) = 'wall base'
      then 'Wall Base'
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

do $$
declare
  target_job_id uuid;
  target_po_id uuid;
begin
  select id
  into target_job_id
  from public.jobs
  where job_number = 413261
  limit 1;

  if target_job_id is not null then
    insert into public.job_pos (
      job_id,
      po_number,
      po_type,
      material_type,
      material_label,
      status,
      include_in_packet
    )
    values (
      target_job_id,
      '413261-LVPGD',
      'install',
      'LVP (GD)',
      'LVP (GD)',
      'draft',
      true
    )
    on conflict (job_id, po_number) do update
    set po_type = excluded.po_type,
        material_type = excluded.material_type,
        material_label = excluded.material_label,
        include_in_packet = true,
        updated_at = now()
    returning id into target_po_id;

    delete from public.job_line_items
    where job_id = target_job_id;

    insert into public.job_line_items (
      job_id,
      job_po_id,
      line_order,
      material_type,
      material_label,
      color_name,
      quantity,
      unit,
      line_scope,
      line_details,
      include_in_packet,
      is_primary
    )
    values
      (
        target_job_id,
        target_po_id,
        1,
        'LVP (GD)',
        'Coastal Resort',
        'Dovetail Gray',
        270,
        'SF',
        'Material',
        'Glue-down LVP material for Dale Cirillo.',
        true,
        true
      ),
      (
        target_job_id,
        target_po_id,
        2,
        'LVP (GD)',
        'LVP Glue-Down Install',
        null,
        270,
        'SF',
        'Install',
        'Install 270 SF glue-down LVP.',
        true,
        false
      ),
      (
        target_job_id,
        target_po_id,
        3,
        'LVP (GD)',
        'Rip & Haul Peel-and-Stick',
        null,
        250,
        'SF',
        'Rip & Haul',
        'Rip up existing peel-and-stick before LVP install. Estimated at roughly 90% of 270 SF.',
        true,
        false
      ),
      (
        target_job_id,
        target_po_id,
        4,
        'LVP (GD)',
        '1/4 Inch Plywood Install',
        null,
        250,
        'SF',
        'Prep',
        'Install 1/4 inch plywood underlayment. Estimated at roughly 90% of 270 SF.',
        true,
        false
      ),
      (
        target_job_id,
        target_po_id,
        5,
        'LVP (GD)',
        'Appliance R/R',
        null,
        2,
        'EA',
        'Access',
        'Move and reset gas stove and fridge.',
        true,
        false
      ),
      (
        target_job_id,
        target_po_id,
        6,
        'LVP (GD)',
        'Shoe Molding Install',
        null,
        null,
        'LF',
        'Trim',
        'Install shoe molding.',
        true,
        false
      );

    update public.jobs
    set material_type = 'LVP (GD)',
        material_details = 'Coastal Resort - Dovetail Gray / 270 SF',
        quantity = 270,
        unit = 'SF'
    where id = target_job_id;

    delete from public.job_pos jp
    where jp.job_id = target_job_id
      and jp.po_number = '413261-COASTA'
      and not exists (
        select 1
        from public.job_line_items jli
        where jli.job_po_id = jp.id
      );
  end if;
end $$;

notify pgrst, 'reload schema';

commit;

select
  j.job_number,
  j.material_type,
  j.material_details,
  jp.po_number,
  jp.po_type,
  jli.line_order,
  jli.line_scope,
  jli.material_label,
  jli.color_name,
  jli.quantity,
  jli.unit
from public.jobs j
left join public.job_pos jp on jp.job_id = j.id
left join public.job_line_items jli on jli.job_po_id = jp.id
where j.job_number = 413261
order by jp.po_number, jli.line_order;
