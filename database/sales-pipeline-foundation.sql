create extension if not exists pgcrypto;

create table if not exists public.estimates (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid null references public.customers(id) on delete set null,
  lead_name text not null,
  phone text null,
  email text null,
  city text null,
  state text null,
  material_type text null,
  quoted_amount numeric(12, 2) null,
  outside_rep_name text null,
  outside_rep_email text null,
  commission_rate numeric(6, 3) null,
  commission_amount numeric(12, 2) null,
  commission_status text not null default 'Not Set',
  lead_source text not null default 'Manual',
  source_job_id uuid null references public.jobs(id) on delete set null,
  converted_job_id uuid null references public.jobs(id) on delete set null,
  converted_at timestamptz null,
  target_install_date date null,
  status text not null default 'New Lead',
  notes text null,
  created_at timestamptz not null default now()
);

alter table public.estimates
  add column if not exists outside_rep_name text null,
  add column if not exists outside_rep_email text null,
  add column if not exists commission_rate numeric(6, 3) null,
  add column if not exists commission_amount numeric(12, 2) null,
  add column if not exists commission_status text not null default 'Not Set',
  add column if not exists lead_source text not null default 'Manual',
  add column if not exists source_job_id uuid null references public.jobs(id) on delete set null,
  add column if not exists converted_job_id uuid null references public.jobs(id) on delete set null,
  add column if not exists converted_at timestamptz null,
  add column if not exists target_install_date date null;

do $$
begin
  alter table public.estimates
    add constraint estimates_commission_status_check
    check (commission_status in ('Not Set', 'Pending', 'Approved', 'Paid', 'Waived'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.estimates
    add constraint estimates_lead_source_check
    check (lead_source in ('Manual', 'Schedule', 'Import', 'Legacy'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.estimates
    add constraint estimates_status_check
    check (status in ('New Lead', 'Measured', 'Quoted', 'Follow Up', 'Won', 'Lost'));
exception
  when duplicate_object then null;
end $$;

update public.estimates
set lead_source = 'Schedule'
where coalesce(notes, '') ilike 'Preserved from scheduled job #%'
  and lead_source = 'Manual';

create index if not exists estimates_outside_rep_idx
  on public.estimates (outside_rep_name, created_at desc);

create index if not exists estimates_commission_status_idx
  on public.estimates (commission_status, created_at desc);

create index if not exists estimates_lead_source_idx
  on public.estimates (lead_source, created_at desc);

create index if not exists estimates_source_job_idx
  on public.estimates (source_job_id)
  where source_job_id is not null;

create index if not exists estimates_converted_job_idx
  on public.estimates (converted_job_id)
  where converted_job_id is not null;

create table if not exists public.lead_documents (
  id uuid primary key default gen_random_uuid(),
  estimate_id uuid not null references public.estimates(id) on delete cascade,
  file_name text not null,
  file_path text not null,
  document_type text null,
  include_on_job_packet boolean not null default true,
  transferred_job_document_id uuid null references public.job_documents(id) on delete set null,
  transferred_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists lead_documents_estimate_idx
  on public.lead_documents (estimate_id, created_at desc);

create index if not exists lead_documents_transfer_idx
  on public.lead_documents (transferred_job_document_id, transferred_at desc);

do $$
begin
  alter table public.lead_documents
    add constraint lead_documents_file_path_estimate_prefix_check
    check (
      file_path like 'sales-leads/' || estimate_id::text || '/%'
      and position('..' in file_path) = 0
    )
    not valid;
exception
  when duplicate_object then null;
end $$;

create or replace function public.portal_has_sales_access()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and (
      public.portal_primary_role() in ('outside_sales', 'sales_rep')
      or public.portal_has_min_role('office_staff')
    );
$$;

alter table public.lead_documents enable row level security;

drop policy if exists "lead_documents_portal_read" on public.lead_documents;
drop policy if exists "lead_documents_portal_insert" on public.lead_documents;
drop policy if exists "lead_documents_portal_update" on public.lead_documents;
drop policy if exists "lead_documents_portal_delete" on public.lead_documents;
create policy "lead_documents_portal_read" on public.lead_documents for select using (public.portal_has_min_role('read_only') or public.portal_has_sales_access());
create policy "lead_documents_portal_insert" on public.lead_documents for insert with check (public.portal_has_sales_access());
create policy "lead_documents_portal_update" on public.lead_documents for update using (public.portal_has_sales_access()) with check (public.portal_has_sales_access());
create policy "lead_documents_portal_delete" on public.lead_documents for delete using (public.portal_has_min_role('admin'));
