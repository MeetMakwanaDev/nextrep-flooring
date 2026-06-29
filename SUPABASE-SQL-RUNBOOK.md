# Supabase SQL Runbook

Use this for the existing Next Step Flooring Supabase project after the current portal changes.

For context on why the SQL is split into separate launch, compatibility, and repair files, see `database/README.md`.

## Run Order

Run these files in Supabase SQL Editor, one at a time, in this order:

1. `database/security-role-foundation.sql`
2. `database/job-domain-foundation.sql`
3. `database/operations-foundation.sql`
4. `database/sales-pipeline-foundation.sql`
5. `database/sales-workspace.sql`
6. `database/sales-quote-work-groups.sql`
7. `database/follow-up-actions.sql`
8. `database/installer-pay-foundation.sql`
9. `database/installer-pay-line-snapshots.sql`
10. `database/job-po-foundation.sql`
11. `database/job-po-assignment-hardening.sql`
12. `database/job-po-import-cleanup.sql`
13. `database/job-interpretation-cleanup-2026-05-21.sql`
14. `database/job-po-visit-continuation.sql`
15. `database/release-launch-reconciliation.sql`
16. `database/role-aware-rls-hardening.sql`
17. `database/storage-bucket-upload-limits.sql`

## Important

Before running `database/release-launch-reconciliation.sql`, replace:

```sql
YOUR_LOGIN_EMAIL@example.com
```

with the email address for the owner/admin account you use to sign in.

Run `database/job-phase-reconciliation.sql` only if you want the optional one-time cleanup that aligns already-closed or cancelled imported jobs with the newer job phase fields.

Run `database/sales-pipeline-foundation.sql` before `database/sales-workspace.sql`. The estimates tables preserve prior lead history, and `sales-workspace.sql` backfills those prior estimate and lead-document rows into the canonical `/sales` workspace without duplicating rows on rerun.

Run `database/sales-quote-work-groups.sql` after `database/sales-workspace.sql`. It adds durable quote work-group ids so material quote lines can stay attached to the exact work order group that will become a PO.

Run `database/installer-pay-line-snapshots.sql` after `database/installer-pay-foundation.sql`. It stores compact weekly-bill line snapshots and per-line pay notes so printable installer bills do not fall back to large job-level notes.

Run the PO/work-order SQL files before `database/job-po-visit-continuation.sql`. The visit continuation migration adds `job_schedule_entries.job_po_id`, creates `job_po_visits`, and backfills the first PO visit for already-scheduled work orders. Without it, schedule rows can still display through job-level scheduling, but multi-day/continuation visits cannot be modeled cleanly by PO/work order.

Run `database/role-aware-rls-hardening.sql` last. It tightens access policies after the tables and owner role are in place.

## Fresh Projects

Use the same release SQL order above for a fresh project. A separate consolidated schema file is not maintained because the release files are now the source of truth.

## After Running

Open Admin > Production readiness and refresh. The Runtime database tables check should move out of Blocked once the release SQL is applied.

The Anonymous data guard check should show Ready. If it is Blocked, rerun `database/security-role-foundation.sql`, then rerun `database/role-aware-rls-hardening.sql`.

Open Documents and confirm the private storage bucket and upload limits checks are Ready before uploading real customer or installer files. If upload limits need review, run `database/storage-bucket-upload-limits.sql` or set the same 50 MB/file-type restrictions in the Supabase Storage bucket settings.

The sales and role-aware SQL also add storage-path ownership checks for new document rows. Existing imported rows are left in place for review, but new job documents must be stored under `{jobId}/`, installer profile files under `installers/{installerId}/`, and new sales workspace documents under `sales-leads/{leadId}/`.
