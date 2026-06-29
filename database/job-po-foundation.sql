create extension if not exists pgcrypto;

create or replace function public.set_row_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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

create table if not exists public.job_pos (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  po_number text not null,
  po_type text not null default 'install',
  material_type text null,
  material_label text null,
  status text not null default 'draft',
  installer_id uuid null references public.installers(id) on delete set null,
  schedule_date date null,
  arrival_window text null,
  route_order integer null,
  include_in_packet boolean not null default true,
  packet_printed_at timestamptz null,
  dispatched_at timestamptz null,
  closed_out_at timestamptz null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_pos_status_check check (
    status in ('draft', 'ready_for_dispatch', 'packet_printed', 'dispatched', 'closed_out', 'cancelled')
  ),
  constraint job_pos_po_type_check check (
    po_type in ('install', 'padding', 'service', 'general', 'material', 'other')
  )
);

create unique index if not exists job_pos_job_po_number_idx
  on public.job_pos (job_id, po_number);

create index if not exists job_pos_job_id_idx
  on public.job_pos (job_id, route_order, created_at);

create index if not exists job_pos_dispatch_idx
  on public.job_pos (status, schedule_date, installer_id);

create table if not exists public.material_catalog (
  id uuid primary key default gen_random_uuid(),
  normalized_key text not null,
  material_type text not null,
  product_name text not null,
  style_name text null,
  color_name text null,
  manufacturer text null,
  unit text null,
  notes text null,
  usage_count integer not null default 1,
  last_used_at timestamptz null default now(),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint material_catalog_normalized_key_unique unique (normalized_key)
);

create index if not exists material_catalog_lookup_idx
  on public.material_catalog (is_active, material_type, product_name, style_name, color_name);

drop trigger if exists material_catalog_set_updated_at on public.material_catalog;
create trigger material_catalog_set_updated_at
before update on public.material_catalog
for each row
execute procedure public.set_row_updated_at();

alter table public.material_catalog enable row level security;

drop policy if exists "material_catalog_portal_read" on public.material_catalog;
drop policy if exists "material_catalog_portal_insert" on public.material_catalog;
drop policy if exists "material_catalog_portal_update" on public.material_catalog;
drop policy if exists "material_catalog_portal_delete" on public.material_catalog;
create policy "material_catalog_portal_read" on public.material_catalog for select using (public.portal_has_min_role('read_only'));
create policy "material_catalog_portal_insert" on public.material_catalog for insert with check (public.portal_has_min_role('office_staff'));
create policy "material_catalog_portal_update" on public.material_catalog for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "material_catalog_portal_delete" on public.material_catalog for delete using (public.portal_has_min_role('admin'));

alter table if exists public.job_line_items
  add column if not exists job_po_id uuid null references public.job_pos(id) on delete set null;

alter table if exists public.job_line_items
  add column if not exists material_catalog_id uuid null references public.material_catalog(id) on delete set null;

alter table if exists public.job_line_items
  add column if not exists style_name text null;

alter table if exists public.job_line_items
  add column if not exists color_name text null;

alter table if exists public.job_line_items
  add column if not exists material_location text null;

alter table if exists public.job_line_items
  add column if not exists received_date date null;

create index if not exists job_line_items_job_po_id_idx
  on public.job_line_items (job_po_id, line_order);

create index if not exists job_line_items_material_catalog_id_idx
  on public.job_line_items (material_catalog_id, job_id);

create index if not exists job_line_items_received_date_idx
  on public.job_line_items (received_date, job_id);

drop trigger if exists job_pos_set_updated_at on public.job_pos;
create trigger job_pos_set_updated_at
before update on public.job_pos
for each row
execute procedure public.set_row_updated_at();

alter table public.job_pos enable row level security;

drop policy if exists "job_pos_portal_read" on public.job_pos;
drop policy if exists "job_pos_portal_insert" on public.job_pos;
drop policy if exists "job_pos_portal_update" on public.job_pos;
drop policy if exists "job_pos_portal_delete" on public.job_pos;
create policy "job_pos_portal_read" on public.job_pos for select using (public.portal_has_min_role('read_only'));
create policy "job_pos_portal_insert" on public.job_pos for insert with check (public.portal_has_min_role('office_staff'));
create policy "job_pos_portal_update" on public.job_pos for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "job_pos_portal_delete" on public.job_pos for delete using (public.portal_has_min_role('admin'));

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
),
service_pos as (
  select distinct
    j.id as job_id,
    concat(j.job_number::text, '-S') as po_number,
    'service' as po_type,
    'Service' as material_type,
    'Service' as material_label
  from public.jobs j
  join public.job_line_items jli on jli.job_id = j.id
  where j.job_number is not null
    and public.nsf_is_explicit_service_po_line(
      jli.material_type,
      jli.material_label,
      jli.line_scope,
      jli.line_details
    )
),
padding_pos as (
  select distinct
    j.id as job_id,
    concat(j.job_number::text, '-P') as po_number,
    'padding' as po_type,
    'Padding' as material_type,
    'Padding' as material_label
  from public.jobs j
  join public.job_line_items jli on jli.job_id = j.id
  where j.job_number is not null
    and public.nsf_job_line_item_po_material(
      jli.material_type,
      jli.material_label,
      jli.line_scope,
      jli.line_details,
      j.material_type
    ) = 'Padding'
)
insert into public.job_pos (job_id, po_number, po_type, material_type, material_label)
select job_id, po_number, po_type, material_type, material_label from source_pos
union
select job_id, po_number, po_type, material_type, material_label from service_pos
union
select job_id, po_number, po_type, material_type, material_label from padding_pos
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

create or replace function public.nsf_assign_job_line_item_po()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_job record;
  target_material text;
  target_label text;
  target_po_number text;
  target_po_type text;
  target_po_id uuid;
begin
  if new.job_id is null then
    return new;
  end if;

  select
    id,
    job_number,
    material_type,
    installer_id,
    install_date
  into target_job
  from public.jobs
  where id = new.job_id;

  if target_job.id is null or target_job.job_number is null then
    return new;
  end if;

  if new.job_po_id is not null and exists (
    select 1
    from public.job_pos jp
    where jp.id = new.job_po_id
      and jp.job_id = new.job_id
  ) then
    return new;
  end if;

  target_material := public.nsf_job_line_item_po_material(
    new.material_type,
    new.material_label,
    new.line_scope,
    new.line_details,
    target_job.material_type
  );
  target_label := public.nsf_labor_po_material(target_material);
  target_po_number := concat(target_job.job_number::text, '-', public.nsf_labor_po_suffix(target_material));
  target_po_type := public.nsf_labor_po_type(target_material);

  insert into public.job_pos (
    job_id,
    po_number,
    po_type,
    material_type,
    material_label,
    installer_id,
    schedule_date,
    status,
    include_in_packet
  )
  values (
    new.job_id,
    target_po_number,
    target_po_type,
    target_material,
    target_label,
    case when target_po_type = 'service' then null else target_job.installer_id end,
    case when target_po_type = 'service' then null else target_job.install_date end,
    'draft',
    true
  )
  on conflict (job_id, po_number) do update
  set
    po_type = excluded.po_type,
    material_type = excluded.material_type,
    material_label = excluded.material_label,
    updated_at = now()
  returning id into target_po_id;

  new.job_po_id := target_po_id;
  return new;
end;
$$;

drop trigger if exists job_line_items_assign_job_po on public.job_line_items;
create trigger job_line_items_assign_job_po
before insert or update of job_id, material_type, material_label, line_scope, line_details, job_po_id
on public.job_line_items
for each row
execute function public.nsf_assign_job_line_item_po();
