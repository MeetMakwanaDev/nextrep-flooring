# Next Step Flooring Product Roadmap

This is the working product direction captured from the voice walkthrough. The current app is moving in the right direction, but the full vision is not done.

## Highest Priority

1. Security-ready production launch
   - HTTPS-only production domain.
   - Supabase Auth invite/admin-managed users.
   - Role-aware RLS applied in Supabase.
   - No public self-signup in production.
   - Service role key used only in server routes.
   - Current app now includes an admin-only production readiness board for HTTPS domain, invite-only access, role enforcement, Supabase keys, email keys, SQL artifacts, security headers, release SQL order, and deployment handoff.

2. Dispatch as the daily routing command center
   - Date and crew selection.
   - Installer, route order, arrival window, and packet readiness in one place.
   - Hard guardrails before marking dispatched.
   - Confirmation modal before emailing or printing packets.
   - Clear separation between installer packets and customer document emails.
   - Current app blocks dispatch readiness when installer, arrival window, or install address is missing, packet PDFs are private/no-store, packet print/email actions create job-history events, and Documents now surfaces packet asset/security/email QA checks.

3. Sales pipeline to customer/job conversion
   - Leads stay separate from customers until won.
   - Measure, quote, product selection, and sales-rep information belong to the lead.
   - Won leads convert into customer + job.
   - Lead floor plans/documents should transfer into the job automatically.
   - Current app now keeps the older `estimates` pipeline available for lead-history preservation and uses the canonical `/sales` workspace after `database/sales-workspace.sql` for lead capture, appointments, quote lines, floor-plan uploads, commission tracking, customer/job handoff, and office approval.

4. Installer pay review
   - Price-book driven installer pay.
   - Job line items generate expected pay.
   - Missing/custom pay items flagged for office review.
   - Weekly Monday-Saturday installer bill summary.
   - Approval/export workflow for Xero and office files.
   - Current app now supports weekly bill-prep review, missing signal flags, optional price-book backed expected pay, persisted draft/ready/approved/exported review statuses, and approval/export confirmation after `database/installer-pay-foundation.sql` is applied.
   - Admin users can maintain active installer pay rules from Installer Ops, while Installer Pay consumes the same canonical review/rule tables.

## UX Direction

- Remove tutorial-style text from daily work surfaces.
- Keep pages dense but calm, with clear hierarchy.
- Use modals for focused actions and risky confirmations.
- Use tabs only for major record sections, not as a dumping ground.
- Avoid duplicate paths to the same workflow.
- Make primary actions visually obvious.
- Keep tables bounded, searchable, and purposeful.
- Current app now uses shared confirmation and workflow modal shells for destructive/risky actions and larger daily-work panels, with distinct tones for delete, neutral, and positive workflow confirmations.

## Remaining Page Work

- Job detail now has dispatch readiness, action queue, normalized schedule/material/document tabs, closeout flow, and job history.
- Customer detail now has account pulse, account actions, financial context, job history, and safer delete handling.
- Installer detail now has installer pulse, profile/document/linked-work sections, document checklist, photo handling, and safer delete handling.
- Financials and Reports now surface decision signals before the dense tables, and the Xero CSV preview shows import impact plus confirmation modals before balances, customers, jobs, or contact updates are written.
- Open Balances and Customer views now read from normalized invoice rows first, keep legacy `customer_financials` snapshots as fallback, and label preserved snapshot rows so old Xero balance data does not disappear during the transition.
- Documents now uses the shared packet/document model and includes an authenticated packet QA board for assets, protected PDF routes, authenticated office PDFs, protected operational document routes, stored document path ownership, saved-recipient email validation, email keys, and production-domain readiness.
- Sales reps now have a sales-scoped role for Sales work without full office-staff permissions.
- Sales-rep commission fields are now supported in the canonical `/sales` workspace after `database/sales-workspace.sql` is applied.
- The older Sales Pipeline route and tables are retained as a legacy archive, and `sales-workspace.sql` backfills prior estimates and lead documents into `/sales` without duplicating them on rerun.
- Price-book/pay-rule schema and admin rule management are now in Installer Ops, and Installer Pay is aligned to the same canonical `installer_pay_rules` and `installer_pay_reviews` tables.
- Admin now surfaces production readiness, release SQL order, and deployment handoff instead of leaving launch checks buried in documentation.
- Portal start-page routes are now centralized so Admin, Settings, login redirects, and team access validation do not drift or keep stale route lists.
- Portal start-page choices are now role-aware, and direct dashboard/customer/job/schedule/dispatch/installer/sales/document/report/financial/open-balance pages have role-first loading aligned with the sidebar and RLS model.
- Retired queue/work-order/edit page folders are removed, and old URLs redirect to the current Jobs saved views, Dispatch, or Job detail routes.
