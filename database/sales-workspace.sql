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

do $$
begin
  if to_regclass('public.app_user_roles') is not null then
    alter table public.app_user_roles drop constraint if exists app_user_roles_role_check;
    alter table public.app_user_roles
      add constraint app_user_roles_role_check
      check (role in ('owner', 'admin', 'office_staff', 'outside_sales', 'sales_rep', 'read_only'));
  end if;
end $$;

create or replace function public.portal_role_rank(role_name text)
returns integer
language sql
immutable
as $$
  select case coalesce(role_name, '')
    when 'owner' then 40
    when 'admin' then 30
    when 'office_staff' then 20
    when 'read_only' then 10
    when 'outside_sales' then 5
    when 'sales_rep' then 5
    else 0
  end;
$$;

create or replace function public.portal_has_sales_access()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.portal_primary_role() in ('owner', 'admin', 'office_staff', 'outside_sales', 'sales_rep');
$$;

create or replace function public.portal_can_manage_sales()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.portal_primary_role() in ('owner', 'admin', 'office_staff');
$$;

create or replace function public.portal_current_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.sales_record_owned(owner_id uuid, owner_email text)
returns boolean
language sql
stable
as $$
  select auth.uid() = owner_id
    or (
      public.portal_current_email() <> ''
      and lower(coalesce(owner_email, '')) = public.portal_current_email()
    );
$$;

create table if not exists public.sales_leads (
  id uuid primary key default gen_random_uuid(),
  created_by uuid null references auth.users(id) on delete set null default auth.uid(),
  customer_id uuid null references public.customers(id) on delete set null,
  job_id uuid null references public.jobs(id) on delete set null,
  salesperson_user_id uuid null references auth.users(id) on delete set null,
  salesperson_name text null,
  salesperson_email text null,
  lead_name text not null,
  phone text null,
  email text null,
  address_line1 text null,
  city text null,
  state text null,
  desired_material_type text null,
  status text not null default 'New Lead'
    check (status in (
      'New Lead',
      'Appointment Set',
      'Measured',
      'Quote Ready',
      'Quote Given',
      'Sold Pending Review',
      'Approved',
      'Lost'
    )),
  quoted_amount numeric(12, 2) null,
  commission_amount numeric(12, 2) null,
  sold_amount numeric(12, 2) null,
  quote_ready_at timestamptz null,
  sold_at timestamptz null,
  office_approved_at timestamptz null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sales_leads_amounts_check check (
    (quoted_amount is null or quoted_amount >= 0)
    and (commission_amount is null or commission_amount >= 0)
    and (sold_amount is null or sold_amount >= 0)
  )
);

alter table public.sales_leads
  add column if not exists salesperson_user_id uuid null references auth.users(id) on delete set null;

alter table public.sales_leads
  add column if not exists job_id uuid null references public.jobs(id) on delete set null;

alter table public.sales_leads
  add column if not exists legacy_estimate_id uuid null;

alter table public.sales_leads
  add column if not exists quote_number bigint null;

alter table public.sales_leads
  add column if not exists converted_invoice_number text null;

alter table public.sales_leads
  add column if not exists quote_tax_mode text not null default 'none',
  add column if not exists quote_tax_label text null,
  add column if not exists quote_tax_rate numeric(7, 4) null,
  add column if not exists quote_tax_amount numeric(12, 2) null;

alter table public.sales_leads
  drop constraint if exists sales_leads_quote_tax_mode_check;

alter table public.sales_leads
  add constraint sales_leads_quote_tax_mode_check
  check (quote_tax_mode in ('none', 'add', 'included'));

alter table public.sales_leads
  drop constraint if exists sales_leads_quote_tax_amounts_check;

alter table public.sales_leads
  add constraint sales_leads_quote_tax_amounts_check
  check (
    (quote_tax_rate is null or quote_tax_rate >= 0)
    and (quote_tax_amount is null or quote_tax_amount >= 0)
  );

create index if not exists sales_leads_status_idx
  on public.sales_leads (status, updated_at desc);

create index if not exists sales_leads_job_idx
  on public.sales_leads (job_id, updated_at desc);

create index if not exists sales_leads_owner_idx
  on public.sales_leads (created_by, updated_at desc);

