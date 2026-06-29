-- Run this in Supabase SQL Editor after:
--   1) database/security-role-foundation.sql
--   2) database/operations-foundation.sql
-- and before:
--   3) database/role-aware-rls-hardening.sql
--
-- Replace YOUR_LOGIN_EMAIL@example.com before running the owner seed block.

-- Seed or repair the launch owner's role mapping.
insert into public.app_user_roles (user_id, role, invite_email)
select
  id,
  'owner',
  email
from auth.users
where lower(email) = lower('YOUR_LOGIN_EMAIL@example.com')
on conflict (user_id) do update
set
  role = excluded.role,
  invite_email = excluded.invite_email,
  updated_at = now();

-- Backfill one legacy invoice row for any customer that still only has a
-- customer_financials snapshot and no invoice rows yet.
insert into public.invoices (
  customer_id,
  invoice_number,
  xero_invoice_id,
  invoice_status,
  invoice_date,
  due_date,
  invoice_total,
  amount_paid,
  balance_due,
  xero_contact_name,
  xero_contact_email,
  reference_label,
  notes,
  last_synced_at
)
select
  cf.customer_id,
  coalesce(nullif(cf.xero_invoice_id, ''), 'LEGACY-' || upper(left(cf.customer_id::text, 8))) as invoice_number,
  nullif(cf.xero_invoice_id, '') as xero_invoice_id,
  coalesce(nullif(cf.invoice_status, ''), 'Imported') as invoice_status,
  coalesce(cf.last_synced_at::date, current_date) as invoice_date,
  null::date as due_date,
  coalesce(cf.invoice_total, 0) as invoice_total,
  coalesce(cf.amount_paid, 0) as amount_paid,
  coalesce(cf.balance_due, 0) as balance_due,
  c.name as xero_contact_name,
  c.email as xero_contact_email,
  'Legacy Snapshot' as reference_label,
  'Backfilled from customer_financials for launch reconciliation.' as notes,
  coalesce(cf.last_synced_at, now()) as last_synced_at
from public.customer_financials cf
join public.customers c
  on c.id = cf.customer_id
where not exists (
  select 1
  from public.invoices i
  where i.customer_id = cf.customer_id
)
on conflict (invoice_number) do update
set
  customer_id = excluded.customer_id,
  xero_invoice_id = excluded.xero_invoice_id,
  invoice_status = excluded.invoice_status,
  invoice_date = excluded.invoice_date,
  invoice_total = excluded.invoice_total,
  amount_paid = excluded.amount_paid,
  balance_due = excluded.balance_due,
  xero_contact_name = excluded.xero_contact_name,
  xero_contact_email = excluded.xero_contact_email,
  reference_label = excluded.reference_label,
  notes = excluded.notes,
  last_synced_at = excluded.last_synced_at,
  updated_at = now();

-- Rebuild customer_financials from the invoice table so summary pages match
-- customer pages and detail pages.
with invoice_rollup as (
  select
    i.customer_id,
    max(nullif(i.xero_contact_email, '')) as xero_contact_id,
    string_agg(
      distinct coalesce(nullif(i.xero_invoice_id, ''), i.invoice_number),
      ', '
      order by coalesce(nullif(i.xero_invoice_id, ''), i.invoice_number)
    ) as xero_invoice_id,
    sum(coalesce(i.invoice_total, 0))::numeric(12, 2) as invoice_total,
    sum(coalesce(i.amount_paid, 0))::numeric(12, 2) as amount_paid,
    sum(coalesce(i.balance_due, 0))::numeric(12, 2) as balance_due,
    case
      when count(distinct coalesce(nullif(i.invoice_status, ''), 'Imported')) = 1
        then max(coalesce(nullif(i.invoice_status, ''), 'Imported'))
      else 'Mixed'
    end as invoice_status,
    max(coalesce(i.last_synced_at, i.updated_at, i.created_at, now())) as last_synced_at
  from public.invoices i
  where i.customer_id is not null
  group by i.customer_id
)
insert into public.customer_financials (
  customer_id,
  xero_contact_id,
  xero_invoice_id,
  invoice_total,
  amount_paid,
  balance_due,
  invoice_status,
  last_synced_at
)
select
  customer_id,
  xero_contact_id,
  xero_invoice_id,
  invoice_total,
  amount_paid,
  balance_due,
  invoice_status,
  last_synced_at
from invoice_rollup
on conflict (customer_id) do update
set
  xero_contact_id = excluded.xero_contact_id,
  xero_invoice_id = excluded.xero_invoice_id,
  invoice_total = excluded.invoice_total,
  amount_paid = excluded.amount_paid,
  balance_due = excluded.balance_due,
  invoice_status = excluded.invoice_status,
  last_synced_at = excluded.last_synced_at;

-- Quick launch checks.
select user_id, role, invite_email, updated_at
from public.app_user_roles
order by updated_at desc;

select
  count(*) as invoice_count,
  count(distinct customer_id) as customers_with_invoices,
  coalesce(sum(balance_due), 0) as total_balance_due
from public.invoices;

select
  count(*) as customer_financial_rows,
  coalesce(sum(balance_due), 0) as total_snapshot_balance_due
from public.customer_financials;
