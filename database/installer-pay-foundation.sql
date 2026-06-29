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

create table if not exists public.installer_pay_rules (
  id uuid primary key default gen_random_uuid(),
  material_key text not null,
  material_label text not null,
  unit text not null,
  rate_amount numeric(12, 4) not null default 0,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint installer_pay_rules_material_unit_unique unique (material_key, unit)
);

create table if not exists public.installer_pay_reviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  installer_id uuid not null references public.installers(id) on delete cascade,
  work_date date not null,
  status text not null default 'draft'
    check (status in ('draft', 'ready', 'approved', 'exported')),
  estimated_pay numeric(12, 2) null,
  approved_pay numeric(12, 2) null,
  review_notes text null,
  pay_line_notes jsonb not null default '{}'::jsonb,
  pay_line_snapshot jsonb not null default '[]'::jsonb,
  approved_at timestamptz null,
  exported_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint installer_pay_reviews_job_installer_date_unique unique (job_id, installer_id, work_date)
);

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

create index if not exists installer_pay_rules_active_idx
  on public.installer_pay_rules (is_active, sort_order, material_label);

create index if not exists installer_pay_reviews_installer_date_idx
  on public.installer_pay_reviews (installer_id, work_date desc, status);

create index if not exists installer_pay_reviews_job_idx
  on public.installer_pay_reviews (job_id);

drop trigger if exists installer_pay_rules_set_updated_at on public.installer_pay_rules;
create trigger installer_pay_rules_set_updated_at
before update on public.installer_pay_rules
for each row
execute procedure public.set_row_updated_at();

drop trigger if exists installer_pay_reviews_set_updated_at on public.installer_pay_reviews;
create trigger installer_pay_reviews_set_updated_at
before update on public.installer_pay_reviews
for each row
execute procedure public.set_row_updated_at();

alter table public.installer_pay_rules enable row level security;
alter table public.installer_pay_reviews enable row level security;

drop policy if exists "installer_pay_rules_portal_read" on public.installer_pay_rules;
drop policy if exists "installer_pay_rules_portal_insert" on public.installer_pay_rules;
drop policy if exists "installer_pay_rules_portal_update" on public.installer_pay_rules;
drop policy if exists "installer_pay_rules_portal_delete" on public.installer_pay_rules;
create policy "installer_pay_rules_portal_read" on public.installer_pay_rules for select using (public.portal_has_min_role('read_only'));
create policy "installer_pay_rules_portal_insert" on public.installer_pay_rules for insert with check (public.portal_has_min_role('admin'));
create policy "installer_pay_rules_portal_update" on public.installer_pay_rules for update using (public.portal_has_min_role('admin')) with check (public.portal_has_min_role('admin'));
create policy "installer_pay_rules_portal_delete" on public.installer_pay_rules for delete using (public.portal_has_min_role('owner'));

drop policy if exists "installer_pay_reviews_portal_read" on public.installer_pay_reviews;
drop policy if exists "installer_pay_reviews_portal_insert" on public.installer_pay_reviews;
drop policy if exists "installer_pay_reviews_portal_update" on public.installer_pay_reviews;
drop policy if exists "installer_pay_reviews_portal_delete" on public.installer_pay_reviews;
create policy "installer_pay_reviews_portal_read" on public.installer_pay_reviews for select using (public.portal_has_min_role('read_only'));
create policy "installer_pay_reviews_portal_insert" on public.installer_pay_reviews for insert with check (public.portal_has_min_role('office_staff'));
create policy "installer_pay_reviews_portal_update" on public.installer_pay_reviews for update using (public.portal_has_min_role('office_staff')) with check (public.portal_has_min_role('office_staff'));
create policy "installer_pay_reviews_portal_delete" on public.installer_pay_reviews for delete using (public.portal_has_min_role('admin'));