create index if not exists sales_leads_salesperson_user_idx
  on public.sales_leads (salesperson_user_id, updated_at desc);

create index if not exists sales_leads_salesperson_email_idx
  on public.sales_leads (lower(coalesce(salesperson_email, '')), updated_at desc);

create unique index if not exists sales_leads_legacy_estimate_uidx
  on public.sales_leads (legacy_estimate_id)
  where legacy_estimate_id is not null;

create unique index if not exists sales_leads_quote_number_uidx
  on public.sales_leads (quote_number)
  where quote_number is not null;

create unique index if not exists sales_leads_converted_invoice_number_uidx
  on public.sales_leads (converted_invoice_number)
  where converted_invoice_number is not null;

create sequence if not exists public.sales_quote_number_seq
  as bigint
  increment by 1
  minvalue 1
  start with 340
  owned by none;

select setval(
  'public.sales_quote_number_seq',
  greatest(coalesce((select max(quote_number) from public.sales_leads), 339), 339),
  true
);

create or replace function public.claim_sales_lead_quote_identity(target_lead_id uuid)
returns table (
  quote_number bigint,
  converted_invoice_number text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_quote_number bigint;
  existing_invoice_number text;
  next_quote_number bigint;
  next_invoice_number text;
begin
  if not public.portal_has_sales_access() then
    raise exception 'Sales access required' using errcode = '42501';
  end if;

  select
    lead.quote_number,
    nullif(trim(coalesce(lead.converted_invoice_number, '')), '')
  into
    existing_quote_number,
    existing_invoice_number
  from public.sales_leads lead
  where lead.id = target_lead_id
    and (
      public.portal_can_manage_sales()
      or public.sales_record_owned(coalesce(lead.salesperson_user_id, lead.created_by), lead.salesperson_email)
    )
  for update;

  if not found then
    raise exception 'Sales lead not found or not accessible' using errcode = 'P0002';
  end if;

  if existing_quote_number is null then
    loop
      next_quote_number := nextval('public.sales_quote_number_seq');
      exit when not exists (
        select 1
        from public.sales_leads lead
        where lead.quote_number = next_quote_number
      );
    end loop;
    existing_quote_number := next_quote_number;
  end if;

  next_invoice_number := coalesce(
    existing_invoice_number,
    'INV-' || lpad(existing_quote_number::text, 4, '0')
  );

  update public.sales_leads lead
  set
    quote_number = existing_quote_number,
    converted_invoice_number = next_invoice_number
  where lead.id = target_lead_id
  returning lead.quote_number, lead.converted_invoice_number
  into quote_number, converted_invoice_number;

  return next;
end;
$$;

revoke all on function public.claim_sales_lead_quote_identity(uuid) from public;
grant execute on function public.claim_sales_lead_quote_identity(uuid) to authenticated;

create table if not exists public.sales_lead_activity (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.sales_leads(id) on delete cascade,
  created_by uuid null references auth.users(id) on delete set null default auth.uid(),
  created_by_email text null,
  activity_type text not null
    check (activity_type in (
      'Call',
      'Measure',
      'Product Selected',
      'Quote Sent',
      'Follow Up',
      'Internal Note',
      'Customer Created',
      'Job Created',
      'Status Change'
    )),
  activity_date timestamptz not null default now(),
  summary text null,
  notes text null,
  created_at timestamptz not null default now()
);

create index if not exists sales_lead_activity_lead_idx
  on public.sales_lead_activity (lead_id, activity_date desc, created_at desc);

create table if not exists public.sales_appointments (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.sales_leads(id) on delete cascade,
  created_by uuid null references auth.users(id) on delete set null default auth.uid(),
  salesperson_user_id uuid null references auth.users(id) on delete set null,
  salesperson_name text null,
  salesperson_email text null,
  appointment_type text not null
    check (appointment_type in ('Measure', 'Inspection', 'Product Selection', 'Quote Follow-up')),
  starts_at timestamptz not null,
  status text not null default 'Scheduled'
    check (status in ('Scheduled', 'Complete', 'Canceled')),
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sales_appointments
  add column if not exists salesperson_user_id uuid null references auth.users(id) on delete set null;

create index if not exists sales_appointments_date_idx
  on public.sales_appointments (starts_at, appointment_type);

create index if not exists sales_appointments_lead_idx
  on public.sales_appointments (lead_id, starts_at);

create index if not exists sales_appointments_salesperson_user_idx
  on public.sales_appointments (salesperson_user_id, starts_at);

create table if not exists public.sales_lead_documents (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.sales_leads(id) on delete cascade,
  appointment_id uuid null references public.sales_appointments(id) on delete set null,
  created_by uuid null references auth.users(id) on delete set null default auth.uid(),
  file_name text not null,
  file_path text not null,
  document_type text not null default 'Floor Plan',
  include_on_work_order boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.sales_lead_documents
  add column if not exists legacy_lead_document_id uuid null;

create index if not exists sales_lead_documents_lead_idx
  on public.sales_lead_documents (lead_id, created_at desc);

create index if not exists sales_lead_documents_appointment_idx
  on public.sales_lead_documents (appointment_id, created_at desc);

create unique index if not exists sales_lead_documents_legacy_uidx
  on public.sales_lead_documents (legacy_lead_document_id)
  where legacy_lead_document_id is not null;

create table if not exists public.sales_quote_lines (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.sales_leads(id) on delete cascade,
  created_by uuid null references auth.users(id) on delete set null default auth.uid(),
  quote_work_group_id uuid null,
  material_type text null,
  product_name text null,
  scope text null,
  quantity numeric(12, 2) null,
  unit text null check (unit is null or unit in ('SF', 'SY', 'LF', 'EA', 'LS')),
  minimum_sell numeric(12, 2) null,
  sell_price numeric(12, 2) null,
  commission_amount numeric(12, 2) null,
  needs_review boolean not null default false,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sales_quote_lines_amounts_check check (
    (quantity is null or quantity >= 0)
    and (minimum_sell is null or minimum_sell >= 0)
    and (sell_price is null or sell_price >= 0)
    and (commission_amount is null or commission_amount >= 0)
  )
);

create index if not exists sales_quote_lines_lead_idx
  on public.sales_quote_lines (lead_id, created_at);

create index if not exists sales_quote_lines_work_group_idx
  on public.sales_quote_lines (lead_id, quote_work_group_id)
  where quote_work_group_id is not null;

create table if not exists public.sales_price_rules (
  id uuid primary key default gen_random_uuid(),
  material_type text not null,
  product_name text null,
  unit text null check (unit is null or unit in ('SF', 'SY', 'LF', 'EA', 'LS')),
  minimum_rate numeric(12, 4) null,
  suggested_rate numeric(12, 4) null,
  commission_rate numeric(7, 4) null,
  is_active boolean not null default true,
  effective_start date null,
  effective_end date null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sales_price_rules_amounts_check check (
    (minimum_rate is null or minimum_rate >= 0)
    and (suggested_rate is null or suggested_rate >= 0)
    and (commission_rate is null or commission_rate >= 0)
  ),
  constraint sales_price_rules_date_order check (
    effective_end is null
    or effective_start is null
    or effective_end >= effective_start
  )
);

create index if not exists sales_price_rules_active_idx
  on public.sales_price_rules (is_active, material_type, product_name);

create table if not exists public.sales_commission_rates (
  id uuid primary key default gen_random_uuid(),
  salesperson_user_id uuid null references auth.users(id) on delete cascade,
  salesperson_email text null,
  commission_rate numeric(7, 4) not null,
  is_active boolean not null default true,
  effective_start date null default current_date,
  effective_end date null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sales_commission_rates_amount_check check (commission_rate >= 0),
  constraint sales_commission_rates_date_order check (
    effective_end is null
    or effective_start is null
    or effective_end >= effective_start
  )
);

create index if not exists sales_commission_rates_active_user_idx
  on public.sales_commission_rates (is_active, salesperson_user_id, salesperson_email);

drop trigger if exists sales_leads_set_updated_at on public.sales_leads;
create trigger sales_leads_set_updated_at
before update on public.sales_leads
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists sales_appointments_set_updated_at on public.sales_appointments;
create trigger sales_appointments_set_updated_at
before update on public.sales_appointments
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists sales_quote_lines_set_updated_at on public.sales_quote_lines;
create trigger sales_quote_lines_set_updated_at
before update on public.sales_quote_lines
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists sales_price_rules_set_updated_at on public.sales_price_rules;
create trigger sales_price_rules_set_updated_at
before update on public.sales_price_rules
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists sales_commission_rates_set_updated_at on public.sales_commission_rates;
create trigger sales_commission_rates_set_updated_at
before update on public.sales_commission_rates
for each row
execute procedure public.set_row_updated_at();

do $$
begin
  if to_regclass('public.estimates') is not null then
    insert into public.sales_leads (
      customer_id,
      job_id,
      salesperson_name,
      salesperson_email,
      lead_name,
      phone,
      email,
      city,
      state,
      desired_material_type,
      status,
      quoted_amount,
      commission_amount,
      sold_amount,
      sold_at,
      office_approved_at,
      notes,
      legacy_estimate_id,
      created_at,
      updated_at
    )
    select
      estimate.customer_id,
      coalesce(estimate.converted_job_id, estimate.source_job_id),
      nullif(trim(coalesce(estimate.outside_rep_name, '')), ''),
      nullif(trim(coalesce(estimate.outside_rep_email, '')), ''),
      estimate.lead_name,
      nullif(trim(coalesce(estimate.phone, '')), ''),
      nullif(trim(coalesce(estimate.email, '')), ''),
      nullif(trim(coalesce(estimate.city, '')), ''),
      nullif(trim(coalesce(estimate.state, '')), ''),
      nullif(trim(coalesce(estimate.material_type, '')), ''),
      case
        when estimate.status = 'Won' and estimate.converted_job_id is not null then 'Approved'
        when estimate.status = 'Won' then 'Sold Pending Review'
        when estimate.status = 'Lost' then 'Lost'
        when estimate.status = 'Quoted' then 'Quote Given'
        when estimate.status = 'Follow Up' then 'Quote Given'
        when estimate.status = 'Measured' then 'Measured'
        else 'New Lead'
      end,
      case when estimate.quoted_amount >= 0 then estimate.quoted_amount else null end,
      case when estimate.commission_amount >= 0 then estimate.commission_amount else null end,
      case
        when estimate.status = 'Won' and estimate.quoted_amount >= 0 then estimate.quoted_amount
        else null
      end,
      case when estimate.status = 'Won' then coalesce(estimate.converted_at, estimate.created_at) else null end,
      case
        when estimate.status = 'Won' and estimate.converted_job_id is not null then coalesce(estimate.converted_at, estimate.created_at)
        else null
      end,
      concat_ws(
        E'\n',
        nullif(trim(coalesce(estimate.notes, '')), ''),
        case
          when estimate.lead_source is not null then 'Legacy source: ' || estimate.lead_source
          else null
        end,
        case
          when estimate.source_job_id is not null then 'Legacy source job: ' || estimate.source_job_id::text
          else null
        end
      ),
      estimate.id,
      estimate.created_at,
      coalesce(estimate.converted_at, estimate.created_at, now())
    from public.estimates estimate
    where not exists (
      select 1
      from public.sales_leads existing
      where existing.legacy_estimate_id = estimate.id
    );
  end if;

  if to_regclass('public.lead_documents') is not null then
    insert into public.sales_lead_documents (
      lead_id,
      file_name,
      file_path,
      document_type,
      include_on_work_order,
      legacy_lead_document_id,
      created_at
    )
    select
      lead.id,
      document.file_name,
      document.file_path,
      coalesce(document.document_type, 'Floor Plan'),
      document.include_on_job_packet,
      document.id,
      document.created_at
    from public.lead_documents document
    join public.sales_leads lead
      on lead.legacy_estimate_id = document.estimate_id
    where not exists (
      select 1
      from public.sales_lead_documents existing
      where existing.legacy_lead_document_id = document.id
    );
  end if;
end $$;

alter table public.sales_leads enable row level security;
alter table public.sales_lead_activity enable row level security;
alter table public.sales_lead_documents enable row level security;
alter table public.sales_appointments enable row level security;
alter table public.sales_quote_lines enable row level security;
alter table public.sales_price_rules enable row level security;
alter table public.sales_commission_rates enable row level security;

drop policy if exists "sales_leads_read" on public.sales_leads;
create policy "sales_leads_read"
on public.sales_leads
for select
using (
  public.portal_can_manage_sales()
  or public.sales_record_owned(coalesce(salesperson_user_id, created_by), salesperson_email)
);

drop policy if exists "sales_leads_insert" on public.sales_leads;
create policy "sales_leads_insert"
on public.sales_leads
for insert
with check (
  public.portal_can_manage_sales()
  or (
    public.portal_primary_role() in ('outside_sales', 'sales_rep')
    and public.sales_record_owned(coalesce(salesperson_user_id, created_by), salesperson_email)
  )
);

drop policy if exists "sales_leads_update" on public.sales_leads;
create policy "sales_leads_update"
on public.sales_leads
for update
using (
  public.portal_can_manage_sales()
  or public.sales_record_owned(coalesce(salesperson_user_id, created_by), salesperson_email)
)
with check (
  public.portal_can_manage_sales()
  or public.sales_record_owned(coalesce(salesperson_user_id, created_by), salesperson_email)
);

drop policy if exists "sales_leads_delete" on public.sales_leads;
create policy "sales_leads_delete"
on public.sales_leads
for delete
using (public.portal_has_min_role('admin'));

drop policy if exists "sales_lead_activity_read" on public.sales_lead_activity;
create policy "sales_lead_activity_read"
on public.sales_lead_activity
for select
using (
  exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_lead_activity.lead_id
  )
);

drop policy if exists "sales_lead_activity_insert" on public.sales_lead_activity;
create policy "sales_lead_activity_insert"
on public.sales_lead_activity
for insert
with check (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_lead_activity.lead_id
  )
);

drop policy if exists "sales_lead_activity_update" on public.sales_lead_activity;
create policy "sales_lead_activity_update"
on public.sales_lead_activity
for update
using (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_lead_activity.lead_id
  )
)
with check (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_lead_activity.lead_id
  )
);

