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

alter table if exists public.jobs
  add column if not exists job_phase text null,
  add column if not exists phase_updated_at timestamptz null,
  add column if not exists archived_at timestamptz null;

create index if not exists jobs_job_phase_idx
  on public.jobs (job_phase, status, install_date desc);

create index if not exists jobs_archived_at_idx
  on public.jobs (archived_at, install_date desc);

create table if not exists public.job_line_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  line_order integer not null default 1,
  material_type text null,
  material_label text null,
  quantity numeric(12, 2) null,
  unit text null,
  line_scope text null,
  line_details text null,
  include_in_packet boolean not null default true,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.job_schedule_entries (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  installer_id uuid null references public.installers(id) on delete set null,
  schedule_date date not null,
  arrival_window text null,
  route_order integer null,
  stop_label text null,
  is_active boolean not null default true,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.job_events (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  event_type text not null,
  event_label text null,
  event_payload jsonb not null default '{}'::jsonb,
  event_date timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists job_line_items_job_id_idx
  on public.job_line_items (job_id, line_order, created_at desc);

create index if not exists job_schedule_entries_job_id_idx
  on public.job_schedule_entries (job_id, schedule_date desc, is_active desc);

create index if not exists job_schedule_entries_installer_date_idx
  on public.job_schedule_entries (installer_id, schedule_date desc, is_active desc);

create index if not exists job_events_job_id_idx
  on public.job_events (job_id, event_date desc);

create index if not exists job_events_type_idx
  on public.job_events (event_type, event_date desc);

drop trigger if exists job_line_items_set_updated_at on public.job_line_items;
create trigger job_line_items_set_updated_at
before update on public.job_line_items
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists job_schedule_entries_set_updated_at on public.job_schedule_entries;
create trigger job_schedule_entries_set_updated_at
before update on public.job_schedule_entries
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists job_events_set_updated_at on public.job_events;
create trigger job_events_set_updated_at
before update on public.job_events
for each row
execute procedure public.set_row_updated_at();

alter table public.job_line_items enable row level security;
alter table public.job_schedule_entries enable row level security;
alter table public.job_events enable row level security;

drop policy if exists "job_line_items_authenticated_access" on public.job_line_items;
create policy "job_line_items_authenticated_access"
on public.job_line_items
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "job_schedule_entries_authenticated_access" on public.job_schedule_entries;
create policy "job_schedule_entries_authenticated_access"
on public.job_schedule_entries
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "job_events_authenticated_access" on public.job_events;
create policy "job_events_authenticated_access"
on public.job_events
for all
using (auth.uid() is not null)
with check (auth.uid() is not null);
