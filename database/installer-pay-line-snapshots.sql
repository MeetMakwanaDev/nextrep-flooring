begin;

alter table public.installer_pay_reviews
  add column if not exists pay_line_notes jsonb not null default '{}'::jsonb;

alter table public.installer_pay_reviews
  add column if not exists pay_line_snapshot jsonb not null default '[]'::jsonb;

update public.installer_pay_reviews
set
  pay_line_notes = coalesce(pay_line_notes, '{}'::jsonb),
  pay_line_snapshot = coalesce(pay_line_snapshot, '[]'::jsonb)
where pay_line_notes is null
   or pay_line_snapshot is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'installer_pay_reviews_pay_line_notes_object'
      and conrelid = 'public.installer_pay_reviews'::regclass
  ) then
    alter table public.installer_pay_reviews
      add constraint installer_pay_reviews_pay_line_notes_object
      check (jsonb_typeof(pay_line_notes) = 'object');
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'installer_pay_reviews_pay_line_snapshot_array'
      and conrelid = 'public.installer_pay_reviews'::regclass
  ) then
    alter table public.installer_pay_reviews
      add constraint installer_pay_reviews_pay_line_snapshot_array
      check (jsonb_typeof(pay_line_snapshot) = 'array');
  end if;
end $$;

comment on column public.installer_pay_reviews.pay_line_notes is
  'Per-job installer pay line notes keyed by job_line_items.id. These are pay/bill notes, not work-order instructions.';

comment on column public.installer_pay_reviews.pay_line_snapshot is
  'Compact printable installer bill line snapshot captured when a pay row is saved/exported.';

commit;

select
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'installer_pay_reviews'
      and column_name = 'pay_line_notes'
  ) as has_pay_line_notes,
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'installer_pay_reviews'
      and column_name = 'pay_line_snapshot'
  ) as has_pay_line_snapshot;