drop policy if exists "sales_lead_activity_delete" on public.sales_lead_activity;
create policy "sales_lead_activity_delete"
on public.sales_lead_activity
for delete
using (public.portal_can_manage_sales());

drop policy if exists "sales_lead_documents_read" on public.sales_lead_documents;
create policy "sales_lead_documents_read"
on public.sales_lead_documents
for select
using (
  exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_lead_documents.lead_id
  )
);

drop policy if exists "sales_lead_documents_insert" on public.sales_lead_documents;
create policy "sales_lead_documents_insert"
on public.sales_lead_documents
for insert
with check (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_lead_documents.lead_id
  )
);

drop policy if exists "sales_lead_documents_update" on public.sales_lead_documents;
create policy "sales_lead_documents_update"
on public.sales_lead_documents
for update
using (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_lead_documents.lead_id
  )
)
with check (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_lead_documents.lead_id
  )
);

drop policy if exists "sales_lead_documents_delete" on public.sales_lead_documents;
create policy "sales_lead_documents_delete"
on public.sales_lead_documents
for delete
using (public.portal_can_manage_sales());

drop policy if exists "sales_appointments_read" on public.sales_appointments;
create policy "sales_appointments_read"
on public.sales_appointments
for select
using (
  public.portal_can_manage_sales()
  or public.sales_record_owned(coalesce(salesperson_user_id, created_by), salesperson_email)
);

