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

alter table if exists public.job_schedule_entries
  add column if not exists job_po_id uuid null references public.job_pos(id) on delete set null,
  add column if not exists job_po_visit_id uuid null;

create table if not exists public.job_po_visits (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  job_po_id uuid not null references public.job_pos(id) on delete cascade,
  job_schedule_entry_id uuid null references public.job_schedule_entries(id) on delete set null,
  visit_number integer not null default 1,
  visit_label text null,
  schedule_date date not null,
  installer_id uuid null references public.installers(id) on delete set null,
  arrival_window text null,
  route_order integer null,
  status text not null default 'planned',
  include_in_packet boolean not null default true,
  production_quantity numeric(12, 2) null,
  production_unit text null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_po_visits_visit_number_check check (visit_number >= 1),
  constraint job_po_visits_status_check check (
    status in ('planned', 'ready_for_dispatch', 'packet_printed', 'dispatched', 'closed_out', 'cancelled')
  )
);

alter table if exists public.job_schedule_entries
  drop constraint if exists job_schedule_entries_job_po_visit_id_fkey;

alter table if exists public.job_schedule_entries
  add constraint job_schedule_entries_job_po_visit_id_fkey
  foreign key (job_po_visit_id) references public.job_po_visits(id) on delete set null;

create unique index if not exists job_po_visits_po_visit_number_idx
  on public.job_po_visits (job_po_id, visit_number);

create index if not exists job_po_visits_job_date_idx
  on public.job_po_visits (job_id, schedule_date, installer_id);

create index if not exists job_po_visits_schedule_entry_idx
  on public.job_po_visits (job_schedule_entry_id);

create index if not exists job_schedule_entries_po_visit_idx
  on public.job_schedule_entries (job_po_id, job_po_visit_id, schedule_date);

drop trigger if exists job_po_visits_set_updated_at on public.job_po_visits;
create trigger job_po_visits_set_updated_at
before update on public.job_po_visits
for each row
execute procedure public.set_row_updated_at();

alter table public.job_po_visits enable row level security;

drop policy if exists "job_po_visits_portal_read" on public.job_po_visits;
drop policy if exists "job_po_visits_portal_insert" on public.job_po_visits;
drop policy if exists "job_po_visits_portal_update" on public.job_po_visits;
drop policy if exists "job_po_visits_portal_delete" on public.job_po_visits;
create policy "job_po_visits_portal_read" on public.job_po_visits for select using (public.portal_has_min_role('read_only'));
create policy "job_po_visits_portal_insert" on public.job_po_visits for insert with check (public.portal_has_min_role('office_staff'));
create policy "job_po_visits_portal_update" on public.job_po_visits for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "job_po_visits_portal_delete" on public.job_po_visits for delete using (public.portal_has_min_role('admin'));

create or replace function public.nsf_backfill_first_job_po_visits()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  with matched as (
    select
      jp.job_id,
      jp.id as job_po_id,
      jse.id as job_schedule_entry_id,
      coalesce(jse.schedule_date, jp.schedule_date) as schedule_date,
      coalesce(jse.installer_id, jp.installer_id) as installer_id,
      coalesce(jse.arrival_window, jp.arrival_window) as arrival_window,
      coalesce(jse.route_order, jp.route_order) as route_order,
      case
        when jp.status in ('packet_printed', 'dispatched', 'closed_out', 'cancelled') then jp.status
        when coalesce(jse.schedule_date, jp.schedule_date) is not null then 'ready_for_dispatch'
        else 'planned'
      end as status,
      jp.include_in_packet,
      nullif(trim(coalesce(jse.notes, jp.notes)), '') as notes
    from public.job_pos jp
    left join lateral (
      select schedule.*
      from public.job_schedule_entries schedule
      where schedule.job_id = jp.job_id
        and schedule.is_active is not false
        and (
          schedule.job_po_id = jp.id
          or schedule.stop_label = jp.po_number
          or schedule.notes = concat('PO schedule: ', jp.po_number)
        )
      order by
        case
          when schedule.job_po_id = jp.id then 0
          when schedule.stop_label = jp.po_number then 1
          when schedule.notes = concat('PO schedule: ', jp.po_number) then 2
          else 3
        end,
        schedule.schedule_date nulls last,
        schedule.id
      limit 1
    ) jse on true
    where jp.schedule_date is not null
       or jse.schedule_date is not null
  ),
  upserted as (
    insert into public.job_po_visits (
      job_id,
      job_po_id,
      job_schedule_entry_id,
      visit_number,
      visit_label,
      schedule_date,
      installer_id,
      arrival_window,
      route_order,
      status,
      include_in_packet,
      notes
    )
    select
      matched.job_id,
      matched.job_po_id,
      matched.job_schedule_entry_id,
      1,
      'Day 1',
      matched.schedule_date,
      matched.installer_id,
      matched.arrival_window,
      matched.route_order,
      matched.status,
      matched.include_in_packet,
      matched.notes
    from matched
    on conflict (job_po_id, visit_number) do update
    set
      job_schedule_entry_id = coalesce(excluded.job_schedule_entry_id, public.job_po_visits.job_schedule_entry_id),
      schedule_date = excluded.schedule_date,
      installer_id = excluded.installer_id,
      arrival_window = excluded.arrival_window,
      route_order = excluded.route_order,
      status = excluded.status,
      include_in_packet = excluded.include_in_packet,
      notes = coalesce(excluded.notes, public.job_po_visits.notes),
      updated_at = now()
    returning id, job_po_id, job_schedule_entry_id
  )
  update public.job_schedule_entries schedule
  set
    job_po_id = upserted.job_po_id,
    job_po_visit_id = upserted.id,
    updated_at = now()
  from upserted
  where upserted.job_schedule_entry_id is not null
    and schedule.id = upserted.job_schedule_entry_id
    and (
      schedule.job_po_id is distinct from upserted.job_po_id
      or schedule.job_po_visit_id is distinct from upserted.id
    );
end;
$$;

select public.nsf_backfill_first_job_po_visits();
