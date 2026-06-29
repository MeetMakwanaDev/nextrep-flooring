# Database SQL Files

These SQL files are release migrations for the existing Next Step Flooring Supabase project. They are intentionally kept as separate, rerunnable files instead of a single generated schema dump so launch setup, repair, and reconciliation steps stay auditable.

## Launch Order

Use `../SUPABASE-SQL-RUNBOOK.md` for the exact run order. The runbook is the source of truth for what should be pasted into Supabase and when.

## File Groups

- `security-role-foundation.sql`, `role-aware-rls-hardening.sql`, and `storage-bucket-upload-limits.sql` set portal access, RLS policies, and upload guardrails.
- `job-domain-foundation.sql`, `operations-foundation.sql`, `job-po-foundation.sql`, `job-po-assignment-hardening.sql`, `job-po-import-cleanup.sql`, `job-interpretation-cleanup-2026-05-21.sql`, `job-po-visit-continuation.sql`, and `job-phase-reconciliation.sql` support job, PO/work-order, scheduling, dispatch, packet, closeout, and historical job repair behavior.
- `customer-payment-terms.sql` adds customer-level default invoice terms used to prefill new invoice due dates.
- `sales-quote-tax.sql` adds quote-level sales tax fields for add-on or included tax disclosure.
- `sales-pipeline-foundation.sql` preserves prior estimate/lead tables only as a migration source.
- `sales-workspace.sql` creates the canonical Sales workspace tables and backfills prior estimate/lead-document rows into `sales_leads`, `sales_quote_lines`, and `sales_lead_documents`.
- `follow-up-actions.sql`, `installer-pay-foundation.sql`, `installer-pay-line-snapshots.sql`, and `release-launch-reconciliation.sql` add launch support for call follow-up state, installer pay review/export, compact weekly-bill line snapshots, and final data reconciliation.

## Prior Estimate Tables

The portal now uses `/sales` as the canonical Leads & Quotes workspace. The `estimates` references remain in SQL only to preserve and migrate prior lead history. They are not a current launch UI direction.