drop policy if exists "sales_appointments_insert" on public.sales_appointments;
create policy "sales_appointments_insert"
on public.sales_appointments
for insert
with check (
  public.portal_can_manage_sales()
  or (
    public.portal_primary_role() in ('outside_sales', 'sales_rep')
    and public.sales_record_owned(coalesce(salesperson_user_id, created_by), salesperson_email)
  )
);

drop policy if exists "sales_appointments_update" on public.sales_appointments;
create policy "sales_appointments_update"
on public.sales_appointments
for update
using (
  public.portal_can_manage_sales()
  or public.sales_record_owned(coalesce(salesperson_user_id, created_by), salesperson_email)
)
with check (
  public.portal_can_manage_sales()
  or public.sales_record_owned(coalesce(salesperson_user_id, created_by), salesperson_email)
);

drop policy if exists "sales_appointments_delete" on public.sales_appointments;
create policy "sales_appointments_delete"
on public.sales_appointments
for delete
using (public.portal_can_manage_sales());

drop policy if exists "sales_quote_lines_read" on public.sales_quote_lines;
create policy "sales_quote_lines_read"
on public.sales_quote_lines
for select
using (
  exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_quote_lines.lead_id
  )
);

drop policy if exists "sales_quote_lines_insert" on public.sales_quote_lines;
create policy "sales_quote_lines_insert"
on public.sales_quote_lines
for insert
with check (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_quote_lines.lead_id
  )
);