insert into public.installer_pay_rules (material_key, material_label, unit, rate_amount, sort_order, notes)
values
  ('lam-install', 'Laminate Install', 'SF', 1.1, 10, 'Starter line item; set office-approved payout.'),
  ('measure', 'Measurement', 'EA', 25, 20, 'Measurement payout when assigned.'),
  ('restretch-warranty', 'Restretch - Warranty', 'SYD', 0.4, 30, 'Warranty restretch review line.'),
  ('restretch-out-warranty', 'Restretch - Out of Warranty', 'SYD', 0.4, 40, 'Out-of-warranty restretch review line.'),
  ('pattern-addon', 'Herringbone / Pattern Add-On', 'SF', 0.25, 50, 'Use for herringbone, chevron, or specialty pattern add-ons.'),
  ('toilet-rr', 'Toilet R/R', 'EA', 45, 60, 'Remove and reset toilet.'),
  ('wool-cpt-install', 'Wool Carpet Install', 'SYD', 4.75, 70, 'Dedicated wool carpet install payout.'),
  ('rhaul-cpt-pad', 'Rip & Haul Carpet/Pad', 'SF', 0.11, 80, 'Carpet and pad removal.'),
  ('baseboard-rr', 'Baseboard R/R', 'LF', 1.2, 90, 'Baseboard remove and reset/install.'),
  ('quarter-round-rr', 'R&R Quarter Round', 'LF', 0.4, 95, 'Remove and replace quarter round.'),
  ('travel-extended', 'Travel - Extended', 'MI', 1.25, 100, 'Extended travel payout.'),
  ('rhaul-hwd-nail', 'Rip & Haul Nail-Down HWD', 'SF', 1.45, 110, 'Nail-down hardwood removal.'),
  ('door-trim', 'Trim Interior Door', 'EA', 15, 120, 'Interior door trimming.'),
  ('rhaul-cpt-pad-glue', 'Rip & Haul Glue-Down Carpet/Pad', 'SF', 0.2, 130, 'Glue-down carpet and pad removal.'),
  ('large-format-tile-addon', 'Large Format Tile Add-On', 'SF', 1.75, 140, 'Large format tile add-on.'),
  ('rhaul-floating-floor', 'Rip & Haul Floating Floor', 'SF', 0.5, 150, 'Floating wood, laminate, or plank removal.'),
  ('rhaul-sheet-vinyl-conc', 'Rip & Haul Sheet Vinyl over Concrete', 'SF', 0.5, 160, 'Sheet vinyl removal over concrete.'),
  ('vinyl-cpt-base-install', 'Vinyl/CPT Base Install', 'LF', 0.55, 170, 'Vinyl or carpet base install.'),
  ('bed-rr', 'Bed R/R', 'EA', 45, 180, 'Bed disassemble and reassemble.'),
  ('rhaul-sheet-vinyl-wood', 'Rip & Haul Sheet Vinyl over Wood', 'SF', 0.5, 190, 'Sheet vinyl removal over wood.'),
  ('rhaul-cpt-pad-hsf', 'Rip & Haul Carpet/Pad for HSF', 'SF', 0.15, 200, 'Carpet and pad removal before hard surface work.'),
  ('custom-work', 'Custom Work', 'EA', 1, 210, 'Custom work pays per reviewed quantity.'),
  ('cpt-tile-install', 'Carpet Tile Install', 'SYD', 4, 220, 'Carpet tile install payout.'),
  ('min-lam', 'Minimum - Laminate', 'EA', 165, 230, 'Installer minimum charge.'),
  ('min-prefin-hwd', 'Minimum - Prefinished HWD', 'EA', 165, 240, 'Installer minimum charge.'),
  ('min-restretch', 'Minimum - Restretch', 'EA', 75, 250, 'Installer minimum charge.'),
  ('min-sheet-vinyl', 'Minimum - Sheet Vinyl', 'EA', 165, 260, 'Installer minimum charge.'),
  ('min-lvp-click', 'Minimum - LVP Click', 'EA', 165, 270, 'Installer minimum charge.'),
  ('min-wood-click', 'Minimum - Wood Click', 'EA', 165, 280, 'Installer minimum charge.'),
  ('rhaul-adhered-hsf', 'Rip & Haul Adhered HSF', 'SF', 1.5, 290, 'Adhered hard surface removal.'),
  ('rhaul-floating-hsf', 'Rip & Haul Floating HSF', 'SF', 0.5, 300, 'Floating hard surface removal.'),
  ('cpt-install', 'Carpet Install', 'SYD', 4, 310, 'Basic carpet install.'),
  ('cpt-glue-install', 'Carpet Glue-Down Install', 'SYD', 4, 320, 'Glue-down carpet install.'),
  ('basic-steps', 'Basic Steps', 'EA', 1.25, 330, 'Basic step install.'),
  ('cap-a-tread', 'Cap-A-Tread Step/Riser', 'EA', 15, 340, 'Cap-a-tread step or riser install.'),
  ('skim-coat', 'Skim Coat', 'SF', 0.5, 350, 'Skim coat subfloor prep.'),
  ('cer-install', 'Ceramic Install', 'SF', 4.12, 360, 'Ceramic tile install.'),
  ('furn-move-room', 'Furniture Moving - Room', 'EA', 30, 370, 'Room-based furniture moving.'),
  ('backer-board', 'Backer Board Install', 'SF', 1.3, 380, 'Backer board install.'),
  ('backsplash', 'Backsplash', 'EA', 390, 390, 'Backsplash install payout.'),
  ('furn-move-area', 'Furniture Moving - Area', 'SF', 0.08, 400, 'Area-based furniture moving.'),
  ('plywood-underlayment', 'Plywood Underlayment Install', 'SF', 0.62, 410, 'Plywood underlayment install.'),
  ('runner-stair', 'Stair/Tread Runner', 'EA', 100, 420, 'Stair or tread runner install.'),
  ('hwd-nail-install', 'HWD Nail-Down Install', 'SF', 1.6, 430, 'Prefinished nail-down hardwood install.'),
  ('hwd-glue-install', 'HWD Glue-Down Install', 'SF', 1.6, 440, 'Prefinished glue-down hardwood install.'),
  ('subfloor-heavy-prep', 'Heavy Subfloor Prep', 'SF', 0.5, 450, 'Heavy subfloor prep.'),
  ('subfloor-custom-prep', 'Custom Subfloor Prep', 'SF', 1, 460, 'Custom subfloor prep; confirm before approval.'),
  ('wood-click-small', 'Wood Click Install - Small', 'SF', 1.05, 470, 'Wood click install size tier.'),
  ('vinyl-tile-glue-install', 'Vinyl Tile Glue-Down', 'SF', 0.7, 480, 'Vinyl tile glue-down install.'),
  ('wood-click-mid', 'Wood Click Install - Mid', 'SF', 1.05, 490, 'Wood click install size tier.'),
  ('lvp-click-install', 'LVP Click Install', 'SF', 0.9, 500, 'Vinyl plank click-lock install.'),
  ('appliance-rr', 'Appliance R/R', 'EA', 25, 510, 'Move appliance without disconnect/reconnect.'),
  ('wood-click-large', 'Wood Click Install - Large', 'SF', 1.05, 520, 'Wood click install size tier.'),
  ('sheet-vinyl-install', 'Sheet Vinyl Install', 'SYD', 6.7, 530, 'Sheet vinyl install.'),
  ('inspection', 'Inspection', 'EA', 50, 540, 'Inspection payout.'),
  ('outlet-cutout', 'Outlet Cutout', 'EA', 5, 550, 'Electrical outlet cutout.')
on conflict (material_key, unit) do update
set
  material_label = excluded.material_label,
  sort_order = excluded.sort_order,
  notes = excluded.notes,
  rate_amount = excluded.rate_amount,
  is_active = true;
