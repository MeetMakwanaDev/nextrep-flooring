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

create table if not exists public.app_user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'office_staff', 'outside_sales', 'sales_rep', 'read_only')),
  invite_email text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.app_user_roles
  drop constraint if exists app_user_roles_role_check;

alter table public.app_user_roles
  add constraint app_user_roles_role_check
  check (role in ('owner', 'admin', 'office_staff', 'outside_sales', 'sales_rep', 'read_only'));

create index if not exists app_user_roles_role_idx
  on public.app_user_roles (role, created_at desc);

create or replace function public.portal_role_rank(role_name text)
returns integer
language sql
immutable
as $$
  select case coalesce(role_name, '')
    when 'owner' then 40
    when 'admin' then 30
    when 'office_staff' then 20
    when 'read_only' then 10
    when 'outside_sales' then 5
    when 'sales_rep' then 5
    else 0
  end;
$$;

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

drop trigger if exists app_user_roles_set_updated_at on public.app_user_roles;
create trigger app_user_roles_set_updated_at
before update on public.app_user_roles
for each row
execute procedure public.set_row_updated_at();

alter table public.app_user_roles enable row level security;

drop policy if exists "app_user_roles_self_read" on public.app_user_roles;
create policy "app_user_roles_self_read"
on public.app_user_roles
for select
using (auth.uid() = user_id);

drop policy if exists "app_user_roles_owner_admin_manage" on public.app_user_roles;
create policy "app_user_roles_owner_admin_manage"
on public.app_user_roles
for all
using (public.portal_has_min_role('admin'))
with check (public.portal_has_min_role('admin'));

comment on table public.app_user_roles is
  'Maps authenticated users to portal roles. Seed at least one owner before applying stricter RLS to app tables.';

comment on function public.portal_primary_role() is
  'Returns the current authenticated user role, defaulting to read_only only for signed-in users with no mapping.';

comment on function public.portal_has_min_role(text) is
  'Role helper for future RLS policies. owner > admin > office_staff > read_only; outside_sales and sales_rep are sales-scoped and use portal_has_sales_access().';

comment on function public.portal_has_sales_access() is
  'Returns true for outside_sales, sales_rep, office_staff, admin, and owner users who can work the Sales workspace.';