drop policy if exists "sales_quote_lines_update" on public.sales_quote_lines;
create policy "sales_quote_lines_update"
on public.sales_quote_lines
for update
using (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_quote_lines.lead_id
  )
)
with check (
  public.portal_has_sales_access()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_quote_lines.lead_id
  )
);

drop policy if exists "sales_quote_lines_delete" on public.sales_quote_lines;
create policy "sales_quote_lines_delete"
on public.sales_quote_lines
for delete
using (
  public.portal_can_manage_sales()
  and exists (
    select 1
    from public.sales_leads lead
    where lead.id = sales_quote_lines.lead_id
  )
);

drop policy if exists "sales_price_rules_read" on public.sales_price_rules;
create policy "sales_price_rules_read"
on public.sales_price_rules
for select
using (public.portal_has_sales_access());

drop policy if exists "sales_price_rules_insert" on public.sales_price_rules;
create policy "sales_price_rules_insert"
on public.sales_price_rules
for insert
with check (public.portal_can_manage_sales());

drop policy if exists "sales_price_rules_update" on public.sales_price_rules;
create policy "sales_price_rules_update"
on public.sales_price_rules
for update
using (public.portal_can_manage_sales())
with check (public.portal_can_manage_sales());

drop policy if exists "sales_price_rules_delete" on public.sales_price_rules;
create policy "sales_price_rules_delete"
on public.sales_price_rules
for delete
using (public.portal_has_min_role('admin'));

