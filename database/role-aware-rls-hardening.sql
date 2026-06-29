create or replace function public.portal_primary_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then null
    else coalesce(
      (select role from public.app_user_roles where user_id = auth.uid()),
      'read_only'
    )
  end;
$$;

create or replace function public.portal_has_min_role(required_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and public.portal_role_rank(public.portal_primary_role()) >= public.portal_role_rank(required_role);
$$;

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

do $$
declare
  table_name text;
  action_name text;
begin
  foreach table_name in array array[
    'customers',
    'installers',
    'jobs',
    'job_documents',
    'installer_agreements',
    'installer_escrow_transactions',
    'installer_pay_rules',
    'installer_pay_reviews',
    'estimates',
    'customer_financials',
    'customer_contacts',
    'customer_addresses',
    'invoices',
    'invoice_payments',
    'import_batches',
    'import_rows',
    'job_line_items',
    'job_schedule_entries',
    'job_events'
  ]
  loop
    if to_regclass('public.' || quote_ident(table_name)) is null then
      continue;
    end if;

    foreach action_name in array array['read', 'insert', 'update', 'delete']
    loop
      execute format(
        'drop policy if exists %I on public.%I',
        'Allow authenticated ' || action_name || ' ' || table_name,
        table_name
      );
    end loop;
  end loop;
end
$$;

drop policy if exists "Authenticated customers access" on public.customers;
drop policy if exists "customers_portal_read" on public.customers;
drop policy if exists "customers_portal_insert" on public.customers;
drop policy if exists "customers_portal_update" on public.customers;
drop policy if exists "customers_portal_delete" on public.customers;
create policy "customers_portal_read" on public.customers for select using (public.portal_has_min_role('read_only'));
create policy "customers_portal_insert" on public.customers for insert with check (public.portal_has_min_role('office_staff'));
create policy "customers_portal_update" on public.customers for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "customers_portal_delete" on public.customers for delete using (public.portal_has_min_role('admin'));

drop policy if exists "Authenticated installers access" on public.installers;
drop policy if exists "installers_portal_read" on public.installers;
drop policy if exists "installers_portal_insert" on public.installers;
drop policy if exists "installers_portal_update" on public.installers;
drop policy if exists "installers_portal_delete" on public.installers;
create policy "installers_portal_read" on public.installers for select using (public.portal_has_min_role('read_only'));
create policy "installers_portal_insert" on public.installers for insert with check (public.portal_has_min_role('office_staff'));
create policy "installers_portal_update" on public.installers for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "installers_portal_delete" on public.installers for delete using (public.portal_has_min_role('admin'));

drop policy if exists "Authenticated jobs access" on public.jobs;
drop policy if exists "Allow authenticated read jobs" on public.jobs;
drop policy if exists "Allow authenticated insert jobs" on public.jobs;
drop policy if exists "Allow authenticated update jobs" on public.jobs;
drop policy if exists "Allow authenticated delete jobs" on public.jobs;
drop policy if exists "jobs_portal_read" on public.jobs;
drop policy if exists "jobs_portal_insert" on public.jobs;
drop policy if exists "jobs_portal_update" on public.jobs;
drop policy if exists "jobs_portal_delete" on public.jobs;
create policy "jobs_portal_read" on public.jobs for select using (public.portal_has_min_role('read_only'));
create policy "jobs_portal_insert" on public.jobs for insert with check (public.portal_has_min_role('office_staff'));
create policy "jobs_portal_update" on public.jobs for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "jobs_portal_delete" on public.jobs for delete using (public.portal_has_min_role('admin'));

drop policy if exists "Authenticated job documents access" on public.job_documents;
drop policy if exists "job_documents_portal_read" on public.job_documents;
drop policy if exists "job_documents_portal_insert" on public.job_documents;
drop policy if exists "job_documents_portal_update" on public.job_documents;
drop policy if exists "job_documents_portal_delete" on public.job_documents;

do $$
begin
  alter table public.job_documents
    add constraint job_documents_file_path_job_prefix_check
    check (file_path like job_id::text || '/%' and position('..' in file_path) = 0)
    not valid;
exception
  when duplicate_object then null;
end $$;

create policy "job_documents_portal_read" on public.job_documents for select using (public.portal_has_min_role('read_only'));
create policy "job_documents_portal_insert" on public.job_documents for insert with check (public.portal_has_min_role('office_staff'));
create policy "job_documents_portal_update" on public.job_documents for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "job_documents_portal_delete" on public.job_documents for delete using (public.portal_has_min_role('admin'));

do $$
begin
  if to_regclass('public.installer_agreements') is not null then
    execute 'drop policy if exists "Authenticated installer agreements access" on public.installer_agreements';
    execute 'drop policy if exists "installer_agreements_portal_read" on public.installer_agreements';
    execute 'drop policy if exists "installer_agreements_portal_insert" on public.installer_agreements';
    execute 'drop policy if exists "installer_agreements_portal_update" on public.installer_agreements';
    execute 'drop policy if exists "installer_agreements_portal_delete" on public.installer_agreements';
    execute 'create policy "installer_agreements_portal_read" on public.installer_agreements for select using (public.portal_has_min_role(''read_only''))';
    execute 'create policy "installer_agreements_portal_insert" on public.installer_agreements for insert with check (public.portal_has_min_role(''office_staff''))';
    execute 'create policy "installer_agreements_portal_update" on public.installer_agreements for update using (public.portal_has_min_role(''office_staff'')) with check (public.portal_has_min_role(''office_staff''))';
    execute 'create policy "installer_agreements_portal_delete" on public.installer_agreements for delete using (public.portal_has_min_role(''admin''))';
  end if;

  if to_regclass('public.installer_escrow_transactions') is not null then
    execute 'drop policy if exists "Authenticated escrow access" on public.installer_escrow_transactions';
    execute 'drop policy if exists "installer_escrow_transactions_portal_read" on public.installer_escrow_transactions';
    execute 'drop policy if exists "installer_escrow_transactions_portal_insert" on public.installer_escrow_transactions';
    execute 'drop policy if exists "installer_escrow_transactions_portal_update" on public.installer_escrow_transactions';
    execute 'drop policy if exists "installer_escrow_transactions_portal_delete" on public.installer_escrow_transactions';
    execute 'create policy "installer_escrow_transactions_portal_read" on public.installer_escrow_transactions for select using (public.portal_has_min_role(''read_only''))';
    execute 'create policy "installer_escrow_transactions_portal_insert" on public.installer_escrow_transactions for insert with check (public.portal_has_min_role(''office_staff''))';
    execute 'create policy "installer_escrow_transactions_portal_update" on public.installer_escrow_transactions for update using (public.portal_has_min_role(''office_staff'')) with check (public.portal_has_min_role(''office_staff''))';
    execute 'create policy "installer_escrow_transactions_portal_delete" on public.installer_escrow_transactions for delete using (public.portal_has_min_role(''admin''))';
  end if;
end
$$;

drop policy if exists "Authenticated installer pay rules access" on public.installer_pay_rules;
drop policy if exists "installer_pay_rules_portal_read" on public.installer_pay_rules;
drop policy if exists "installer_pay_rules_portal_insert" on public.installer_pay_rules;
drop policy if exists "installer_pay_rules_portal_update" on public.installer_pay_rules;
drop policy if exists "installer_pay_rules_portal_delete" on public.installer_pay_rules;
create policy "installer_pay_rules_portal_read" on public.installer_pay_rules for select using (public.portal_has_min_role('read_only'));
create policy "installer_pay_rules_portal_insert" on public.installer_pay_rules for insert with check (public.portal_has_min_role('admin'));
create policy "installer_pay_rules_portal_update" on public.installer_pay_rules for update using (public.portal_has_min_role('admin')) with check (public.portal_has_min_role('admin'));
create policy "installer_pay_rules_portal_delete" on public.installer_pay_rules for delete using (public.portal_has_min_role('owner'));

drop policy if exists "Authenticated installer pay reviews access" on public.installer_pay_reviews;
drop policy if exists "installer_pay_reviews_portal_read" on public.installer_pay_reviews;
drop policy if exists "installer_pay_reviews_portal_insert" on public.installer_pay_reviews;
drop policy if exists "installer_pay_reviews_portal_update" on public.installer_pay_reviews;
drop policy if exists "installer_pay_reviews_portal_delete" on public.installer_pay_reviews;
create policy "installer_pay_reviews_portal_read" on public.installer_pay_reviews for select using (public.portal_has_min_role('read_only'));
create policy "installer_pay_reviews_portal_insert" on public.installer_pay_reviews for insert with check (public.portal_has_min_role('office_staff'));
create policy "installer_pay_reviews_portal_update" on public.installer_pay_reviews for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "installer_pay_reviews_portal_delete" on public.installer_pay_reviews for delete using (public.portal_has_min_role('admin'));

drop policy if exists "Authenticated estimates access" on public.estimates;
drop policy if exists "estimates_portal_read" on public.estimates;
drop policy if exists "estimates_portal_insert" on public.estimates;
drop policy if exists "estimates_portal_update" on public.estimates;
drop policy if exists "estimates_portal_delete" on public.estimates;
create policy "estimates_portal_read" on public.estimates for select using (public.portal_has_min_role('read_only') or public.portal_has_sales_access());
create policy "estimates_portal_insert" on public.estimates for insert with check (public.portal_has_sales_access());
create policy "estimates_portal_update" on public.estimates for update using (public.portal_has_sales_access()) with check (public.portal_has_sales_access());
-- Leads are business history; only the owner role can permanently remove them.
create policy "estimates_portal_delete" on public.estimates for delete using (public.portal_has_min_role('owner'));

drop policy if exists "Authenticated financials access" on public.customer_financials;
drop policy if exists "customer_financials_portal_read" on public.customer_financials;
drop policy if exists "customer_financials_portal_insert" on public.customer_financials;
drop policy if exists "customer_financials_portal_update" on public.customer_financials;
drop policy if exists "customer_financials_portal_delete" on public.customer_financials;
create policy "customer_financials_portal_read" on public.customer_financials for select using (public.portal_has_min_role('read_only'));
create policy "customer_financials_portal_insert" on public.customer_financials for insert with check (public.portal_has_min_role('office_staff'));
create policy "customer_financials_portal_update" on public.customer_financials for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "customer_financials_portal_delete" on public.customer_financials for delete using (public.portal_has_min_role('admin'));

drop policy if exists "customer_contacts_authenticated_access" on public.customer_contacts;
drop policy if exists "customer_contacts_portal_read" on public.customer_contacts;
drop policy if exists "customer_contacts_portal_insert" on public.customer_contacts;
drop policy if exists "customer_contacts_portal_update" on public.customer_contacts;
drop policy if exists "customer_contacts_portal_delete" on public.customer_contacts;
create policy "customer_contacts_portal_read" on public.customer_contacts for select using (public.portal_has_min_role('read_only'));
create policy "customer_contacts_portal_insert" on public.customer_contacts for insert with check (public.portal_has_min_role('office_staff'));
create policy "customer_contacts_portal_update" on public.customer_contacts for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "customer_contacts_portal_delete" on public.customer_contacts for delete using (public.portal_has_min_role('admin'));

drop policy if exists "customer_addresses_authenticated_access" on public.customer_addresses;
drop policy if exists "customer_addresses_portal_read" on public.customer_addresses;
drop policy if exists "customer_addresses_portal_insert" on public.customer_addresses;
drop policy if exists "customer_addresses_portal_update" on public.customer_addresses;
drop policy if exists "customer_addresses_portal_delete" on public.customer_addresses;
create policy "customer_addresses_portal_read" on public.customer_addresses for select using (public.portal_has_min_role('read_only'));
create policy "customer_addresses_portal_insert" on public.customer_addresses for insert with check (public.portal_has_min_role('office_staff'));
create policy "customer_addresses_portal_update" on public.customer_addresses for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "customer_addresses_portal_delete" on public.customer_addresses for delete using (public.portal_has_min_role('admin'));

drop policy if exists "invoices_authenticated_access" on public.invoices;
drop policy if exists "invoices_portal_read" on public.invoices;
drop policy if exists "invoices_portal_insert" on public.invoices;
drop policy if exists "invoices_portal_update" on public.invoices;
drop policy if exists "invoices_portal_delete" on public.invoices;
create policy "invoices_portal_read" on public.invoices for select using (public.portal_has_min_role('read_only'));
create policy "invoices_portal_insert" on public.invoices for insert with check (public.portal_has_min_role('office_staff'));
create policy "invoices_portal_update" on public.invoices for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "invoices_portal_delete" on public.invoices for delete using (public.portal_has_min_role('admin'));

drop policy if exists "invoice_payments_authenticated_access" on public.invoice_payments;
drop policy if exists "invoice_payments_portal_read" on public.invoice_payments;
drop policy if exists "invoice_payments_portal_insert" on public.invoice_payments;
drop policy if exists "invoice_payments_portal_update" on public.invoice_payments;
drop policy if exists "invoice_payments_portal_delete" on public.invoice_payments;
create policy "invoice_payments_portal_read" on public.invoice_payments for select using (public.portal_has_min_role('read_only'));
create policy "invoice_payments_portal_insert" on public.invoice_payments for insert with check (public.portal_has_min_role('office_staff'));
create policy "invoice_payments_portal_update" on public.invoice_payments for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "invoice_payments_portal_delete" on public.invoice_payments for delete using (public.portal_has_min_role('admin'));

drop policy if exists "import_batches_authenticated_access" on public.import_batches;
drop policy if exists "import_batches_portal_read" on public.import_batches;
drop policy if exists "import_batches_portal_insert" on public.import_batches;
drop policy if exists "import_batches_portal_update" on public.import_batches;
drop policy if exists "import_batches_portal_delete" on public.import_batches;
create policy "import_batches_portal_read" on public.import_batches for select using (public.portal_has_min_role('read_only'));
create policy "import_batches_portal_insert" on public.import_batches for insert with check (public.portal_has_min_role('office_staff'));
create policy "import_batches_portal_update" on public.import_batches for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "import_batches_portal_delete" on public.import_batches for delete using (public.portal_has_min_role('admin'));

drop policy if exists "import_rows_authenticated_access" on public.import_rows;
drop policy if exists "import_rows_portal_read" on public.import_rows;
drop policy if exists "import_rows_portal_insert" on public.import_rows;
drop policy if exists "import_rows_portal_update" on public.import_rows;
drop policy if exists "import_rows_portal_delete" on public.import_rows;
create policy "import_rows_portal_read" on public.import_rows for select using (public.portal_has_min_role('read_only'));
create policy "import_rows_portal_insert" on public.import_rows for insert with check (public.portal_has_min_role('office_staff'));
create policy "import_rows_portal_update" on public.import_rows for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "import_rows_portal_delete" on public.import_rows for delete using (public.portal_has_min_role('admin'));

drop policy if exists "job_line_items_authenticated_access" on public.job_line_items;
drop policy if exists "job_line_items_portal_read" on public.job_line_items;
drop policy if exists "job_line_items_portal_insert" on public.job_line_items;
drop policy if exists "job_line_items_portal_update" on public.job_line_items;
drop policy if exists "job_line_items_portal_delete" on public.job_line_items;
create policy "job_line_items_portal_read" on public.job_line_items for select using (public.portal_has_min_role('read_only'));
create policy "job_line_items_portal_insert" on public.job_line_items for insert with check (public.portal_has_min_role('office_staff'));
create policy "job_line_items_portal_update" on public.job_line_items for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "job_line_items_portal_delete" on public.job_line_items for delete using (public.portal_has_min_role('admin'));

drop policy if exists "job_schedule_entries_authenticated_access" on public.job_schedule_entries;
drop policy if exists "job_schedule_entries_portal_read" on public.job_schedule_entries;
drop policy if exists "job_schedule_entries_portal_insert" on public.job_schedule_entries;
drop policy if exists "job_schedule_entries_portal_update" on public.job_schedule_entries;
drop policy if exists "job_schedule_entries_portal_delete" on public.job_schedule_entries;
create policy "job_schedule_entries_portal_read" on public.job_schedule_entries for select using (public.portal_has_min_role('read_only'));
create policy "job_schedule_entries_portal_insert" on public.job_schedule_entries for insert with check (public.portal_has_min_role('office_staff'));
create policy "job_schedule_entries_portal_update" on public.job_schedule_entries for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "job_schedule_entries_portal_delete" on public.job_schedule_entries for delete using (public.portal_has_min_role('admin'));

drop policy if exists "job_events_authenticated_access" on public.job_events;
drop policy if exists "job_events_portal_read" on public.job_events;
drop policy if exists "job_events_portal_insert" on public.job_events;
drop policy if exists "job_events_portal_update" on public.job_events;
drop policy if exists "job_events_portal_delete" on public.job_events;
create policy "job_events_portal_read" on public.job_events for select using (public.portal_has_min_role('read_only'));
create policy "job_events_portal_insert" on public.job_events for insert with check (public.portal_has_min_role('office_staff'));
create policy "job_events_portal_update" on public.job_events for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "job_events_portal_delete" on public.job_events for delete using (public.portal_has_min_role('admin'));

drop policy if exists "Authenticated private document uploads" on storage.objects;
drop policy if exists "Authenticated private document reads" on storage.objects;
drop policy if exists "Authenticated private document updates" on storage.objects;
drop policy if exists "Authenticated private document deletes" on storage.objects;
drop policy if exists "storage_job_documents_portal_read" on storage.objects;
drop policy if exists "storage_job_documents_sales_read" on storage.objects;
drop policy if exists "storage_job_documents_portal_insert" on storage.objects;
drop policy if exists "storage_job_documents_sales_insert" on storage.objects;
drop policy if exists "storage_job_documents_portal_update" on storage.objects;
drop policy if exists "storage_job_documents_portal_delete" on storage.objects;
create policy "storage_job_documents_portal_read"
on storage.objects
for select
using (bucket_id = 'job-documents' and public.portal_has_min_role('read_only'));
create policy "storage_job_documents_sales_read"
on storage.objects
for select
using (
  bucket_id = 'job-documents'
  and public.portal_primary_role() in ('outside_sales', 'sales_rep')
  and name like 'sales-leads/%'
);
create policy "storage_job_documents_portal_insert"
on storage.objects
for insert
with check (bucket_id = 'job-documents' and public.portal_has_min_role('office_staff'));
create policy "storage_job_documents_sales_insert"
on storage.objects
for insert
with check (
  bucket_id = 'job-documents'
  and public.portal_primary_role() in ('outside_sales', 'sales_rep')
  and name like 'sales-leads/%'
);
create policy "storage_job_documents_portal_update"
on storage.objects
for update
using (bucket_id = 'job-documents' and public.portal_has_min_role('office_staff'))
with check (bucket_id = 'job-documents' and public.portal_has_min_role('office_staff'));
create policy "storage_job_documents_portal_delete"
on storage.objects
for delete
using (bucket_id = 'job-documents' and public.portal_has_min_role('admin'));

update storage.buckets
set
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/heic',
    'image/heif',
    'text/plain',
    'text/csv',
    'application/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]::text[]
where id = 'job-documents';
