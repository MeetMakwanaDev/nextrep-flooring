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
