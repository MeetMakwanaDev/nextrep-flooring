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

create table if not exists public.customer_contacts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  full_name text null,
  email text null,
  phone text null,
  role_label text null,
  is_primary boolean not null default false,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  address_type text not null default 'billing',
  address_line_1 text not null,
  address_line_2 text null,
  city text null,
  state text null,
  postal_code text null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_financials (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.customers(id) on delete cascade,
  xero_contact_id text null,
  xero_invoice_id text null,
  invoice_total numeric(12, 2) null,
  amount_paid numeric(12, 2) null,
  balance_due numeric(12, 2) null,
  invoice_status text null,
  last_synced_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.customer_financials
  add column if not exists xero_contact_id text null,
  add column if not exists xero_invoice_id text null,
  add column if not exists invoice_total numeric(12, 2) null,
  add column if not exists amount_paid numeric(12, 2) null,
  add column if not exists balance_due numeric(12, 2) null,
  add column if not exists invoice_status text null,
  add column if not exists last_synced_at timestamptz null,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid null references public.customers(id) on delete set null,
  invoice_number text not null unique,
  xero_invoice_id text null,
  invoice_status text not null default 'awaiting_payment',
  invoice_date date null,
  due_date date null,
  invoice_total numeric(12, 2) not null default 0,
  amount_paid numeric(12, 2) not null default 0,
  balance_due numeric(12, 2) not null default 0,
  xero_contact_name text null,
  xero_contact_email text null,
  reference_label text null,
  notes text null,
  last_synced_at timestamptz null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  customer_id uuid null references public.customers(id) on delete set null,
  payment_date date not null default current_date,
  amount numeric(12, 2) not null,
  payment_method text null,
  reference_number text null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),
  source_type text not null,
  source_name text null,
  source_filename text null,
  row_count integer not null default 0,
  success_count integer not null default 0,
  failure_count integer not null default 0,
  notes text null,
  imported_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.import_rows (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.import_batches(id) on delete cascade,
  external_id text null,
  target_table text null,
  target_id uuid null,
  row_status text not null default 'pending',
  raw_payload jsonb not null default '{}'::jsonb,
  error_message text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_contacts_customer_id_idx
  on public.customer_contacts (customer_id, is_primary desc, created_at desc);

create index if not exists customer_addresses_customer_id_idx
  on public.customer_addresses (customer_id, is_primary desc, created_at desc);

create index if not exists customer_financials_customer_id_idx
  on public.customer_financials (customer_id);

create index if not exists customer_financials_balance_idx
  on public.customer_financials (balance_due desc);

create index if not exists invoices_customer_id_idx
  on public.invoices (customer_id, invoice_date desc);

create index if not exists invoices_status_idx
  on public.invoices (invoice_status, balance_due desc, due_date asc);

create index if not exists invoice_payments_invoice_id_idx
  on public.invoice_payments (invoice_id, payment_date desc);

create index if not exists import_batches_source_idx
  on public.import_batches (source_type, imported_at desc);

create index if not exists import_rows_batch_id_idx
  on public.import_rows (batch_id, row_status, created_at desc);

drop trigger if exists customer_contacts_set_updated_at on public.customer_contacts;
create trigger customer_contacts_set_updated_at
before update on public.customer_contacts
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists customer_addresses_set_updated_at on public.customer_addresses;
create trigger customer_addresses_set_updated_at
before update on public.customer_addresses
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists customer_financials_set_updated_at on public.customer_financials;
create trigger customer_financials_set_updated_at
before update on public.customer_financials
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists invoices_set_updated_at on public.invoices;
create trigger invoices_set_updated_at
before update on public.invoices
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists invoice_payments_set_updated_at on public.invoice_payments;
create trigger invoice_payments_set_updated_at
before update on public.invoice_payments
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists import_batches_set_updated_at on public.import_batches;
create trigger import_batches_set_updated_at
before update on public.import_batches
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists import_rows_set_updated_at on public.import_rows;
create trigger import_rows_set_updated_at
before update on public.import_rows
for each row
execute procedure public.set_row_updated_at();

alter table public.customer_contacts enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.customer_financials enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_payments enable row level security;
alter table public.import_batches enable row level security;
alter table public.import_rows enable row level security;

drop policy if exists "customer_contacts_authenticated_access" on public.customer_contacts;
create policy "customer_contacts_authenticated_access"
on public.customer_contacts
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "customer_addresses_authenticated_access" on public.customer_addresses;
create policy "customer_addresses_authenticated_access"
on public.customer_addresses
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "customer_financials_authenticated_access" on public.customer_financials;
create policy "customer_financials_authenticated_access"
on public.customer_financials
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "invoices_authenticated_access" on public.invoices;
create policy "invoices_authenticated_access"
on public.invoices
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "invoice_payments_authenticated_access" on public.invoice_payments;
create policy "invoice_payments_authenticated_access"
on public.invoice_payments
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "import_batches_authenticated_access" on public.import_batches;
create policy "import_batches_authenticated_access"
on public.import_batches
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "import_rows_authenticated_access" on public.import_rows;
create policy "import_rows_authenticated_access"
on public.import_rows
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);
