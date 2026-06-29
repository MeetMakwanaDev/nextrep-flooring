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

create table if not exists public.follow_up_actions (
  id uuid primary key default gen_random_uuid(),
  follow_up_key text not null unique,
  snoozed_until date null,
  dismissed_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists follow_up_actions_snoozed_until_idx
  on public.follow_up_actions (snoozed_until);

drop trigger if exists follow_up_actions_set_updated_at on public.follow_up_actions;
create trigger follow_up_actions_set_updated_at
before update on public.follow_up_actions
for each row
execute procedure public.set_row_updated_at();

alter table public.follow_up_actions enable row level security;

drop policy if exists "follow_up_actions_portal_read" on public.follow_up_actions;
drop policy if exists "follow_up_actions_portal_insert" on public.follow_up_actions;
drop policy if exists "follow_up_actions_portal_update" on public.follow_up_actions;
drop policy if exists "follow_up_actions_portal_delete" on public.follow_up_actions;
create policy "follow_up_actions_portal_read" on public.follow_up_actions for select using (public.portal_has_min_role('read_only'));
create policy "follow_up_actions_portal_insert" on public.follow_up_actions for insert with check (public.portal_has_min_role('office_staff'));
create policy "follow_up_actions_portal_update" on public.follow_up_actions for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "follow_up_actions_portal_delete" on public.follow_up_actions for delete using (public.portal_has_min_role('admin'));