drop policy if exists "sales_commission_rates_read" on public.sales_commission_rates;
create policy "sales_commission_rates_read"
on public.sales_commission_rates
for select
using (
  public.portal_can_manage_sales()
  or public.sales_record_owned(salesperson_user_id, salesperson_email)
);

drop policy if exists "sales_commission_rates_insert" on public.sales_commission_rates;
create policy "sales_commission_rates_insert"
on public.sales_commission_rates
for insert
with check (public.portal_can_manage_sales());

drop policy if exists "sales_commission_rates_update" on public.sales_commission_rates;
create policy "sales_commission_rates_update"
on public.sales_commission_rates
for update
using (public.portal_can_manage_sales())
with check (public.portal_can_manage_sales());

drop policy if exists "sales_commission_rates_delete" on public.sales_commission_rates;
create policy "sales_commission_rates_delete"
on public.sales_commission_rates
for delete
using (public.portal_has_min_role('admin'));

drop policy if exists "storage_sales_lead_documents_read" on storage.objects;
create policy "storage_sales_lead_documents_read"
on storage.objects
for select
using (
  bucket_id = 'job-documents'
  and name like 'sales-leads/%'
  and public.portal_has_sales_access()
);

drop policy if exists "storage_sales_lead_documents_insert" on storage.objects;
create policy "storage_sales_lead_documents_insert"
on storage.objects
for insert
with check (
  bucket_id = 'job-documents'
  and name like 'sales-leads/%'
  and public.portal_has_sales_access()
);

drop policy if exists "storage_sales_lead_documents_update" on storage.objects;
create policy "storage_sales_lead_documents_update"
on storage.objects
for update
using (
  bucket_id = 'job-documents'
  and name like 'sales-leads/%'
  and public.portal_has_sales_access()
)
with check (
  bucket_id = 'job-documents'
  and name like 'sales-leads/%'
  and public.portal_has_sales_access()
);

drop policy if exists "storage_sales_lead_documents_delete" on storage.objects;
create policy "storage_sales_lead_documents_delete"
on storage.objects
for delete
using (
  bucket_id = 'job-documents'
  and name like 'sales-leads/%'
  and public.portal_can_manage_sales()
);
