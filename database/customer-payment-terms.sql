alter table public.customers
  add column if not exists payment_terms_days integer not null default 0;

alter table public.customers
  drop constraint if exists customers_payment_terms_days_range;

alter table public.customers
  add constraint customers_payment_terms_days_range
  check (payment_terms_days >= 0 and payment_terms_days <= 365);
