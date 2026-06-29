# Next Step Flooring Launch Punch List

Updated: 2026-06-02

Use this as the durable trail for browser annotations and launch-polish decisions that should not get lost between turns.

## Open Browser Annotations

- Final business-history cleanup remains intentionally separate. QA seed/test operational jobs and QA/Codex sales/customer rows were removed after manifest-backed audits; remaining customer/job records should be reviewed only as real launch data cleanup.
- Launch navigation and start-page options point to active launch routes, and old start-page values normalize to launch destinations.

## Recently Addressed

### Reports production library wording
- Source: `/reports`, Report Library production item, `src/components/reports-page-ui.tsx`, `src/lib/reports-page-helpers.ts`.
- Change: Clarified the Production report subtitle from implying installer/day filters to describing the current report honestly: closed work orders with installer and day totals. The report remains a saved operational view with summary/export behavior; adding interactive installer/date filters is a post-launch enhancement unless explicitly needed before go-live.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 46 pages / 621 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Reports production summary metric polish
- Source: `/reports?report=production`, production summary cards, `src/app/reports/page.tsx`, `src/components/reports-page-ui.tsx`.
- Change: Replaced the less useful active-day count with a scoped installer count and expanded abbreviated metric labels. Production now summarizes closed work orders, carpet, hard surface, and installers for the report range, with installer counts derived from the same closed PO/work-order rows being shown.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 46 pages / 621 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Reports work-order summary metric polish
- Source: `/reports`, work-order report summary cards, `src/components/reports-page-ui.tsx`, `src/lib/reports-page-helpers.ts`.
- Change: Replaced implementation wording in the work-order report summary. The first metric now reads `Work Orders` instead of `Rows`, and the status metrics read `Open Work Orders` / `Completed Work Orders`; the saved-view description also avoids row-centric wording.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 46 pages / 621 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Sales pipeline signal chip routing
- Source: `/sales?workspace=documents`, pipeline `Needs` chips, `src/app/sales/page.tsx`, `src/components/sales-pipeline-panel.tsx`.
- Change: Pipeline signal chips now carry the row lead id into their repair action. Clicking `Address`, `Packet docs`, or `Job needed` selects the correct lead first, then opens Details/address, Documents/packet docs, or Handoff/job creation instead of behaving like a quiet no-op from the unselected table.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 46 pages / 621 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Reports filter and export controls
- Source: `/reports`, all Report Library views, `src/app/reports/page.tsx`, `src/components/reports-page-ui.tsx`, `src/lib/reports-page-helpers.ts`.
- Change: Added a shared report filter model and compact filter bar. Work Orders and Production can now filter by date range, search, installer, broad work/material type, and clickable table headers; Work Orders also supports open/completed status. Financial Reporting can filter by date range, search, and balance status. Preview rows, top metrics, PDF, Excel, and CSV exports all use the same filtered rows.
- Follow-up change: Added `Customer Summary` as a fourth saved Report Library view. It groups by customer and aggregates total jobs/work orders, open/completed work orders, production quantities, invoice totals, open due, credits, and latest activity using the same filter/export model.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 46 pages / 628 checks / 0 warnings / 0 failures, QA/test-data audit with zero matched QA/Codex rows, and `git diff --check` with CRLF warnings only.

### Explicit material-only quote and PO flow
- Source: `/sales`, quote line picker, material quote editor, quote preview/print, job handoff helpers, `src/components/line-item-picker-modal.tsx`, `src/components/sales-quote-line-editor-sections.tsx`, `src/lib/sales-page-helpers.ts`, `src/components/customer-quote-preview-modal.tsx`, `src/lib/customer-quote-print-html.ts`.
- Change: Added an intentional `Material-only sale / supply-only PO` path at the top of the labor picker. True material-only quotes can now create a material PO without fake install labor, while ordinary material lines still require an install/work-order group. Quote preview/print suppress empty labor sections for pure material-only quotes and labels the material section as `Material Supply`.
- Follow-up change: Reorganized the picker so primary install choices appear first, then supporting groups such as access, furniture, prep, repair, and rip/haul are grouped cleanly with alphabetical rows inside each group.
- Follow-up change: Cleaned up the Material Quote Line editor itself. It is narrower, keeps the launch-stable `Attach to Work Order` section, adds a clearer routing decision inside that section, allows material-only routing even when labor work groups exist, and opens old no-work-order material lines as an explicit material-only sale decision instead of a disabled-looking material type form.
- Follow-up change: Renamed the top quote action from `Edit Quote Lines` to `Add / Edit Lines` and made it open the quote-line picker directly. Existing row-level `Edit` buttons remain responsible for editing saved lines, so the header action now matches what users expect from the quote builder entry point.
- Follow-up change: Tightened the material editor one more step so no-work-order material lines read as the material-only route immediately, use a narrower single-column form, and show Material Responsibility as a compact dropdown with helper text instead of the old oversized card grid.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 46 pages / 621 checks / 0 warnings / 0 failures, QA/test-data audit with zero matched QA/Codex rows, and `git diff --check` with CRLF warnings only.

### Seeded launch write-through proof
- Source: disposable QA workflow scripts, `scripts/seed-qa-workflow-jobs.mjs`, `scripts/apply-qa-workflow-mutations.mjs`, `scripts/verify-qa-workflow-jobs.mjs`, `scripts/verify-qa-workflow-mutations.mjs`, `scripts/audit-qa-test-data.mjs`.
- Change: Ran a marked disposable seed/write-through cycle to prove the launch workflow can write and verify PO-centered scheduling, dispatch, closeout, installer pay export, quote-to-job linkage, lost quote state change, service PO rows, invoice rows, and customer financial rows.
- Cleanup: Removed the full marked QA batch after verification: 7 customers, 2 leads, 6 jobs, 6 POs, 10 job line items, 4 schedules, 4 PO visits, 3 quote lines, 3 lead activity rows, 8 job events, 1 installer pay row, 1 invoice, and 1 customer financial row. Post-cleanup audit found zero matched QA/Codex rows.
- Verified: seed verification passed, mutation verification passed, cleanup applied successfully with post-cleanup zero rows.

### Financial receivables line polish
- Source: `/financials`, highest open balances list, `src/components/financials-overview-sections.tsx`, `src/lib/financials-page-helpers.ts`.
- Change: Replaced the long slash-delimited receivable detail line with compact segments for contact, open item count, invoice/job reference, balance amount, and open job count. Balance amounts now get a light red treatment while customer/contact context stays quiet blue.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 46 pages / 621 checks / 0 warnings / 0 failures, QA/test-data audit with zero matched QA/Codex rows, and `git diff --check` with CRLF warnings only.

### Sales quote-line add result helper cleanup
- Source: `/sales`, quote catalog line add flow, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote-line add activity wording and success/fallback messages into a sales helper result model. The page still owns quote-line persistence, work-group schema fallback handling, totals sync, activity save, and reload behavior while the helper keeps quote activity notes aligned with visible quote line labels.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check` with local dev server route checks, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Financials export model helper cleanup
- Source: `/financials`, current financial balances CSV export, `src/app/financials/page.tsx`, `src/lib/financials-page-helpers.ts`.
- Change: Moved the page export filename, headers, and row shaping into financial helpers. The financials page still owns the export action and page state, while customer/contact/location/balance formatting stays in the shared financial display helper layer.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check` with local dev server route checks, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Schedule summary/helper extraction
- Source: `/schedule`, schedule memo builders and agenda grouping, `src/app/schedule/page.tsx`, `src/lib/schedule-page-helpers.ts`.
- Change: Moved selected-day issue counts, issue filtering, office appointment date buckets, installer option lists, agenda installer groups, daily summaries, week board rows, office staff filters, upcoming work summaries, and selected-day fallback summary into schedule helpers. The page still owns loading, permissions, modal state, assignment saves, and calendar selection while schedule views remain PO/work-order centered.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check` with local dev server route checks, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Dispatch action event helper cleanup
- Source: `/dispatch`, dispatch action handlers and helper models, `src/app/dispatch/page.tsx`, `src/lib/dispatch-page-helpers.ts`.
- Change: Moved mark-reviewed/dispatched event payloads, packet-emailed event payloads, reset patch shape, reset event payloads, and packet email success wording into dispatch helpers. The page still owns auth, fetches, Supabase mutations, and state transitions, while dispatch audit events now use the selected-date PO/work-order number for `job_number`.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check` with local dev server route checks, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Schedule/dispatch compact time-window polish
- Source: `/schedule`, `/dispatch`, shared operational schedule display helpers, `src/lib/schedule-page-helpers.ts`, `src/lib/operational-workspace.ts`, `src/components/schedule-board-panel.tsx`, `src/components/schedule-modals.tsx`, `src/components/dispatch-modals.tsx`.
- Change: Audited the agenda date selector, compact schedule/dispatch window labels, and real packet email confirmation flow. Time-window parsing now normalizes en dash/em dash imports before board positioning, and schedule lane metadata uses the compact formatter so imported windows stay aligned with the visible PO/work-order schedule and dispatch board labels.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check` with local dev server route checks, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Customer profile contact/address display cleanup
- Source: `/customers/[id]`, Customer profile panel and edit modal, `src/app/customers/[id]/page.tsx`, `src/components/customer-profile-edit-modal.tsx`, `src/components/new-customer-page-ui.tsx`, `src/lib/customer-profile-model.ts`.
- Change: The visible customer profile panel now displays the resolved profile state for phone, email, and address, so structured `customer_contacts` and `customer_addresses` fallback values are shown instead of only the legacy `customers` row. Dedicated Primary Contact fields remain separate from the customer/account name, and address autocomplete stays key-gated/manual-entry-safe until a real Google Places key is configured.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Lost quote reopen and follow-up lifecycle cleanup
- Source: `/sales`, Lost Quote/reopen confirmation flow and disposable lost-quote QA helper, `src/lib/sales-page-helpers.ts`, `scripts/create-disposable-lost-quote-lead.mjs`.
- Change: Tightened open quote follow-up detection so canceled/completed follow-ups no longer satisfy the reopen/Quote Given follow-up requirement. The disposable lost-quote QA helper now writes a durable `quote_work_group_id` for its quote line and repairs any existing disposable QA rows missing one, so QA setup does not reintroduce orphan quote groups.
- Verified: `node --check scripts/create-disposable-lost-quote-lead.mjs`, `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Quote/material work-group state audit
- Source: `/sales`, quote line work-order grouping, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`, `src/lib/sales-quote-work-groups.ts`, `database/sales-quote-work-groups.sql`.
- Change: Verified the current quote/material workflow instead of changing already-aligned code. Material lines are restricted to labor-backed work-order groups, durable `quote_work_group_id` values are persisted/backfilled when a material attaches to a group, handoff/approval blocks material-only groups, and material responsibility options are explicit.
- Verified: Read-only Supabase check found 29 `sales_quote_lines`, 29 with `quote_work_group_id`, 0 without, and no material-without-group sample rows. The latest `npm.cmd run launch:check` also confirmed the `quote_work_group_id` schema path.

### Installer pay PO-scoped pay-line cleanup
- Source: `/installer-pay`, installer pay review rows and printable bill/Xero line helpers, `src/lib/installer-pay-page-helpers.ts`, `src/components/installer-pay-review-table.tsx`.
- Change: Installer pay suggestions, review-row material/work-scope context, repair hints, and search text now use the date/PO-scoped operational job view. This keeps visible pay lines, saved pay-line snapshots, printable bills, and Xero descriptions centered on the selected PO/work order instead of all sibling lines on the parent job.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job dispatch display model helper cleanup
- Source: `/jobs/[id]`, Job Workspace Dispatch tab, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved dispatch checklist rows and dispatch fact labels into Job detail helpers. The page still owns clear-dispatch, installer-notes, packet/work-order preview callbacks, and dispatch status reset behavior while dispatch continues to show the active PO/work-order number.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job schedule display model helper cleanup
- Source: `/jobs/[id]`, Job Workspace Schedule tab, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved schedule day headers, PO visit display labels, fallback scheduled visits, schedule detail rows, and schedule summary facts into Job detail helpers. The page still owns schedule edit callbacks and PO schedule modal behavior while schedule rows continue to show PO/work-order numbers.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job materials display model helper cleanup
- Source: `/jobs/[id]`, Job Workspace Materials tab labor/material line displays, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved labor line display rows, material product/detail/quantity fallbacks, quantity-needed flags, and materials summary labels into Job detail helpers. The page still owns line edit, quantity edit, material edit, and add-line callbacks while material lines remain attached to their PO/work-order sections.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job PO/work-order display model helper cleanup
- Source: `/jobs/[id]`, Job Workspace Overview, Work Orders, and Financials PO/work-order tables, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved overview summary rows, next-action rows, PO snapshot rows, work-order table row fields, and financial PO summary rows into Job detail helpers. The page still owns PO actions, scheduling modals, packet/work-order PDF actions, active PO selection, and invoice creation while PO/work-order labels stay centered.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job closeout display model helper cleanup
- Source: `/jobs/[id]`, Job Workspace Closeout/History panel, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved closeout audit row labels, checklist rows, and signature facts into Job detail helpers. The page still owns closeout permissions/actions, blocker handling, document callbacks, and history availability while closeout readiness labels stay consistent.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job document display model helper cleanup
- Source: `/jobs/[id]`, Job Workspace Documents and Closeout document displays, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved document row, preview, closeout tile, packet/internal label, and document type fallback shaping into Job detail helpers. The page still owns document open/toggle callbacks and storage/auth behavior, while packet inclusion labels stay explicit and consistent.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job document packet-status helper cleanup
- Source: `/jobs/[id]`, job document packet toggle/delete audit flow, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved packet-status update row, event labels, success message, and document audit payload shaping into Job detail helpers. The route still owns permission checks, Supabase updates/deletes, storage deletion, event writes, and reload/message handling.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job document upload model helper cleanup
- Source: `/jobs/[id]`, job document/floor-plan/waiver upload flow, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved job document upload path and insert-row shaping into Job detail helpers. The route still owns validation, storage upload, DB insert, cleanup-on-failure, and messages while floor plans/waivers keep their packet inclusion behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.

### Job material received-date helper cleanup
- Source: `/jobs/[id]`, material editor received-date updates, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved material received-date change modeling into Job detail helpers. Editing a received date still updates the active material line and recalculates the job material-ready flag from received/expected dates, while the modal callback now only applies the helper result.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job material catalog save helper cleanup
- Source: `/jobs/[id]`, save-to-material-catalog flow inside the material editor, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved material catalog save/update model creation into Job detail helpers. The route still owns Supabase persistence and missing-table handling, while normalized key creation, required material/product checks, payload shaping, usage-count increments, and update-vs-insert labels now live in a named helper.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job material catalog patch helper cleanup
- Source: `/jobs/[id]`, material catalog application inside the material editor, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved material catalog entry-to-line patch shaping into Job detail helpers. The selected catalog entry still updates the active material line with catalog id, material/product/color/unit/details while the route keeps editor state and library visibility.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job material editor draft helper cleanup
- Source: `/jobs/[id]`, material-line editor launch flow, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved new material-line draft creation into Job detail helpers. New material lines still attach to the selected PO/work-order, inherit the PO material, default quantity, material location, and material unit, and preserve the existing primary-material behavior while the route only applies editor state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job service-PO selection helper cleanup
- Source: `/jobs/[id]`, service PO source selection and installer labels, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved service-PO source selection and installer display labels into Job detail helpers. The Job page now reuses helper-owned rules for excluding existing service POs from source options, deriving the intentional `-S` service PO number, and displaying assigned installer names.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job add-PO modal helper cleanup
- Source: `/jobs/[id]`, PO/work-order creation modal defaults, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved add-PO modal default state into a helper, including the launch guard that keeps Service from being seeded through the normal add-PO flow. The route now applies the returned material/label/schedule/installer/notes draft and still owns modal visibility.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job PO schedule editor helper cleanup
- Source: `/jobs/[id]`, PO/work-order schedule editor defaults, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved PO schedule editor default selection into a helper so normal POs inherit job-level schedule/installer defaults while service POs stay explicit and unassigned unless already scheduled. The Job route now only opens the editor and applies the returned draft.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales activity insert helper cleanup
- Source: `/sales`, shared lead activity writes, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved Sales lead activity insert-row shaping into a helper. The route still owns Supabase writes and optional error messaging, while activity date/defaults, cleaned summary/notes, and created-by email normalization now share a named model.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales lead notes prefill helper cleanup
- Source: `/sales`, lead intake/details note parsing, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved the lead-notes prefill model out of the Sales route. The helper now decides which blank customer/contact/address/material fields can be hydrated from pasted lead notes, while the page keeps the existing functional state updates and appointment draft behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote notes prefill helper cleanup
- Source: `/sales`, quote draft auto-fill from lead notes, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved the quote-notes prefill decision model out of the oversized Sales route. The helper now owns which empty quote fields can be populated from lead notes while the page only applies the returned draft and keeps the existing React state/message behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote-to-job material group guard
- Source: `/sales`, quote approval/customer conversion/job creation handoff, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`, `src/lib/sales-quote-workspace-model.ts`.
- Change: Quote handoff now blocks material-only quote work groups before approval-driven job creation, surfaces an `Attach Materials` next action/readiness blocker, and only creates PO/work-order candidates from labor-backed quote work groups. Legacy or corrected quotes therefore need materials attached to a real labor/work-order group instead of silently producing loose material-only POs.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote modal draft helper cleanup
- Source: `/sales`, quote total, quote notes, and quote approval modal open flows, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote total editor defaults, visible quote notes draft construction, and quote approval modal defaults into Sales helpers. The Sales route still owns modal visibility, UI state, and all Supabase save behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales appointment shortcut helper cleanup
- Source: `/sales`, quote follow-up scheduling shortcut and appointment draft controls, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote follow-up appointment draft construction into Sales helpers and centralized route-side appointment draft application for reset/edit/shortcut paths. The route still owns workspace navigation, scrolling, UI state, and Supabase writes.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote amount and appointment draft helper cleanup
- Source: `/sales`, quote amount controls and lead appointment draft controls, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote amount clear defaults and new-appointment reset defaults into Sales helpers. The route still owns UI state and Supabase writes, while the helper layer now owns the repeatable draft defaults used by quote pricing and appointment scheduling workflows.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales price-book draft helper cleanup
- Source: `/sales`, price-book rule form controls, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved price-book reset, minimum-to-default copy, and amount-clear decisions into Sales helpers. The Sales route still owns form state and persistence, while the helper layer now owns the repeatable draft defaults and validation copy for active pricing rules.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote-line editor field-change helper cleanup
- Source: `/sales`, quote line editor material/product/padding/amount controls, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote editor field-change decisions into Sales helpers, including material-change reset behavior, product-name material-source promotion, padding-detail clearing, and line-amount clearing. The route now applies helper drafts while preserving existing state ownership and PO/work-order material attachment behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote-line editor open helper cleanup
- Source: `/sales`, quote line editor open/add-product flow, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote-line editor open/default decisions into Sales helpers, including labor defaults, material-line reset from labor mode, PO/work-order group selection, and shared install quantity fallback. The Sales route still owns React state and modal visibility while the helper owns the reusable launch policy for attaching material drafts to the correct quote work group.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Job invoice helper cleanup
- Source: `/jobs/[id]?tab=financials`, `/customers`, `/customers/[id]`, `src/app/jobs/[id]/page.tsx`, `src/lib/job-financial-invoices.ts`, `src/lib/job-financial-display.ts`.
- Change: Finished moving Job Workspace manual invoice draft/save/merge/rollup behavior behind shared invoice helpers. The job page now uses the shared invoice select constant and display model rows, the invoice modal no longer imports raw money parsers, and customer invoice queries share the same select string instead of duplicating it.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Installer pay bill display cleanup
- Source: `/installer-pay`, printable weekly bill preview, Xero line copy, `src/lib/installer-pay-page-helpers.ts`, `src/components/installer-pay-review-table.tsx`.
- Change: Installer pay review rows now sort within each installer by customer, parent job, and PO/work-order, and the row label shows both the PO/work-order and parent Job #. Printable bill groups now key by customer/job/PO/date, and Xero descriptions are built from tight pay-line labels plus optional pay notes instead of falling back to concatenated job/PO scope text.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Quote material work-group attachment cleanup
- Source: `/sales`, quote line editor, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Material quote-line saves now ensure the selected labor/work-order group has a durable `quote_work_group_id` before saving the material line, so legacy/null groups do not split into confusing material-only groups. Material source choices were tightened to the actual launch options: Material TBD, Selection needed, Next Step provides, and Customer provides; older inferred samples/selection-appointment notes now map to Selection needed.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Lost quote lifecycle polish
- Source: `/sales?filter=Lost`, lost quote workspace, `src/app/sales/page.tsx`, `src/components/sales-pipeline-panel.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Lost quote queue selection now keeps the URL in sync, reopening a Lost quote removes the hidden Lost filter while preserving the selected workspace, and Lost queue board cards/badges now read as Lost Quotes instead of falling through under the generic Customer / Job bucket. Quote expiration copy now distinguishes near-expiration and expired states in the pipeline/workspace header while preserving customer, job, document, and quote links.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Customer contact/address model cleanup
- Source: `/customers/new`, `/customers/[id]`, Sales customer conversion, `src/lib/customer-profile-model.ts`.
- Change: Primary contact payloads now save through a shared helper and include phone/email alongside the dedicated contact-person field, so `customer_contacts` is not name-only. Customer create, customer edit, and Sales-to-customer conversion also seed/update the structured primary address table when it exists, while the visible address fields remain manual-entry friendly and server-side Places autocomplete stays optional until a real key is configured.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Schedule/dispatch date and packet polish
- Source: `/schedule`, `/dispatch`, `src/lib/operational-workspace.ts`, schedule and dispatch board/modal components.
- Change: Added a shared compact time-window formatter and applied it to visible schedule agenda, schedule selection, dispatch overview, and dispatch confirmation displays while leaving raw arrival values intact for saving and sorting. Schedule and dispatch date pickers now keep their `date` URL parameter current, and the dispatch overview action now reads as `Review / Dispatch` so packet preview/email remains distinct from the reviewed-dispatched marker.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote catalog payload helper cleanup
- Source: `/sales`, quote line picker add flow, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote catalog line validation, quantity parsing, material-based quote work-group id assignment, and Supabase insert-row shaping out of the oversized Sales route. The page still owns saving/fallback behavior, but the catalog payload policy now lives with the other Sales quote helper models and keeps new catalog lines grouped by material for PO/work-order handoff.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales material work-group identity helper cleanup
- Source: `/sales`, material quote-line save flow, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved durable quote work-group id planning and local quote-line merge behavior into Sales helpers. The Sales route still owns the Supabase update, but the policy that decides which labor/material lines belong to the selected PO/work-order group is now centralized beside the quote work-group option builder.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote-line save result helper cleanup
- Source: `/sales`, quote-line save flow, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved saved quote-line merge, next-line total recalculation input, activity summary/notes, and undo-update snapshot selection into Sales helpers. The Sales route still owns the Supabase write and UI reset, while the reusable save-result policy now lives with quote-line save/restore helpers.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote-line recovery and review result helper cleanup
- Source: `/sales`, quote-line delete/restore/undo-update/review-clear flow, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved delete, restore, undo-update, and review-clear result shaping into Sales helpers. The Sales route still owns Supabase mutations, totals sync, and visible UI reset, while helpers now determine recalculation line sets, activity copy, deleted-line recovery state, updated-line recovery state, and whether the editor draft should reset, restart, or clear its review flag.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales touchpoint save helper cleanup
- Source: `/sales`, lead touchpoint activity and appointment handlers, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved manual activity validation, appointment save payload shaping, appointment activity copy, and appointment status-result copy into Sales helpers. The Sales route still owns Supabase writes, lead stage updates, reloads, and form reset, while helpers now own the repeatable touchpoint decision model for Measure-to-Measured and New Lead-to-Appointment Set transitions.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales price-book persistence helper cleanup
- Source: `/sales`, price-book save/deactivate handlers, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved price-rule persistence metadata and deactivation result shaping into Sales helpers. The Sales route still owns Supabase writes, reloads, permissions, and form reset, while helpers now own update-vs-insert labels, create effective-start dates, deactivate effective-end payloads, success copy, and whether the active draft should reset after deactivation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales commission-rate save helper cleanup
- Source: `/sales`, sales commission rate handler, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved commission-rate validation, active-rate close payloads, insert payload shaping, note cleanup, and success copy into Sales helpers. The Sales route still owns permission checks, Supabase close-by-user/close-by-email writes, inserting the replacement rate, reloading salespeople, and clearing the note draft.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote modal save helper cleanup
- Source: `/sales`, quote approval, quote total, and quote notes modal handlers, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote approval validation/activity/lead-patch/success copy, quote total validation/patch/activity copy, and quote notes patch/activity copy into Sales helpers. The Sales route still owns quote identity creation, Supabase writes, activity recording, modal state, and data reloads.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales document upload helper cleanup
- Source: `/sales`, lead document uploads, measure floor-plan uploads, and packet inclusion toggles, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved sales lead document file paths, insert-row shaping, packet-toggle patches, activity copy, and success messages into Sales helpers. The Sales route still owns storage upload/removal, Supabase document writes, packet toggle writes, activity recording, reloads, and visible upload state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote-to-job handoff helper cleanup
- Source: `/sales`, approved quote job creation, quote-line/PO copy, and packet document copy handlers, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved PO/work-order upsert rows, job-line insert/fallback rows, copied packet document rows, and job-created activity copy into Sales helpers. The Sales route still owns Supabase writes, storage copies, legacy retry, lead update, and reload behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales customer conversion helper cleanup
- Source: `/sales`, lead-to-customer conversion and existing-customer linking handlers, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved primary customer contact/address insert-row shaping, customer-created/link activity copy, and customer-link sold date fallback into Sales helpers. The Sales route still owns customer creation, optional contact/address writes, existing-customer linking, approved-quote job creation, and failure recovery messages.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales lead details save helper cleanup
- Source: `/sales`, lead details edit/save handler, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved lead detail validation, update patch shaping, saved-details activity copy, and success copy into Sales helpers. The Sales route still owns form reading, invalid-field focus, Supabase update, activity recording, reloads, and visible save state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales create-lead intake helper cleanup
- Source: `/sales`, new lead/new quote intake handler, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved intake validation, first-appointment date parsing, salesperson fallback selection, existing-customer id selection, lead insert payload selection, and created-lead activity copy into Sales helpers. The Sales route still owns the lead insert, optional appointment insert, activity recording, UI reset, quote-workspace navigation, reload, and save state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales lead status helper cleanup
- Source: `/sales`, lead stage updates for quote ready/given, sold review, approval, lost quote, and reopen flows, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved lead stage patch shaping, lost-quote appointment cleanup intent, approved-quote job creation intent, status-change activity copy, and final status success copy into Sales helpers. The Sales route still owns Supabase stage writes, open visit cancellation, approved quote job creation, activity recording, URL/filter changes, scrolling, reloads, and save state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales lead status undo helper cleanup
- Source: `/sales`, lead stage undo recovery flow, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved undo-stage validation, stale-undo clearing intent, restore patch shaping, status activity copy, and success copy into Sales helpers. The Sales route still owns current-lead lookup, Supabase status writes, activity recording, reloads, pending-state reset, and save state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote print model cleanup
- Source: `/sales`, customer quote preview print flow, `src/app/sales/page.tsx`, `src/lib/customer-quote-print-html.ts`.
- Change: Moved printable quote-number selection and customer quote HTML model assembly into the quote print helper. The Sales route still owns quote identity assignment, browser print execution, and print-failure messaging, while the quote print helper now owns the reusable printable document model.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote catalog draft helper cleanup
- Source: `/sales`, quote line editor catalog-item selection, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved rate-book catalog item to quote-draft field mapping into Sales helpers. The Sales route still owns applying React state, but the labor-line material/scope/unit defaults and non-carpet padding reset intent now live beside the other quote draft helpers.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote draft reset helper cleanup
- Source: `/sales`, quote line editor reset/recovery paths, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote-draft reset defaults into Sales helpers while preserving the existing behavior that reset does not overwrite the current quote unit. The Sales route still owns applying React state and recovery flow, while helper-owned reset defaults now sit beside catalog and saved-line draft builders.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales material work-group apply helper cleanup
- Source: `/sales`, quote line editor material work-group selection, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved material work-group apply decisions into Sales helpers, including selected PO/work-order material defaults, optional scope replacement, optional quantity/unit replacement, and the existing blank-unit fallback. The Sales route still owns applying React state, while the helper now centralizes how material quote lines inherit their PO/work-order context.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Retired route and script reference audit
- Source: retired routes `/concepts/command-center`, `/concepts/installer-profile`, `/installer-ops`, `/open-balances`, `/work-tomorrow`, `/api/documents/packet-qa`, `/api/work-orders/work-list`; historical cleanup scripts under `scripts`.
- Change: Audited current source, scripts, package scripts, README/runbook docs, and launch verifier references for deleted launch-era routes and historical one-off scripts. Retired compatibility paths now only appear in the intentional redirect map, launch route verifier, and historical punch-list notes; deleted historical script names have no live references.
- Verified: `rg` reference audit, `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and `npm.cmd run launch:check` passed.

### Installer pay print/export display audit
- Source: `/installer-pay`, review table, printable weekly bill, Xero line copy, `src/app/installer-pay/page.tsx`, `src/lib/installer-pay-page-helpers.ts`, `src/components/installer-pay-review-table.tsx`.
- Change: Audited installer pay display/export paths for PO/work-order-centered output. Review rows lead with `getInstallerPayWorkOrderNumber` and keep parent Job # secondary; printable weekly bills group by customer, Job #, PO/work-order, location, and date; Xero descriptions use `Labor - {PO/work-order}`, Job #, customer, and tight pay-line summaries with optional line/pay notes. Saved snapshots come from the same bill-line helper, so reload/export does not fall back to giant concatenated job notes.
- Verified: `rg` reference audit, `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and `npm.cmd run launch:check` passed.

### Jobs awaiting-material date flow
- Source: `/jobs`, `src/app/jobs/page.tsx`, `src/components/jobs-page-modals.tsx`.
- Change: The Jobs queue keeps Awaiting Material as a stable work queue, and the Receive Material shortcut now asks for a received or expected date. Today or earlier moves the work toward scheduling; a future date writes the material line date and keeps the PO in Awaiting Material until that date becomes current.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Sales material attachment guard
- Source: `/sales`, `src/app/sales/page.tsx`, `src/components/sales-quote-line-editor-sections.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Quote material lines now require an existing labor/work-order group before saving. Material-only quote groups are no longer offered as attachment targets, and the editor disables product entry until a labor/install line exists. This keeps material tied to the PO/work order it will print on instead of silently creating loose material groups.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 605 checks / 0 warnings / 0 failures passed.

### Calls follow-up action wording
- Source: `/calls?tab=followups`, `src/components/calls-detail-panel.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Confirmed the ambiguous old `Done` follow-up action has been replaced by `Clear From Calls`, which only clears the follow-up queue item and leaves the lead, quote, or job unchanged. The authenticated browser pass now opens the Follow-Ups tab directly and fails if a bare `Done` action returns.
- Verified: Authenticated browser click-through with 45 pages / 613 checks / 0 warnings / 0 failures passed.

### Lost quote recovery coverage
- Source: `/sales?filter=Lost`, `/sales?leadId=...&workspace=quote`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Lost quotes remain out of the active pipeline but are reachable through the Lost queue. If a real lost quote exists, the authenticated browser pass opens the lost quote workspace and verifies the Lost status plus the Reopen Quote recovery action without changing data.
- Verified: Authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Sales quote expiration helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved expired-quote detection and expired-quote activity row construction out of the oversized Sales route. The route still owns the Supabase updates/cancelations, while the helper owns the quote-line counting and launch-facing expiration activity payload.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures passed.

### Address autocomplete key hardening
- Source: `/api/address-autocomplete`, `src/app/api/address-autocomplete/route.ts`, `README.md`.
- Change: Address autocomplete remains Google Places-backed through the authenticated server route. The route no longer accepts a `NEXT_PUBLIC_` Google key fallback, matching the launch docs and keeping the Places key server-only. Without a server key, address fields remain manual entry instead of pretending customer-history autofill is geocoding.
- Verified: `npm.cmd run launch:check` and `git diff --check` passed.

### Financials import helper cleanup
- Source: `/financials`, `src/app/financials/page.tsx`, `src/lib/financials-page-helpers.ts`.
- Change: Moved Xero import preview/result message builders and the missing-upsert-constraint detector out of the Financials route. The route still owns CSV reading, Supabase writes, and import flow control, but no longer carries those long display/plumbing strings inline.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, `npm.cmd run launch:check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Financials related-context helper cleanup
- Source: `/financials`, `src/app/financials/page.tsx`, `src/lib/financials-page-helpers.ts`.
- Change: Moved open-invoice reference grouping and financial-row related-context attachment into the Financials helper layer. The route still owns the Supabase reads and error handling; the helper owns shaping job summaries and open invoice references onto rows.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check` passed.

### New Job handoff checklist helper cleanup
- Source: `/jobs/new?salesLeadId=...`, `src/app/jobs/new/page.tsx`, `src/lib/new-job-page-helpers.ts`.
- Change: Moved the Sales-to-Job handoff readiness checklist builder into the New Job helper layer. The route still owns customer/lead loading, prefill state, and job creation/copy mutations; the helper owns the launch-facing readiness rows.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check` passed.

### Installer pay schema helper cleanup
- Source: `/installer-pay`, `src/app/installer-pay/page.tsx`, `src/lib/installer-pay.ts`.
- Change: Moved installer-pay line-snapshot schema fallback helpers into the shared installer-pay library. The route keeps the pay review/export mutations; the library now owns detection/stripping of optional pay-line fields when older schemas are encountered.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Reports rolling date window
- Source: `/reports`, `src/app/reports/page.tsx`, `src/lib/reports-page-helpers.ts`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Reports now default to a rolling 45-day operational window instead of the current calendar month. This keeps May work-order rows and selected PO/work-order links visible when the app is opened on June 1 or another new-month boundary.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Calls queue helper cleanup
- Source: `/calls`, `src/app/calls/page.tsx`, `src/lib/calls-page-helpers.ts`.
- Change: Moved Calls queue sorting, closeout follow-up row construction, dismissed/snoozed filtering, default selection, and selected-detail derivation out of the Calls route. The route still owns data loading, Supabase writes, and workflow mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Installer Pay derivation cleanup
- Source: `/installer-pay`, `src/app/installer-pay/page.tsx`, `src/lib/installer-pay-page-helpers.ts`.
- Change: Moved installer pay suggestion maps, group summaries, selected installer group lookup, weekly team summary, page summary metrics, and export/approval confirmation review derivation into the installer-pay helper layer. The route still owns load/save/export/reopen mutations and status payload writes.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Dispatch grouping cleanup
- Source: `/dispatch`, `src/app/dispatch/page.tsx`, `src/lib/dispatch-page-helpers.ts`.
- Change: Moved installer job counts, ready-for-dispatch evaluation, and installer route grouping into the dispatch helper layer. Dispatch still owns route edits, packet preview, email/dispatch confirmations, and reset mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Jobs customer-contact helper cleanup
- Source: `/jobs`, `src/app/jobs/page.tsx`, `src/lib/jobs-page-helpers.ts`.
- Change: Moved primary customer-contact map/build enrichment out of the Jobs route. The route still owns the customer-contact query, job load, and quick actions; the helper owns applying the selected primary contact name into list rows.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Documents selection helper cleanup
- Source: `/documents`, `src/app/documents/page.tsx`, `src/lib/documents-page-helpers.ts`.
- Change: Moved document folder metadata, pagination, focused library document lookup, selected office-file lookup, and selected job-document lookup into the Documents helper layer. The route still owns storage/API loading, upload, delete, and open actions.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Installer profile recent pay rows
- Source: `/installers/[id]?tab=financials`, `src/components/installer-financials-panel.tsx`.
- Change: Recent Pay Rows now mirrors the installer-pay bill vocabulary: each row shows the work order/customer/date, compact pay lines with qty/rate/amount, status, and row total. Historical rows without stored line snapshots show a short rebuild prompt instead of a long imported description blob.
- Change: Moved the recent-pay display-line fallback into `src/lib/installer-detail-page-helpers.ts` so the profile panel shares the same pay-line snapshot rules as weekly bill printing.
- Change: Strengthened the shared installer-pay snapshot guard so older exported rows with bundled work-order descriptions in the work/detail/note fields are treated as stale snapshots across Recent Pay Rows and printable weekly bills.
- Change: Expanded authenticated browser coverage to open a real installer profile, financial tab, and documents tab; the verifier now checks the Recent Pay Rows headers and installer profile launch cards. Installer tab and weekly bill actions now use target-specific accessible labels.
- Verified: Authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures, `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check` passed.

### Dispatch packet email clarity
- Source: `/dispatch`, `src/components/dispatch-route-details-panel.tsx`, `src/components/dispatch-modals.tsx`, `/api/work-orders/batch-packets/email`.
- Change: Confirmed the packet email action is a real Resend-backed workflow that validates packet readiness, generates one combined packet PDF, and sends from `PACKET_EMAIL_FROM`. The route action now has explicit title/ARIA copy, and the confirmation modal already shows sender/provider readiness before sending.
- Change: Moved packet-email runtime response normalization/error shaping into `src/lib/dispatch-page-helpers.ts` so the Dispatch route keeps the fetch/send flow without carrying local display plumbing.
- Verified: `npm.cmd run lint`, `git diff --check`, and authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures passed.

### Installer profile helper cleanup
- Source: `/installers/[id]`, `src/app/installers/[id]/page.tsx`, `src/lib/installer-detail-page-helpers.ts`.
- Change: Moved the Certifications / Docs, Compliance / Setup, and Current Workload card derivation out of the installer route into focused helpers. This keeps the launch-facing profile display unchanged while trimming route-local business/display logic.
- Verified: `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check` passed.

### Sales quote work-group utility cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-quote-work-groups.ts`.
- Change: Moved durable quote work-group id helpers and schema fallback payload cleanup out of the oversized Sales route and into a focused Sales quote work-group module. This keeps quote material/PO attachment behavior unchanged while removing route-local schema plumbing.
- Verified: `npm.cmd run lint`.

### Sales material work-group option cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved the material-line-to-work-order option builder out of the Sales route. The route still owns state and save mutations, while quote work-group labels, quantities, units, and PO preview labels are now built in the quote helper layer.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check` passed.

### Job PO status lookup cleanup
- Source: `/jobs/[id]`, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Centralized PO record, material-section, and work-order status lookups used by the Job Workspace. The route still owns all PO actions and mutations, but repeated render-local lookup logic now lives with the PO/work-order helper model.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check` passed.

### Schedule workspace header split
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`, `src/components/schedule-workspace-header.tsx`.
- Change: Moved the compact Schedule header and Work/CPT/HSF metric chips into a focused component module while preserving the existing `schedule-page-ui` export surface. This keeps the visible schedule polish guarded and trims the largest shared Schedule UI file.
- Verified: `npm.cmd run lint`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, `npm.cmd run launch:check`, and `git diff --check` passed.

### Schedule sidebar split
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`, `src/components/schedule-sidebar.tsx`.
- Change: Moved the compact month picker, schedule mode selector, legend, and agenda launcher into a focused sidebar component while preserving the same route/component import path through `schedule-page-ui`.
- Verified: `npm.cmd run lint`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, `npm.cmd run launch:check`, and `git diff --check` passed.

### Job work-order modal split
- Source: `/jobs/[id]`, `src/components/job-workspace-modals.tsx`, `src/components/job-work-order-modals.tsx`.
- Change: Moved the active Work Order line editor and PO schedule dialogs into a focused work-order modal module, while preserving the existing Jobs page import path through a re-export. This trims the oversized modal file without moving any save/delete/schedule mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures passed.

### Job overview PO click-through
- Source: `/jobs/[id]`, overview Work Order Snapshot, `src/app/jobs/[id]/page.tsx`, `src/components/job-workspace-ui.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Overview work-order rows now open the PO / Work Orders tab and immediately surface the selected PO detail/actions dialog, so the snapshot is a real operational entry point instead of a dead reference row.
- Verified: `npm.cmd run lint`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `npm.cmd run launch:check` all passed.

### Sales quote workspace line actions
- Source: `/sales?leadId=...&workspace=quote`, Sales quote line tables, quote-line editor, and quote sidebar.
- Change: Quote lines now have an explicit contextual Remove action wired to the existing confirmation/recovery flow, material copy now says Material Line and Product / Style / Color, and the right-side quote lifecycle panel is a compact current-stage card with a hoverable progress strip instead of a cramped mini timeline.
- Verified: `npm.cmd run lint` passed and authenticated browser click-through passed with 41 pages, 530 checks, 0 warnings, and 0 failures.

### Customer job PO truthfulness
- Source: `/customers/[id]`, customer job/work-order rows, `src/lib/customer-detail-page-helpers.ts`.
- Change: Customer job cards no longer synthesize a fake PO/work-order row from the parent job when `job_pos` is empty. They show `Needs PO setup` and link to the job's PO / Work Orders tab so missing operational rows are corrected intentionally.
- Verified: `npm.cmd run lint` passed.

### Customer-to-PO navigation cleanup
- Source: `/customers/[id]`, `/purchase-orders`, `/jobs/[id]?tab=workorders&po=...`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Customer job cards now label parent records as project jobs, keep customer email as one top-level repair action, and open PO rows into the job workspace with the selected PO preserved in the URL. The hidden PO index now does the same: PO links target the selected work order, while parent job links open the project job.
- Change: Strengthened the launch test-user password generator to satisfy Supabase mixed-character password rules, and labeled the job Documents upload action as `Upload job document`.
- Verified: Authenticated browser click-through now covers 38 pages, 352 checks, 0 warnings, and 0 failures, including PO-context assertions for the selected work order and PO index links.

### Reports PO-row cleanup
- Source: `/reports`, report exports, `scripts/verify-launch-clickthrough.mjs`.
- Change: Removed the duplicate generic `Open Job` report action column. Work-order numbers now open the selected PO/work-order context, while project job numbers open the parent job. Export headers say Project Job for the parent container.
- Verified: Authenticated browser click-through passed with 38 pages, 352 checks, 0 warnings, and 0 failures; report action inventory now shows target-specific work-order/project-job links.

### Launch action inventory cleanup
- Source: command center quick actions, Sales quote workspace actions, Jobs/Closeout rows, Schedule day controls, Admin user actions, and `scripts/verify-launch-clickthrough.mjs`.
- Change: Removed adjacent duplicate actions where the row itself already opens the target, clarified approval/financial labels, and added target-specific labels for compact controls.
- Verified: Authenticated browser click-through passed with 38 pages, 352 checks, 0 warnings, and 0 failures; duplicate action-label inventory reports no remaining duplicate action labels.

### Sales intake component extraction
- Source: `/sales`, `src/components/sales-lead-intake-modal.tsx`.
- Change: Moved the New Lead/New Quote intake modal out of the oversized Sales route while keeping customer matching, quote intake, and save mutations owned by the route.
- Verified: `npm.cmd run launch:check` passed, then authenticated browser click-through passed with 38 pages, 352 checks, 0 warnings, and 0 failures.

### Job financial modal cleanup
- Source: `/jobs/[id]?tab=financials`, `src/components/job-financial-modals.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Removed a dead Job Financials detail modal state that no active button could open, extracted the live job-value adjustment modal, and added browser coverage that clicks Create Invoice and confirms the modal opens.
- Verified: `npm.cmd run launch:check` passed, authenticated browser click-through passed with 38 pages, 354 checks, 0 warnings, and 0 failures, duplicate action-label inventory is clean, and `git diff --check` passed.

### Job Add PO modal extraction
- Source: `/jobs/[id]?tab=workorders&po=...`, `src/components/job-po-modals.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved the active Add PO modal out of the oversized Job Workspace route while keeping PO creation logic in the route. The browser verifier now clicks Create PO, confirms the Add PO dialog opens, and closes it without creating a PO.
- Verified: `npm.cmd run launch:check` passed, authenticated browser click-through passed with 38 pages, 356 checks, 0 warnings, and 0 failures, duplicate action-label inventory is clean, and `git diff --check` passed.

### Job Workspace modal extraction
- Source: `/jobs/[id]`, `src/app/jobs/[id]/page.tsx`, `src/components/job-workspace-modals.tsx`.
- Change: Moved the installer-notes, PO schedule, quick edit, closeout, document-delete, dispatch-reset, material editor, saved-materials picker, and work-order line editor modals out of the Job Workspace route while keeping save/schedule/material/closeout mutations in the route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` passed after each extraction.

### Service PO action restored
- Source: `/jobs/[id]?tab=workorders&po=...`, `src/components/job-po-modals.tsx`, `src/components/job-workspace-ui.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Restored an explicit Create Service PO action on the PO/work-order panel, moved the service PO modal into the PO modal component file, and kept the create mutation in the route. Service creation is now an intentional work-order action instead of dead hidden modal code.
- Verified: `npm.cmd run launch:check` passed, authenticated browser click-through passed with 38 pages, 358 checks, 0 warnings, and 0 failures, including Create PO, Create Service PO, and Create Invoice modal-open checks; duplicate action-label inventory is clean and `git diff --check` passed.

### Accessible action-label cleanup
- Source: queue filters, Calls tabs, Reports library, Documents folders, Jobs filters, PO/Work Orders summary cards, and Schedule day headers.
- Change: Added explicit action labels so compact count chips and day buttons read as clear actions instead of mashed text such as `Open Jobs3` or `Follow-Ups11`.
- Verified: Authenticated launch browser click-through passed with 19 pages, 119 checks, 0 warnings, and 0 failures; follow-up action-label scan found no remaining letter+digit mashed labels. `npm.cmd run launch:check` also passes.

### Customer/job/PO browser coverage
- Source: `scripts/verify-launch-clickthrough.mjs`, `/customers/[id]`, `/jobs/[id]`, `src/components/job-workspace-ui.tsx`, `src/components/customer-detail-ui.tsx`.
- Change: The authenticated browser pass now chooses a real PO-backed job and customer from Supabase, then verifies the customer workspace plus every job workspace tab URL. Cleaned the customer pulse cards, customer work-order links, job header customer tile, material-line buttons, and schedule cards so their action labels are readable.
- Verified: Expanded authenticated browser click-through now covers 28 pages, 237 checks, 0 warnings, and 0 failures; follow-up action-label scan found no remaining letter+digit mashed labels.

### Sales/quote browser coverage
- Source: `scripts/verify-launch-clickthrough.mjs`, `/sales?leadId=...`, `src/app/sales/page.tsx`, `src/components/sales-page-ui.tsx`.
- Change: The authenticated browser pass now chooses a real quote-backed lead from Supabase and verifies the canonical quote workspace plus quote documents/handoff deep links. Quote workspace tabs now expose clear Open/Showing labels, duplicate `Edit Lines` actions were split into `Edit Quote Lines` and `Edit Line Items`, and quote total/readiness controls have readable action labels.
- Verified: Expanded authenticated browser click-through now covers 32 pages, 305 checks, 0 warnings, and 0 failures. `npm.cmd run launch:check` and `git diff --check` passed afterward.

### Sales pipeline workspace extraction
- Source: `/sales?leadId=...&workspace=pipeline`, `src/app/sales/page.tsx`, `src/components/sales-lead-pipeline-modal.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved the active pipeline/readiness modal out of the oversized Sales route while keeping data decisions and mutations in the route. The browser verifier now deep-links into the pipeline workspace and confirms conversion readiness is visible.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 450 checks / 0 warnings / 0 failures, and `git diff --check` all passed.

### Sales review modal extraction
- Source: `/sales`, `src/app/sales/page.tsx`, `src/components/sales-lead-review-modals.tsx`.
- Change: Moved the customer-creation and lead-stage review dialogs out of the Sales route while preserving duplicate-customer review, blockers, warnings, repair actions, and the route-owned mutations.
- Verified: `npm.cmd run lint` and `npm.cmd run build` passed after extraction.

### Sales confirmation modal extraction
- Source: `/sales`, `src/app/sales/page.tsx`, `src/components/sales-confirmation-modals.tsx`.
- Change: Moved quote-line delete, pricing-rule deactivate, and appointment-cancel confirmations out of the Sales route while keeping the destructive mutations in the route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` passed after extraction.

### Installer linked-work modal extraction
- Source: `/installers/[id]`, `src/app/installers/[id]/page.tsx`, `src/components/installer-linked-work-modal.tsx`.
- Change: Moved the installer linked-work modal out of the profile route while preserving route-owned filters, limit state, and job/pay navigation.
- Verified: `npm.cmd run lint` and `npm.cmd run build` passed after extraction.

### Installer confirmation modal extraction
- Source: `/installers/[id]`, `src/app/installers/[id]/page.tsx`, `src/components/installer-confirmation-modals.tsx`.
- Change: Moved reopen-week, delete-installer, and delete-document confirmations out of the installer profile route while preserving route-owned mutations.
- Verified: `npm.cmd run lint` and `npm.cmd run build` passed after extraction.

### Generic row-action cleanup
- Source: Admin users, Financials open balances, Customers detail, Jobs lists/workspace, Schedule header, Installer Pay review, and PO/work-order rows.
- Change: Replaced generic accessible actions like `Open`, `Edit`, `Delete`, `Save`, `Review`, and duplicate `Schedule` with target-specific labels such as `Open customer account for ...`, `Edit job value`, `Delete 413...`, `Schedule 413...`, and `Review payroll for ...`.
- Verified: Authenticated browser click-through still covers 32 pages, 305 checks, 0 warnings, and 0 failures. Follow-up action inventory now leaves only global chrome labels such as Back, Refresh, Close, and the left-nav Schedule. `npm.cmd run launch:check` and `git diff --check` passed afterward.

### Quick-add target coverage
- Source: `scripts/verify-launch-clickthrough.mjs`, global `+ New` menu destinations.
- Change: Added authenticated browser coverage for `/sales?newLead=1`, `/sales?newQuote=1`, `/customers/new`, `/jobs/new`, and `/installers/new` so the verifier opens the create/intake surfaces directly, not just their menu hrefs.
- Verified: Authenticated browser click-through now covers 37 pages, 335 checks, 0 warnings, and 0 failures. `npm.cmd run launch:check` and `git diff --check` passed afterward.

### Route tree cleanup
- Source: `/installer-ops`, `/work-tomorrow`, `/open-balances`, launch route map, retired route audit.
- Change: Collapsed `/installer-ops`, `/work-tomorrow`, and `/open-balances` into canonical redirects so old compatibility URLs no longer maintain duplicate UI trees.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and route health for `/installer-ops`, `/work-tomorrow`, and `/open-balances` returned 200.
- Change: Deleted retired route entries for `/concepts/command-center`, `/concepts/installer-profile`, `/inventory`, `/suppliers`, and `/job-templates` after explicit approval.
- Verified: Retired routes now return 404, and active launch/compatibility routes still return 200.

### QA seed verifier
- Source: `scripts/verify-qa-workflow-jobs.mjs`.
- Change: Treats a cleaned production state with no QA seed rows as `not_seeded` instead of a failure; `--require-seed` still enforces seeded fixture validation.
- Verified: `node scripts\verify-qa-workflow-jobs.mjs` returns exit 0 with schema capabilities present and no QA seed records.

### Admin and exports check
- Source: `/admin`, app shell quick-add, export verification scripts.
- Change: Confirmed Admin activity timestamps load from Supabase auth `last_sign_in_at` / confirmation times, Admin Refresh reloads the team API, and global quick-add includes New Quote at `/sales?newQuote=1`.
- Verified: `node scripts\verify-local-export-files.mjs` read back generated financial, work-order, and installer-pay CSVs.

### Static action audit
- Source: launch app and shared components.
- Change: Checked visible action markup for missing button types, empty hrefs, javascript hrefs, and no-op click handlers.
- Verified: Active launch code is clean; no retired concept hash links remain in source.

### Documents copy cleanup
- Source: `/documents`, `src/lib/document-center.ts`.
- Change: Removed unused packet metadata and stripped visible storage/API wording from the document library; raw storage paths no longer show in the main document rows.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `git diff --check`, and static search for old API/storage copy.

### Internal wording cleanup
- Source: Job PO generation, Sales quote handoff, Installer Pay rates.
- Change: Replaced visible/audit-facing “seed” wording with generated/add wording so normal portal actions do not read like test tooling.
- Verified: Static search leaves only internal parser/filter variables and QA-note stripping patterns.

### Setup message cleanup
- Source: Sales, Jobs, Financials, shared optional-data helpers.
- Change: Replaced user-visible SQL/Supabase setup instructions with owner/admin setup language.
- Verified: Static search no longer finds `Apply database/...`, release SQL, or PO schema instructions in client UI.

### QA endpoint removal
- Source: `/api/documents/packet-qa`, document-center QA types.
- Change: Removed the unused packet QA API route and its only type exports so launch runtime no longer exposes an uncalled QA/storage-check endpoint.
- Verified: Static search finds no remaining `packet-qa` / `PacketQa` references, build route count dropped by one, and `/api/documents/packet-qa` now returns 404.

### Unused work-list API removal
- Source: `/api/work-orders/work-list`.
- Change: Removed the uncalled work-list PDF endpoint; launch Dispatch uses the batch work-order and installer-packet APIs instead.
- Verified: Static search finds no remaining `/api/work-orders/work-list` references, build route count dropped by one, and `/api/work-orders/work-list` now returns 404.

### Deep code hygiene pass
- Source: `/sales`, `/schedule`, `/jobs`, portal route options, shared financial fallback helpers.
- Change: Split the oversized Sales page into shared helper/UI modules, removed a hidden duplicate Schedule header, renamed Jobs "archive" queue internals to history queue language, and renamed live financial fallback rows from legacy wording to snapshot wording.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check` passed after the Sales split and portal route repair. Current follow-up lint after Schedule/Jobs/customer-financial cleanup is clean.

### Portal launch routes
- Source: portal start-page options, Documents packet actions, AppShell hidden nav, installer pay rates links.
- Change: Start-page options now use `/dispatch` and `/installers` instead of old implementation routes. Retired start-page values normalize to their launch destinations for compatibility. Dispatch code now lives under `/dispatch`; `/work-tomorrow` is only a compatibility shim.
- Verified: Core route health returned 200 for launch routes on `localhost:3002`; static button/link audit found no missing button types, empty click handlers, hash links, or javascript links.

### Preview-first document actions
- Source: `/jobs/[id]`, `/dispatch`, `/reports`.
- Change: PO/work-order and packet actions now use Preview/PDF language instead of implying immediate printing. Per-PO actions read as Work Order PDF and Installer Packet.
- Verified: Static label sweep no longer finds old Print Work Order / Print Packet / Print WO labels in launch UI code.

### Launch hardening sweep
- Source: Core routes `/`, `/sales`, `/customers`, `/calls`, `/schedule`, `/dispatch`, `/jobs`, `/documents`, `/installers`, `/installer-pay`, `/financials`, `/reports`, `/admin`.
- Change: Browser route scan confirmed no console errors, no unnamed visible buttons/links, and no empty action targets on the main launch surfaces.
- Verified: Browser click-through on quick-add New Quote, quote preview, schedule card detail, material receive confirmation, job quantity edit modal, job PO print actions, report PDF preview, Documents Waivers folder, Financials installer-bill filters, and Admin refresh.

### Installer bill print grouping
- Source: `/installer-pay?periodEnd=...&view=all`.
- Change: Printable weekly bills group payable work under customer/work-order headers, merge duplicate source rows into one printed work order, and label the summary as Work Orders instead of Jobs.
- Verified: Browser check opened the printable preview first and confirmed one work-order header with payable line items underneath.

### Calls contact field readability
- Source: `/calls`.
- Change: Contact cells now stack phone and email as field values instead of rendering one long slash-separated field.
- Verified: Browser check confirmed separate phone and email rows in the Jobs to Schedule table.

### Financials filter accessibility
- Source: `/financials`, installer bills section.
- Change: Installer bill search/status/year controls now expose stable labels for accessibility and browser testing.
- Verified: Browser check selected All history through the labeled status filter.

### Financials balance modal extraction
- Source: `/financials`, `src/app/financials/page.tsx`, `src/components/financials-balance-modals.tsx`.
- Change: Moved the balance queue and manual balance adjustment dialogs out of the Financials route while keeping filters, invoice snapshot/history persistence, and Xero import state in the route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Sales pipeline signal chips
- Source: `/sales`
- Change: `PACKET DOCS` / `NO JOB` restyled as quieter sentence-case signal chips.
- Verified: Browser check, lint, build, diff check.

### Installer pay line display
- Source: `/installer-pay`
- Change: Installer bill rows now separate payable line work, qty/rate, amount, and adjustment note. Internal seed/line-detail noise is stripped from pay line labels.
- Verified: Browser check, lint, build, diff check.

### Print pop-up blocker
- Source: Installer pay, reports, quote preview, installer profile weekly bill print.
- Change: Added shared in-page print-frame helper instead of pop-up-based printing.
- Follow-up: Converted print buttons to preview-first with an explicit Print / Save PDF action.

### Installer pay print flow
- Source: `/installer-pay`
- Change: Print Bill now opens an in-page printable preview first. It does not immediately execute print.
- Verified: Browser check opened and closed the preview without sending a print.

### Financials installer bills structure
- Source: `/financials`, `#installer-bills`
- Change: Installer bills are grouped by week first, with installer bills summarized inside each week. Primary filter defaults to Active bills; All history remains available for audit/history lookup.
- Verified: Browser check confirmed Weekly pay review, Active bills, All history, and Open week.
- Follow-up: Extracted the weekly installer-bills section into `src/components/financials-installer-bills-section.tsx` so `/financials` keeps data loading/import state while the launch-facing bill review UI lives in a focused component.
- Verified: `npm.cmd run lint` and `npm.cmd run build` passed after extraction.

### Waiver report
- Source: `/reports?report=waivers`
- Change: Reframed as Closeout Follow-up instead of Waiver history/reporting.
- Verified: Browser check confirmed the old waiver-history copy is gone.

### Xero financial import
- Source: `/financials`, `#xero-sync`
- Change: Import is financial-record-only for launch. It imports matched invoice/balance records, links to existing jobs when a conservative match exists, and holds unmatched rows for review. It no longer creates customers, creates jobs, rewrites jobs, or repairs old imported jobs.
- Verified: Browser check confirmed Financial Import copy and no old import/repair job copy.
- Follow-up: Extracted the financial import surface into `src/components/financial-import-section.tsx` so parsing/import mutations stay in `/financials` while the launch-facing financial-record-only workflow is isolated.
- Verified: `npm.cmd run lint` and `npm.cmd run build` passed after extraction.

### Waiver documents in Documents
- Source: `/documents`, job closeout waiver upload.
- Change: Added a dedicated Waivers folder in Documents for signed waiver lookup. Reports stays focused on closeout follow-up gaps instead of becoming waiver history.
- Verified: Browser check confirmed the Waivers folder and empty state.

### Material receive action
- Source: `/jobs?view=awaiting-material`
- Change: Awaiting-material rows expose a Receive action that opens a confirmation modal and marks material received only after confirmation.
- Verified: Browser check confirmed Receive actions on awaiting-material rows.

### Installer pay history and print preview
- Source: `/financials`, `/installer-pay?periodEnd=...&view=all`
- Change: Financials opens historical pay weeks in all-row view so exported weekly bills remain inspectable. Exported groups read as exported instead of active weekly bills, and Print Bill opens the in-page preview first.
- Verified: Browser check confirmed exported week review and Printable Preview with explicit Print / Save PDF.

### Quote line supporting text
- Source: `/sales`, quote workspace and quote preview.
- Change: Quote line supporting text strips QA/internal note fragments from visible line detail while preserving structured scope/source/padding data.
- Verified: Browser check confirmed quote line rows show clean scope details and customer quote preview contains no QA seed/internal markers.

### Job Workspace code prune
- Source: `/jobs/[id]`.
- Change: Removed the unlinked `legacyWorkspace` and compact workspace render branches from the active Job Workspace page, then removed the unused symbols they left behind.
- Verified: `npm.cmd run lint` returns clean with no warnings.

### Runtime fallback naming
- Source: `/jobs/[id]`, shared operational workspace helpers.
- Change: Renamed old “legacy” helper/cleanup labels that were actually live fallback behavior, so future maintenance reads as fallback/stale-data handling rather than hidden old UI.
- Verified: `npm.cmd run lint` returns clean with no warnings.

### Clean-code route and naming pass
- Source: route tree, PO/work-order helpers, Sales/Jobs setup messages.
- Change: Removed empty route/API directory shells left behind by retired pages, renamed live PO generation from seed language to candidate language, and replaced launch-facing SQL/database setup copy with owner/admin readiness copy.
- Verified: Static source scans found no runtime TODO/mock/concept stubs, no orphaned component/lib files, no source links to retired routes, and `npm.cmd run lint` passed.

### Launch action audit
- Source: `src/app`, `src/components`, `scripts/audit-launch-actions.mjs`.
- Change: Added a reusable static audit for accidental form-submit buttons, empty click handlers, and bad link targets. Removed the duplicate nested `scripts/scripts` copies that were identical to top-level scripts and had no references.
- Verified: `node scripts\audit-launch-actions.mjs` reports no findings.

### Launch route/file inventory audit
- Source: `scripts/verify-launch-routes.mjs`, `package.json`.
- Change: Extended route verification so it checks both HTTP behavior and filesystem inventory for unexpected `page.tsx` / API route files. Added `npm run launch:check` as the one-command launch verification suite.
- Verified: `npm.cmd run launch:check` passes with no route failures, no unexpected page/API files, export CSVs readable, and QA workflow seed data absent.

### Job Workspace component extraction
- Source: `/jobs/[id]`, `src/components/job-history-panel.tsx`, `src/components/job-workspace-ui.tsx`, `src/lib/job-material-editor.ts`, `src/lib/job-financial-invoices.ts`.
- Change: Moved compact job history grouping, shared job-workspace UI atoms, material-line editor helpers, and manual invoice helpers out of the oversized Job Workspace page.
- Verified: `npm.cmd run launch:check` and `git diff --check` pass.

### Financials installer-bill helper extraction
- Source: `/financials`, `src/lib/installer-bill-groups.ts`.
- Change: Moved installer-bill week grouping, status rollups, search text, work-order matching, and compact week date formatting out of the Financials page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Financials import naming cleanup
- Source: `/financials`.
- Change: Renamed internal Xero import `Seed` types to import-candidate terminology so production import code no longer reads like fixture setup.
- Verified: `npm.cmd run lint` passes; runtime `seed` source hits are now limited to quote-preview QA marker stripping.

### Financials import model extraction
- Source: `/financials`, `src/lib/xero-financial-import-types.ts`.
- Change: Moved Xero financial import preview/payload/job-match type definitions out of the Financials page into a dedicated import model module, creating a cleaner boundary for the next parser/matcher extraction.
- Verified: `npm.cmd run launch:check` and `git diff --check` pass after the type extraction.

### Financials import parser extraction
- Source: `/financials`, `src/lib/xero-financial-import-parser.ts`, `src/lib/xero-financial-import.ts`.
- Change: Moved CSV parsing, Xero match normalization, quantity/date/money parsing, line classification, preview grouping, payload building, and job-match helpers out of the Financials page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Schedule helper extraction
- Source: `/schedule`, `src/lib/schedule-page-helpers.ts`.
- Change: Moved schedule date math, calendar formatting, lane layout, issue filters, production totals, and schedule card labeling out of the Schedule page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Installer Pay helper extraction
- Source: `/installer-pay`, `src/lib/installer-pay-page-helpers.ts`.
- Change: Moved installer pay rate matching, weekly period helpers, bill scope lines, repair checks, group summaries, and print escaping out of the Installer Pay page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Reports helper extraction
- Source: `/reports`, `src/lib/reports-page-helpers.ts`.
- Change: Moved report row models, filters, date/money formatting, printable report generation, work-order labels, production quantity helpers, and derived report rows out of the Reports page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Job Workspace helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved job workspace types, tab/focus routing, PO/work-order constants, material/service option lists, and date/document helper functions out of the Job detail page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Calls helper extraction
- Source: `/calls`, `src/lib/calls-page-helpers.ts`.
- Change: Moved calls queue types, follow-up due labels, schedule/closeout job classification, service-PO scheduling helpers, and closeout event builders out of the Calls page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Dispatch helper extraction
- Source: `/dispatch`, `src/lib/dispatch-page-helpers.ts`.
- Change: Moved dispatch job types, query selects, arrival-window options, route key generation, next business date logic, installer grouping keys, and dispatch timestamp formatting out of the Dispatch page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Financials display helper extraction
- Source: `/financials`, `src/lib/financials-page-helpers.ts`.
- Change: Moved financial row/customer types, balance summary defaults, invoice filter options, collection labels, bundled invoice parsing, customer job rollups, and manual balance adjustment text out of the Financials page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Jobs list helper extraction
- Source: `/jobs`, `src/lib/jobs-page-helpers.ts`.
- Change: Moved jobs list row types, quick-action/sort options, date/quantity draft helpers, customer/location helpers, next-action labels, and sort comparison out of the Jobs page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Sales quote workspace UI extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved reusable quote summary metrics, quote status timeline, compact quote-lines table, readiness/handoff/next-action panels, and quote workspace vocabulary out of the Sales page while keeping quote editing actions wired from the page.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Job workspace UI shell extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`.
- Change: Moved the job workspace shell panel, fact rows, checklist rows, PO status labels, and PO status badge classes out of the Job Detail route and fixed a malformed import boundary in the route file.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Financial import preview extraction
- Source: `/financials`, `src/components/xero-financial-import-preview.tsx`.
- Change: Moved Xero financial import impact cards, matched/review preview rows, invoice summary formatting, and import gap lists out of the Financials route.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Schedule modal UI extraction
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`.
- Change: Moved the day agenda modal, installer assignment modal, and compact schedule header metric into a schedule UI component file while keeping schedule loading and selection state in the route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Schedule selection panel extraction
- Source: `/schedule`, `src/app/schedule/page.tsx`, `src/components/schedule-page-ui.tsx`.
- Change: Moved the selected work/day summary side panel out of the Schedule route while keeping date changes and installer assignment actions in the route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Installer pay bill print extraction
- Source: `/installer-pay`, `src/lib/installer-pay-page-helpers.ts`.
- Change: Moved printable weekly installer bill HTML generation out of the Installer Pay route so the page only opens the preview/print surface and the helper owns grouped job/pay-line output.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Financials UI component extraction
- Source: `/financials`, `src/components/financials-page-ui.tsx`.
- Change: Moved financial field labels, job-count links, status badges, signal chips, readouts, simple metrics, and mini bars out of the Financials route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Customer detail UI component extraction
- Source: `/customers/[id]`, `src/components/customer-detail-ui.tsx`.
- Change: Moved customer detail mini metrics, form field labels, and customer document email checklist rows out of the Customer Detail route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Installer detail UI component extraction
- Source: `/installers/[id]`, `src/components/installer-detail-ui.tsx`.
- Change: Moved installer tab pills, profile field styling, info tiles, linked-work filter cards, document checklist rows, installer detail cards, and performance metrics out of the Installer Detail route while leaving authenticated photo/document behavior in the route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Installer detail helper extraction
- Source: `/installers/[id]`, `src/lib/installer-detail-page-helpers.ts`.
- Change: Moved installer document parsing, profile route parsing, linked-work formatting, and installer-pay week/print helper functions out of the Installer Detail route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Calls queue UI extraction
- Source: `/calls`, `src/components/calls-page-ui.tsx`.
- Change: Moved the calls detail panel and the schedule, follow-up, and closeout queue tables out of the Calls route. The route now keeps data loading, mutations, modal state, and queue filtering.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Calls workflow modal extraction
- Source: `/calls`, `src/app/calls/page.tsx`, `src/components/calls-workflow-modals.tsx`.
- Change: Moved schedule, customer-survey, and waiver workflow modals out of the Calls route while keeping schedule/save/upload mutations in the route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Dispatch modal UI extraction
- Source: `/dispatch`, `src/components/dispatch-page-ui.tsx`.
- Change: Moved dispatch confirmation, dispatch status reset, and dispatch count-card UI out of the Dispatch route while keeping packet generation, email, and dispatch mutations in the route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### New job form UI extraction
- Source: `/jobs/new`, `src/components/new-job-page-ui.tsx`.
- Change: Moved the new-job form field labels and metric panels out of the New Job route. Deeper sales handoff/job creation helpers remain a future extraction because they are tightly tied to mutation payloads.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Jobs list UI extraction
- Source: `/jobs`, `src/components/jobs-page-ui.tsx`.
- Change: Moved sortable jobs table headers and simple jobs summary cards out of the Jobs route.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Installer pay group UI extraction
- Source: `/installer-pay`, `src/components/installer-pay-page-ui.tsx`.
- Change: Moved installer pay summary cells and weekly installer pay group/table rendering out of the Installer Pay route. The route now owns loading, review/export mutations, print/copy actions, and assignment state.
- Verified: `npm.cmd run lint` and `npm.cmd run build` pass after extraction.

### Launch action audit tightened
- Source: `scripts/audit-launch-actions.mjs`.
- Change: Added a static check for `type="button"` controls that have no explicit click, mouse, or pointer handler so launch UI cannot keep inert button-looking controls unnoticed.
- Verified: covered by `npm.cmd run launch:check`.

### Compatibility route verification tightened
- Source: `scripts/verify-launch-routes.mjs`.
- Change: Compatibility URLs now verify their final canonical destination, not just that they eventually return HTTP 200.
- Verified: covered by `npm.cmd run launch:check`.

### Launch action audit parser fix
- Source: `scripts/audit-launch-actions.mjs`.
- Change: Replaced the button/link opening-tag scanner so JSX arrow functions like `onClick={() => ...}` do not get mistaken for the end of a tag.
- Verified: `npm.cmd run launch:check` passes with no static action findings.

### Maintenance script organization
- Source: `scripts`, `scripts/historical-cleanup`, `scripts/README.md`.
- Change: Moved old one-off data repair/audit scripts into `scripts/historical-cleanup` and renamed legacy-named cleanup files/variables to historical wording. Root scripts now read as launch/runtime tools rather than a pile of old repairs.
- Verified: static search found no references to the old script paths after the move.

### Shared source inventory audit
- Source: `scripts/audit-source-inventory.mjs`, `package.json`.
- Change: Added a launch check that fails when `src/components` or `src/lib` files are no longer imported by the app.
- Verified: the audit currently checks 85 shared files and reports no unused shared-source files.

### New Job helper extraction
- Source: `/jobs/new`, `src/lib/new-job-page-helpers.ts`.
- Change: Moved sales-handoff types, quote-line label/quantity/detail helpers, job material/unit normalization, existing-job open checks, and sales-document copy path helpers out of the New Job route.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Jobs list helper extraction follow-up
- Source: `/jobs`, `src/lib/jobs-page-helpers.ts`.
- Change: Moved job search fields, search suggestion detail, and status-chip styling out of the Jobs route into the existing Jobs helper module.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Internal legacy wording cleanup
- Source: portal role fallback helpers, job note visibility helpers, installer pay starter-rate seed script, historical cleanup scripts.
- Change: Renamed internal fallback/repair variables from legacy wording to development or historical wording. Remaining runtime `legacy_*` hits are schema/data compatibility fields, not active old UI.
- Verified: `npm.cmd run lint` passes after cleanup.

### Command Center helper extraction
- Source: `/`, `src/lib/command-center-page-helpers.ts`.
- Change: Moved dashboard row types, date/currency helpers, receivables snapshot rollup, setup-needs checks, call-queue sorting, quantity summary, closeout quieting, and installer-pay display helpers out of the Command Center route.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Runtime hygiene audit
- Source: `scripts/audit-runtime-hygiene.mjs`, `package.json`.
- Change: Added a launch check that fails if runtime `src` code contains accidental `console.log`, `debugger`, `alert`, or `confirm` calls.
- Verified: static source search found no current runtime findings before enabling the check.

### Customers helper extraction
- Source: `/customers`, `src/lib/customers-page-helpers.ts`.
- Change: Moved customer search/result types, display-name/address/location helpers, search ranking, invoice-reference cleanup, and compact job status/quantity helpers out of the Customers route.
- Verified: `npm.cmd run launch:check` passes after extraction, including lint, production build, action audit, runtime hygiene, source inventory, route verification, export-file verification, and QA seed/schema checks.

### Admin helper and UI extraction
- Source: `/admin`, `src/lib/admin-page-helpers.ts`, `src/components/admin-page-ui.tsx`.
- Change: Moved team-member role/status/date helpers and the small admin metric/settings/field/status UI pieces out of the Admin route. The route now keeps the authenticated team-access loading and mutation behavior.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Installer Pay Rates helper and UI extraction
- Source: `/installer-pay/rates`, `src/lib/installer-pay-rates-page-helpers.ts`, `src/components/installer-pay-rates-page-ui.tsx`.
- Change: Moved rate form shaping, rate formatting/parsing, configured-rate key generation, and small rate input controls out of the Installer Pay Rates route.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Job Workspace naming cleanup
- Source: `/jobs/[id]`.
- Change: Renamed the live Job Workspace render function from screenshot/mock-era wording to `renderJobWorkspace` so the active PO/work-order workspace reads as production code.
- Verified: `npm.cmd run lint` passes after cleanup.

### Reports metric UI extraction
- Source: `/reports`, `src/components/reports-page-ui.tsx`.
- Change: Moved the report preview metric tile out of the Reports route while leaving report loading, filtering, and export behavior in the route.
- Verified: `npm.cmd run launch:check` and `git diff --check` pass after extraction.

### Sales quote workspace panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote-line badge/price/work-order preview label helpers and the unified quote-lines/work-order preview panels out of the Sales route. Quote mutations, status changes, and job creation remain in the route; the extracted panels receive actions as props.
- Verified: `npm.cmd run launch:check` and `git diff --check` pass after extraction.

### Sales handoff panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote handoff preview cards, create-customer/create-job/open-job actions, and handoff work-order card list into a named `QuoteHandoffWorkspacePanel` component. This keeps the quote-to-customer-to-job flow explicit while leaving the actual mutations in the Sales route.
- Verified: `npm.cmd run launch:check` and `git diff --check` pass after extraction.

### Role-button launch action audit
- Source: `scripts/audit-launch-actions.mjs`.
- Change: Extended the static launch UI audit to inspect non-button elements using `role="button"` and fail if they are missing click handlers, keyboard focus, or keyboard activation handlers.
- Verified: direct `node scripts\audit-launch-actions.mjs` run passes with no findings.

### Retired route file cleanup
- Source: `next.config.ts`, `scripts/verify-launch-routes.mjs`, `/open-balances`, `/work-tomorrow`, `/installer-ops`.
- Change: Deleted the three physical legacy redirect pages and moved those redirects into the central Next route redirect table. Old URLs still land on their launch surfaces, but the app route inventory is smaller and stricter.
- Verified: `npm.cmd run launch:check` passes; generated page routes dropped to the launch set without `open-balances`, `work-tomorrow`, or `installer-ops`.

### Job workspace component cleanup follow-up
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`.
- Change: Moved the job workspace header, summary tiles, work-order snapshot, PO/work-order table, documents panel, financials panel, and closeout panel into shared UI components. The route keeps the data and mutation callbacks; repeated table/panel markup now lives in a focused component file.
- Verified: `npm.cmd run launch:check` and `git diff --check` pass.

### Customer job/work-order viewing
- Source: `/customers/[id]`.
- Change: Customer job lists now load `job_pos` rows and render parent jobs with clickable PO/work-order rows underneath. The duplicate Open Job action was removed; the job number and PO/work-order rows are the navigation affordances.
- Verified: `npm.cmd run launch:check` and `git diff --check` pass.

### PO / Work Orders index polish
- Source: `/purchase-orders`.
- Change: Reframed the route as a launch PO/work-order index, tightened helper copy, made job numbers and customer names clickable, renamed packet status to Packet Ready, and added accessible labels for search/status filters.
- Verified: `npm.cmd run launch:check` and `git diff --check` pass.

### Jobs queue action polish
- Source: `/jobs`.
- Change: Removed the duplicate generic Open action beside already-clickable work-order rows, made missing schedule/material/quantity values direct update affordances, and clarified Awaiting Material as a confirmation-based Receive Material action.
- Verified: `npm.cmd run lint` and `npm.cmd run launch:check` pass.

### Customer work-order helper extraction
- Source: `/customers/[id]`, `src/lib/customer-detail-page-helpers.ts`.
- Change: Moved customer PO/work-order row construction, installer labels, scoped PO quantities/materials, and work-order status styling out of the customer detail route.
- Verified: `npm.cmd run lint` and `npm.cmd run launch:check` pass.

### Sales review modal extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved quote-line review and price-rule review modals out of the oversized Sales route. The route still owns mutations and state; the components own the display and action layout.
- Verified: `npm.cmd run lint` and `npm.cmd run launch:check` pass.

### Dead quote builder cleanup
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Removed unreachable old quote wizard/builder state, helpers, and exports after confirming it was never opened. The active unified quote workspace and line editor remain the single quote flow, with material-line quantity prefill preserved.
- Verified: `npm.cmd run lint` and `npm.cmd run launch:check` pass.

### Sales conversion-readiness helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved the quote/customer/job handoff readiness calculation out of the Sales route into a named helper. The page now consumes the derived readiness model instead of owning the scoring and label logic inline.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Sales lead review helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved lead status-change and lead-to-customer conversion review rules out of the Sales route. The page still owns the confirmation modals and mutations; the helper owns blocker/warning generation.
- Verified: `npm.cmd run launch:check` passes after extraction.
### Sales quote-draft helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote draft content, unsaved-change, changed-field, and change-summary rules into shared helpers beside the quote draft snapshot type. The route now only builds the current draft snapshot and consumes derived dirty-state labels.
- Verified: `npm.cmd run launch:check` passes after extraction.
### Job closeout validation helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved job validation errors and closeout blocker message rules out of the Job Workspace route. Closeout still submits from the page; the reusable helper owns the launch closeout gating copy and checks.
- Verified: `npm.cmd run launch:check` passes after extraction.
### Sales quote status/readiness helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote status timeline, readiness checklist, and handoff preview row generation out of the Sales route. The route still owns action callbacks and mutations; the helper owns the display model rules.
- Verified: `npm.cmd run launch:check` passes after extraction.

### Sales pipeline health helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved lead pipeline health, packet-doc gap, quote-review, follow-up, and waiting-on-job signal calculation out of the Sales route. The page now consumes a derived health map for filtering and badges while actions/rendering stay in the route.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Sales pipeline filter/summary helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved lead pipeline filtering, summary counts, and board column grouping out of the Sales route. The route now asks helpers for the filtered lead set, queue counts, and board columns while keeping search, selection, and actions in the page.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Sales search/filter helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved open-lead search suggestion generation and filtered lead matching out of the Sales route. The page keeps the search box and selection handling; the helper owns the customer/job/phone/material search model.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Sales customer-intake suggestion helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved existing-customer intake suggestion scoring out of the Sales route. The route still owns the intake modal and customer selection, while the helper owns matching and ranking possible existing customers for new quotes/leads.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Job financial display helper extraction
- Source: `/jobs/[id]`, `src/lib/job-financial-display.ts`.
- Change: Moved job invoice matching and financial display totals into a dedicated helper. The Job Workspace still owns invoice editing/saving, while the helper owns matching by conversion invoice, job markers, manual invoice preference, and summary tile values.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Waivers report surface removal
- Source: `/reports`, `/documents`, `src/lib/reports-page-helpers.ts`.
- Change: Removed the standalone Waivers/Closeout Follow-up report from Reports. Waiver files remain handled through Documents' Waivers folder and each job's closeout/waiver fields. The Reports page also dropped stale hidden filter state left behind by the report removal.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after removal.

### Job workspace display helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved job workspace display-only rules for primary job labels, property labels, schedule-day ranges, packet floor-plan readiness, and document group counts out of the route. The Job Workspace route still owns all mutations and tab rendering.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Sales lead document grouping helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved selected lead document grouping for packet documents, approval documents, floor plans, packet floor plans, and packet attach candidates into a named helper. The Sales route still owns uploads and packet toggles.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Financial search suggestion helper extraction
- Source: `/financials`, `src/lib/financials-page-helpers.ts`.
- Change: Moved customer/invoice/status search suggestion generation out of the Financials route. The route keeps search state and paging, while the helper owns suggestion ranking and deduping.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Financial installer-bill rollup cleanup
- Source: `/financials`, `src/lib/installer-bill-groups.ts`.
- Change: Moved installer-bill year/status filtering and summary rules into named helpers. The Financials bill table now counts unique POs instead of pay rows, keeps pay-line count as detail, and labels draft bills as needs-review work.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after cleanup.

### Jobs search suggestion helper extraction
- Source: `/jobs`, `src/lib/jobs-page-helpers.ts`.
- Change: Moved the jobs search suggestion model out of the Jobs route. Work-order/customer/phone/location/installer/material/status suggestion ranking now lives with the Jobs helper logic.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Documents display helper extraction
- Source: `/documents`, `src/lib/documents-page-helpers.ts`.
- Change: Moved document folder, office-file, and job-document display helpers out of the Documents route. The page still owns document loading, uploads, opening, and deletes.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Admin timestamp display polish
- Source: `/admin`, `src/lib/admin-page-helpers.ts`.
- Change: Admin roster and recent activity timestamps now render as compact date/time labels without seconds while still using Supabase auth activity fields.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after polish.

### Customer workspace helper/component extraction
- Source: `/customers/[id]`, `src/lib/customer-detail-page-helpers.ts`, `src/components/customer-detail-ui.tsx`.
- Change: Moved customer job/invoice focus labels, account pulse display rules, workflow badges, customer job filtering, invoice filtering, and reusable customer workspace panels out of the route. The route now owns loading, profile edits, deletes, and email actions while helpers/components own the display model.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Customer directory search helper extraction
- Source: `/customers`, `src/lib/customers-page-helpers.ts`.
- Change: Moved customer directory search suggestions and customer filtering/ranking out of the route. Search still lives in the page; matching, suggestion detail, numeric-phone matching, and active/balance/contact filters now live with the directory helpers.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Customer directory component extraction
- Source: `/customers`, `src/components/customers-page-ui.tsx`.
- Change: Moved the customer list row and right-side customer detail workspace panel out of the route. The page now owns directory state, loading, filters, and selected customer state while the UI component owns the scan-friendly customer cards and detail panel.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and `git diff --check` pass after extraction.

### Job Service PO modal restoration
- Source: `/jobs/[id]?tab=workorders`, `src/components/job-po-modals.tsx`, `src/components/job-workspace-ui.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Restored explicit `Create Service PO` access from the PO/work-order panel, moved the service PO modal out of the oversized Job Workspace route, and kept the service creation mutation in the route.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through passed with 38 pages, 358 checks, 0 warnings, and 0 failures, duplicate action labels are clean, and `git diff --check` passes with only existing CRLF warnings.

### Job PO manage modal extraction
- Source: `/jobs/[id]?tab=workorders&po=...`, `src/components/job-po-modals.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved the selected PO manage/delete/continuation-visit modal out of the oversized Job Workspace route while keeping delete and add-visit mutations in the route. Removed the extra helper text from the dialog so it reads as a compact operation panel.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through passed with 38 pages, 360 checks, 0 warnings, and 0 failures, the `Edit {PO}` action opens the manage modal with `Add Visit`, duplicate action labels are clean, and `git diff --check` passes with only existing CRLF warnings.

### Orphaned packet picker removal
- Source: `/jobs/[id]`.
- Change: Removed an unused installer-packet picker modal and its state after confirming no active button opened it. Live packet behavior remains on the explicit PO/work-order actions: `Work Order PDF`, `Installer Packet`, `Preview All Work Orders`, and `Preview Full Packet`.
- Verified: Static search finds no remaining packet-picker references, `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through pass with 38 pages, 360 checks, 0 warnings, and 0 failures.

### Job Workspace dead modal cleanup
- Source: `/jobs/[id]`.
- Change: Removed unopened Job Workspace modal leftovers for job delete, office notes, history, work-order line preview, and customer-document email. The live customer-document email flow remains in the Customer workspace, job document delete remains intact, and job history remains visible in the Closeout/History tab.
- Verified: Static search finds no remaining route-local symbols for those dead modals, the Job Workspace route is down to 5,736 lines, `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through pass with 38 pages, 360 checks, 0 warnings, and 0 failures.

### Sales Price Book modal extraction
- Source: `/sales`, `src/components/sales-price-book-modal.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved the active Price Book commission/rate-rule modal out of the oversized Sales route while keeping commission and price-rule mutations in the route. Added browser coverage that proves the `Price Book` button opens the pricing-rules dialog.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through passed with 38 pages, 361 checks, 0 warnings, and 0 failures, `Price Book opens pricing rules modal` is visible, and duplicate action labels are clean.

### Sales retired quote modal removal
- Source: `/sales`, `src/lib/sales-page-helpers.ts`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Removed the old modal-based quote workspace that was no longer reachable from the launch workflow. `workspace=quote` now intentionally lands on the unified on-page quote workspace, the state type no longer treats quote as a modal workspace, and the browser verifier asserts the retired modal stays absent.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, and authenticated browser click-through pass. Browser coverage now confirms `Quote workspace deep link opens unified workspace` is visible and `Legacy quote workspace modal absent` is absent.

### Sales quote modal extraction
- Source: `/sales`, `src/components/sales-quote-modals.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved the active quote total, notes, approval, and line-amount modal shells out of the oversized Sales route while keeping all quote save/approval/line mutations in the route. Added browser coverage for the approval action and pricing modal.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, and authenticated browser click-through pass with 38 pages, 375 checks, 0 warnings, and 0 failures. Browser coverage confirms `Quote approval action opens approval modal` and `Edit Pricing opens quote total modal` are visible.

### Sales quote line editor extraction
- Source: `/sales`, `src/components/sales-quote-line-editor-modal.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved the active quote line editor modal for material/product decisions, shared labor catalog lines, quantity/unit, review flag, and line pricing out of the oversized Sales route. The route still owns quote line state, catalog application, and save behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, and authenticated browser click-through pass with 38 pages, 379 checks, 0 warnings, and 0 failures. Browser coverage confirms `Add Material opens quote line editor` is visible.

### Sales lead workspace modal extraction
- Source: `/sales`, `src/components/sales-lead-details-modal.tsx`, `src/components/sales-lead-handoff-modal.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved the active Lead Details and Customer Handoff workspace modals out of the oversized Sales route while keeping save, customer creation, and job creation mutations in the route. Removed obvious modal helper subtitles and fixed Sales deep-link handling so `workspace=details`, `workspace=documents`, and `workspace=handoff` can be verified directly.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through pass with 39 pages, 403 checks, 0 warnings, and 0 failures. Browser coverage now confirms the Sales lead details, documents, and handoff workspace deep links open before modal cleanup runs.

### Sales documents and touchpoints extraction
- Source: `/sales`, `src/components/sales-lead-documents-modal.tsx`, `src/components/sales-lead-touchpoints-modal.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved the active lead document upload/packet-selection workspace and visit/follow-up activity workspace out of the oversized Sales route. The route still owns document upload/open/include mutations, appointment saves/status changes, floor-plan uploads, and activity logging.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, and authenticated browser click-through pass with 40 pages, 427 checks, 0 warnings, and 0 failures. Browser coverage now includes the documents upload action and touchpoints visit form.

### Calls workflow modal extraction
- Source: `/calls`, `src/components/calls-workflow-modals.tsx`.
- Change: Moved the active schedule, survey, and waiver workflow dialogs out of the Calls route. The route still owns queue state, follow-up actions, schedule saves, waiver uploads, and customer/job navigation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Financials balance modal extraction
- Source: `/financials`, `src/components/financials-balance-modals.tsx`.
- Change: Moved manual balance and balance-import queue dialogs out of the Financials route. The route still owns Xero CSV import, balance matching, manual saves, invoice snapshot history, and installer bill data.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Schedule selection panel extraction
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`.
- Change: Moved the selected-day and selected-work right rail out of the Schedule route while preserving PO/work-order schedule cards, installer/office filters, and next-day drill-in behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installer detail helper extraction
- Source: `/installers/[id]`, `src/lib/installer-detail-page-helpers.ts`.
- Change: Moved installer profile route parsers, document display helpers, and installer-pay display helpers out of the installer detail route. The route still owns profile saves, document uploads/deletes, weekly bill actions, and linked job queries.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Dispatch board component extraction
- Source: `/dispatch`, `src/components/dispatch-page-ui.tsx`.
- Change: Moved the compact dispatch board, date controls, crew/job status counts, and primary crew dispatch row out of the Dispatch route. The route still owns route edits, installer assignment, arrival windows, packet opening, email packet actions, and dispatch status mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### New Job handoff panel extraction
- Source: `/jobs/new`, `src/components/new-job-page-ui.tsx`.
- Change: Moved the New Job intake header, selected-customer panel, sales handoff readiness panel, existing linked-job warning, and existing-customer-job review panel out of the route. The route still owns customer loading, lead handoff loading, duplicate checks, quote-line/document copying, and job creation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Jobs quick-action modal extraction
- Source: `/jobs`, `src/components/jobs-page-ui.tsx`.
- Change: Moved the quick job update dialog and receive-material confirmation out of the Jobs route. The route still owns list filters, row actions, quick-save mutations, material-receive updates, and delete confirmation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installer Pay dialog extraction
- Source: `/installer-pay`, `src/components/installer-pay-dialogs.tsx`.
- Change: Moved installer assignment and installer-pay export/review confirmation dialogs out of the Installer Pay route. The route still owns weekly grouping, pay calculations, save/export mutations, Xero copy text, and printable bill preview generation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installer financials panel extraction
- Source: `/installers/[id]`, `src/components/installer-financials-panel.tsx`.
- Change: Moved the installer profile Financials tab into a focused component. The route still owns installer pay week grouping, bill preview generation, and reopen mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Documents helper extraction
- Source: `/documents`, `src/components/documents-page-ui.tsx`.
- Change: Moved document action buttons and folder selectors out of the Documents route. The route still owns office-file upload/delete, job document loading, waiver filtering, and secure document opening.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Admin user panel extraction
- Source: `/admin`, `src/components/admin-page-ui.tsx`.
- Change: Moved the team users table and recent activity panel out of the Admin route. The route still owns team loading, invite/edit submissions, access email sends, and role guard logic.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Customer document email modal extraction
- Source: `/customers/[id]`, `src/components/customer-detail-ui.tsx`.
- Change: Moved the customer-facing document email confirmation into the customer detail UI component file. The route still owns customer/job loading, document email submission, profile edits, and delete protections.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Reports library extraction
- Source: `/reports`, `src/components/reports-page-ui.tsx`.
- Change: Moved the saved report navigation library out of the Reports route. The route still owns report data loading, PO/work-order row derivation, and PDF/CSV exports.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Command Center UI extraction
- Source: `/`, `src/components/command-center-page-ui.tsx`.
- Change: Moved the dashboard stat tiles, quick actions, schedule rows, task rows, activity feed rows, and panel chrome out of the Command Center route. The route still owns dashboard loading, PO/work-order enrichment, task derivation, and financial snapshot calculations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Financials overview extraction
- Source: `/financials`, `src/components/financials-page-ui.tsx`.
- Change: Moved the financial overview metrics, open-balance trend, cash summary, and receivables list out of the Financials route. The route still owns Xero financial import, manual balance edits, balance queue state, installer bill loading, and all save/export mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Schedule sidebar extraction
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`.
- Change: Moved the compact month picker, schedule mode selector, schedule legend, and agenda launcher out of the Schedule route. The route still owns schedule loading, selected date/month state, issue filters, installer assignment, and PO-aware board data.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installer Pay rates table extraction
- Source: `/installer-pay/rates`, `src/components/installer-pay-rates-page-ui.tsx`.
- Change: Moved the rate-book table and rate editor modal out of the Installer Pay Rates route. The route still owns rate loading, validation, starter-rate seeding, save/create mutations, and role checks.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Closeout queue table extraction
- Source: `/closeout`, `src/components/closeout-page-ui.tsx`.
- Change: Moved closeout stat cards and the closeout queue table out of the Closeout route. The route still owns queue loading, readiness sorting, waiver/document counts, and Supabase refresh/query behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installers directory extraction
- Source: `/installers`, `src/components/installers-page-ui.tsx`.
- Change: Moved the installer directory header, search/filter controls, repair links, and directory table out of the Installers route. The route still owns installer loading, search/filter state, profile completeness counts, and access guarding.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Customers directory workspace extraction
- Source: `/customers`, `src/components/customers-page-ui.tsx`.
- Change: Moved the customer search/filter list, new-customer action, selected-customer panel shell, and list empty/loading states out of the Customers route. The route still owns customer/job/invoice loading, financial summary merging, search parameter handling, and selected-customer state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Reports preview workspace extraction
- Source: `/reports`, `src/components/reports-page-ui.tsx`.
- Change: Moved report preview metrics, work-order/financial preview tables, report library placement, and export button chrome out of the Reports route. The route still owns report loading, PO/work-order row derivation, financial summary calculation, and CSV/PDF export generation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Settings workspace extraction
- Source: `/settings`, `src/components/settings-page-ui.tsx`.
- Change: Moved settings metrics, profile form chrome, identity preview, and security form chrome out of the Settings route. The route still owns Supabase profile/password updates, validation, role-aware start page options, and auth redirects.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### New Customer intake extraction
- Source: `/customers/new`, `src/components/new-customer-page-ui.tsx`.
- Change: Moved customer intake form chrome, duplicate-match display, and create action button out of the New Customer route, and removed the obvious helper paragraph from the header. The route still owns duplicate loading, duplicate-review state, field validation, Supabase insert, and auth/access redirects.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### New Installer intake extraction
- Source: `/installers/new`, `src/components/new-installer-page-ui.tsx`.
- Change: Moved installer intake form chrome and save action out of the New Installer route, removed the obvious helper paragraph, and corrected the installer-name input from a phone field to a text/name field. The route still owns validation, Supabase insert, and auth/access redirects.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Purchase Orders workspace extraction
- Source: `/purchase-orders`, `src/components/purchase-orders-page-ui.tsx`.
- Change: Moved the PO/work-order filters, summary cards, status helpers, and work-order table out of the Purchase Orders route. The route still owns PO/job/installer loading, missing-table handling, search/filter state, and access guarding.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Admin access UI extraction
- Source: `/admin`, `src/components/admin-page-ui.tsx`.
- Change: Moved the Admin header metrics, restricted state, settings cards, invite modal, edit-access modal, and access-email modal out of the Admin route. The route still owns team loading, role constraints, invite/edit submissions, access-email sends, and auth redirects.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Login view extraction
- Source: `/login`, `src/components/login-page-ui.tsx`.
- Change: Moved the login hero, sign-in form, password setup fields, remember-email control, reset link, and optional signup toggle out of the Login route. The route still owns Supabase session resolution, password setup/recovery, remembered-email persistence, reset email submission, and redirect behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installer Pay rates workspace extraction
- Source: `/installer-pay/rates`, `src/components/installer-pay-rates-page-ui.tsx`.
- Change: Moved the rate-book hero, summary metrics, starter-line panel, new-rate panel, rate table shell, and editor modal wiring into the Installer Pay Rates UI component. The route still owns rate loading, validation, starter-rate insertion, create/save mutations, and role checks.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Reports export helper extraction
- Source: `/reports`, `src/lib/reports-page-helpers.ts`.
- Change: Moved the report export row/column builder out of the Reports route. The route still owns report loading, date window state, derived row calculations, CSV download triggering, and printable-report launch behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Documents shell/sidebar extraction
- Source: `/documents`, `src/components/documents-page-ui.tsx`.
- Change: Moved the Documents header, folder sidebar, and office-file remove confirmation out of the Documents route. The route still owns storage/file loading, folder state, deep-link handling, uploads, authenticated file opening, delete mutations, and access checks.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Calls queue shell extraction
- Source: `/calls`, `src/components/calls-page-ui.tsx`.
- Change: Moved the Calls queue header, refresh action, tab strip, and queue table switch out of the Calls route. The route still owns call loading, follow-up action state, scheduling/closeout/waiver mutations, modal state, and selected-detail routing.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Jobs summary/delete extraction
- Source: `/jobs`, `src/components/jobs-page-ui.tsx`.
- Change: Moved the Jobs summary sidebar, today's install list, and delete confirmation modal out of the Jobs route. The route still owns job loading, filtering/sorting, material-receive mutations, quick-update mutations, delete execution, and search parameter state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### New Job status sidebar extraction
- Source: `/jobs/new`, `src/components/new-job-page-ui.tsx`.
- Change: Moved the New Job material-readiness/status preview and create action sidebar out of the New Job route. The route still owns customer loading, sales handoff loading, duplicate-job review, quote-line copying, document copying, PO assignment, and job creation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Financials setup notice extraction
- Source: `/financials`, `src/components/financials-page-ui.tsx`.
- Change: Moved the financial setup-incomplete notice and view-only notice out of the Financials route. The route still owns customer balance loading, manual adjustment state, Xero CSV preview/import, installer bill filters, and export handling.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installer Pay week workspace extraction
- Source: `/installer-pay`, `src/components/installer-pay-page-ui.tsx`.
- Change: Moved the weekly pay summary/table shell, rate-book link, review-payroll action, installer status rows, and summary message out of the Installer Pay route. The route still owns pay-week loading, status/save/export mutations, Xero line copy generation, print-preview launch, and selected-installer modal state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installer detail documents extraction
- Source: `/installers/[id]`, `src/components/installer-detail-ui.tsx`.
- Change: Moved the secure profile-photo preview, installer documents panel, document checklist, upload controls, and document row open/delete UI out of the Installer Detail route. The route still owns installer loading, storage upload/delete mutations, focus/deep-link handling, profile edits, linked work state, and installer-pay week reopen logic.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales pipeline panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the open-lead pipeline panel, search/filter controls, stage summary tiles, lead rows, and signal badges out of the Sales route. The route still owns sales data loading, lead selection, quote workspace state, signal repair execution, all quote/lead mutations, and modal orchestration.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Job overview tab extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`.
- Change: Moved the Job Workspace overview tab layout into the UI component, including job summary facts, work-order snapshot, job value cards, and next-action checklist. Removed the extra helper block from the install-address card. The route still owns job/PO loading, quick-edit state, invoice editing, schedule/packet/closeout mutations, and active-tab orchestration.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Customer profile workspace extraction
- Source: `/customers/[id]`, `src/components/customer-detail-ui.tsx`.
- Change: Moved the customer profile header, New Job/delete actions, and profile edit modal out of the Customer Detail route while keeping the account pulse in the same header panel. The route still owns customer/job/invoice loading, validation, profile save/delete mutations, document email sends, and job/invoice focus state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### New Job core form extraction
- Source: `/jobs/new`, `src/components/new-job-page-ui.tsx`.
- Change: Moved the New Job core intake form section out of the route, including customer selection, job/install type, PO preview, quantity/unit, line-item chips, install address, and notes. Removed the extra explanatory sentence from the line-item box. The route still owns customer/sales handoff loading, duplicate review, quote/document copying, catalog-line persistence, and final job creation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Dispatch route details extraction
- Source: `/dispatch`, `src/components/dispatch-page-ui.tsx`.
- Change: Moved the dispatch route details and assignment tools panel out of the Dispatch route, including route-order edits, installer assignment, arrival windows, address repair, packet links, email/dispatch group actions, and clear-dispatch controls. The route still owns dispatch loading, operational schedule hydration, save mutations, packet/email calls, and dispatch reset execution.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales quote workspace header extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the active quote workspace header, compact action stack, approval/job action, and quote workspace tab strip out of the Sales route. The route still owns selected-lead state, quote-line editing, status transitions, customer/job conversion, approval recording, and tab content rendering.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Job dispatch tab extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`.
- Change: Moved the Job Workspace Dispatch & Packet tab out of the route, including dispatch facts, readiness checklist, packet contents, preview work order/packet controls, clear-dispatch action, and installer-facing notes entry. The route still owns PDF opening, dispatch reset state, installer notes modal state, and job/PO data derivation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Job schedule tab extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`.
- Change: Moved the Job Workspace Schedule tab out of the route, including schedule summary facts, seven-day PO schedule grid, PO detail list, and schedule edit click targets. The route still owns schedule data loading, PO visit syncing, schedule editor state, and all schedule write mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Job materials tab extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`.
- Change: Moved the Job Workspace Work Lines & Materials tab out of the route, including labor-line rows, clickable quantity/edit controls, material groups, and PO totals. The route still owns PO grouping, labor/material editor state, material matching, quantity formatting, and all save mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales quote sidebar extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote workspace right rail into a single sidebar component, including quote readiness, status timeline, notes preview, handoff preview, and next action. The route still owns quote status derivation, approval/customer/job transition state, note editing, and all quote mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales pipeline header extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the Sales Pipeline header out of the route, including stage filters, New Lead, and Price Book actions. The route still owns filter state, lead intake state, price book state, and all sales mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales quote tab panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote workspace Customer, Work Scope, and Materials tabs out of the route. Removed the extra helper sentence from the quote Job Address card. The route still owns selected lead state, quote line editing, material editor state, and all quote mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales quote pricing panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote workspace Pricing tab out of the route, including review warning, pricing breakdown, edit-pricing action, and labor pricing list. Removed extra explanatory copy from the labor pricing header. The route still owns quote total calculations, review filtering, line editor state, and all quote mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales quote documents tab extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote workspace Documents tab out of the route, including document type selection, packet include toggle, upload trigger, document table, open action, and packet include/remove action. The route still owns upload override state, storage upload, document opening, packet-toggle mutations, and selected quote document state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales quote approval/history extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote workspace Approval and History tabs out of the route, including approval state notices, approval document list, activity rows, and Add Activity action. The route still owns approval modal state, approval save mutations, document opening, activity loading, and touchpoint modal routing.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales quote overview shell extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote workspace Overview layout shell out of the route, including top summary metrics, quote line panel slot, work-order preview slot, and right sidebar slot. The route still owns quote totals, metric actions, quote line rendering, work-order preview rendering, and navigation callbacks.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Schedule board extraction
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`.
- Change: Moved the schedule week board out of the Schedule route, including compact all-work cards, installer/office lane views, installer and office filters, hidden-count agenda handoff, and PO-focused card labels. The route still owns schedule loading, PO visit hydration, selected-date state, installer assignment mutations, and agenda/modal orchestration.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Jobs table extraction
- Source: `/jobs`, `src/components/jobs-page-ui.tsx`.
- Change: Moved the Jobs list table out of the route, including sortable work-order/customer/schedule/material columns, clickable customer/schedule/material repair links, receive-material action, closeout action, and delete action. The route still owns job loading, queue counts, search/filter state, quick-update modal state, receive-material mutation, and delete confirmation state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales recovery panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the Sales workspace unavailable panel and recent-change recovery panel out of the Sales route. The route still owns sales schema readiness, undo/restore mutations, and selected-lead filtering for the recovery actions.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Installer Pay group modal extraction
- Source: `/installer-pay`, `src/components/installer-pay-page-ui.tsx`.
- Change: Moved the selected installer weekly-pay review modal shell out of the Installer Pay route. The route still owns installer selection, row input state, pay review saves, assignment changes, Xero line copying, bill preview, and export confirmation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Jobs list shell extraction
- Source: `/jobs`, `src/components/jobs-page-ui.tsx`.
- Change: Moved the Jobs list header, compact queue filters, search/status bar, customer filter chip, feedback strip, and table shell out of the Jobs route. The Jobs route still owns job loading, queue counts, search/status state, sort state, material receive, quick updates, and delete confirmation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Launch hygiene guard tightening
- Source: `scripts/audit-runtime-hygiene.mjs`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Added a launch-runtime guard for unresolved TODO/FIXME-style markers in `src`, and renamed the quote workspace verifier wording from legacy to retired so the check reads like an intentional launch guard instead of old UI baggage.
- Verified: `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales review repair actions extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the lead review repair action buttons out of the Sales route, including Fix Details, Fix Quote, Fix Packet Docs, Schedule Follow-Up, Open Job, Create Customer, and Create Job actions. The route still owns readiness checks, selected-lead state, modal focus routing, customer conversion, and job creation mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Sales quote workspace shell extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote workspace outer shell out of the Sales route, including the empty state, header wiring, and tab content frame. The route still owns selected-lead state, tab content selection, quote status derivation, quote line editing, approval, customer conversion, and job creation.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Dispatch naming and route hygiene cleanup
- Source: `/dispatch`, `next.config.ts`, `scripts/verify-launch-routes.mjs`.
- Change: Renamed the Dispatch route component from the old Work Tomorrow naming to Dispatch naming, tightened the compatibility-route comment, and renamed the launch route verifier's internal route-inventory failure variable so it no longer reads like the retired Inventory feature.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and source search for the old Work Tomorrow/inventory-failure labels.

### Documents list row extraction and preview cleanup
- Source: `/documents`, `src/components/documents-page-ui.tsx`.
- Change: Moved stored-document, uploaded-file, and job-document list rows into named document UI components. Removed the fake document preview skeleton from the selected job document detail panel so the library only presents actual file metadata and actions.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Command Center naming cleanup
- Source: `/`, `src/lib/command-center-page-helpers.ts`, `src/components/command-center-page-ui.tsx`, `src/lib/portal-routes.ts`.
- Change: Replaced old Dashboard internals and start-page label with Command Center naming so the route, helpers, settings labels, and restricted-access copy match launch product language.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, `git diff --check`, source search for Dashboard/old CommandCenter strings, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Job workspace shared helper polish
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`.
- Change: Tightened the shared Field, ToggleCard, and InfoTile helpers used across job edit, PO, service, material, schedule, and closeout modals. Removed older rounded gray/orange styling in favor of the launch panel, label, and compact field treatment.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.

### Job PO and workspace modal launch polish
- Source: `/jobs/[id]`, `src/components/job-po-modals.tsx`, `src/components/job-workspace-modals.tsx`.
- Change: Replaced scattered older rounded gray modal controls with compact launch-style controls and panels across PO creation, service PO creation, PO visit management, quick job edit, work-line editing, PO scheduling, material editing, installer notes, and closeout confirmation.
- Verified: `npm.cmd run launch:check`, `git diff --check`, and source search for old rounded/gray modal classes in the touched files.

### Customer, financial, and history modal polish
- Source: `/customers/[id]`, `/jobs/[id]`, `/installer-pay`, `src/components/customer-detail-ui.tsx`, `src/components/job-financial-modals.tsx`, `src/components/job-history-panel.tsx`, `src/components/installer-pay-dialogs.tsx`.
- Change: Aligned customer profile edit fields, job financial adjustment fields, compact job history groups, and installer-pay assignment/confirmation dialogs with launch field typography, compact panel styling, and shared color variables.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, `git diff --check`, source search for old rounded/gray/slate controls in the touched files, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Admin, confirmation, and quote editor cleanup
- Source: `/admin`, `/sales`, `/financials`, `src/components/admin-page-ui.tsx`, `src/components/confirmation-modal.tsx`, `src/components/financials-page-ui.tsx`, `src/components/sales-quote-line-editor-modal.tsx`.
- Change: Removed repeated admin status styling, consolidated admin and quote-line field controls, tightened confirmation-modal helper panels, aligned the financial view-only notice with launch panels, and removed obvious helper text from quote-line pricing.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, `git diff --check`, source search for the stale repeated field/status classes, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Shell, calls, financial adjustment, and closeout cleanup
- Source: Global shell, `/calls`, `/financials`, `/closeout`, `src/components/app-shell.tsx`, `src/components/calls-page-ui.tsx`, `src/components/financials-balance-modals.tsx`, `src/app/closeout/page.tsx`.
- Change: Confirmed New Quote is in the global quick-add menu, cleaned the app-shell header structure, brought a follow-up contact cell under the shared field typography, consolidated financial balance adjustment controls, removed obvious click-edit helper copy, and aligned the closeout refresh action with the shared primary-action treatment.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, `git diff --check`, source search for the stale balance-helper copy/classes, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Quote line scope and helper-copy cleanup
- Source: `/sales`, `/calls`, `/customers`, `/documents`, `/financials`, `/installers/[id]`, `src/app/sales/page.tsx`, `src/components/sales-quote-line-editor-modal.tsx`, `src/lib/sales-page-helpers.ts`, `src/components/calls-page-ui.tsx`, `src/components/customers-page-ui.tsx`, `src/app/documents/page.tsx`, `src/app/financials/page.tsx`, `src/app/installers/[id]/page.tsx`.
- Change: Split quote-line scope from saved line notes so Area/Room stays an area field and customer-facing notes stay in the notes payload. Removed old worksheet/helper wording from empty-state panels and replaced click-oriented save warnings with neutral edit-state copy.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, source search for the retired quote worksheet/scope wording, and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Stale launch-copy audit guard
- Source: `scripts/audit-runtime-hygiene.mjs`.
- Change: Added a runtime source audit for retired quote/scope/edit copy so old quote worksheet language, mixed Scope / Notes labels, and click-oriented edit warnings cannot silently return.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 450 checks, 0 warnings, and 0 failures.

### Quote editor browser guard
- Source: `/sales`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Extended the authenticated click-through pass so the Add Material editor verifies the split Area / Room and Line Note fields and fails if the retired Scope / Notes label appears.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 457 checks, 0 warnings, and 0 failures.

### Maintenance script boundary guard
- Source: `scripts/audit-source-inventory.mjs`, `scripts/README.md`.
- Change: Added a launch audit that keeps active top-level scripts limited to runtime, QA, import, and verification tools. Historical cleanup/data-repair scripts now have to stay under `scripts/historical-cleanup` and cannot be wired into package scripts by accident. Replaced the last active Sales "worksheet" confirmation copy with current quote language.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 457 checks, 0 warnings, and 0 failures.

### Schedule compact-header guard
- Source: `/schedule`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Added authenticated browser coverage for the compact Schedule header so the old verbose Monday-to-Saturday production sentence cannot return without failing launch QA. The guard verifies the Work/CPT/HSF header chips and rejects the retired long date-range copy.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 458 checks, 0 warnings, and 0 failures.

### Preview-first print wording
- Source: `/installer-pay`, `/installers/[id]`, `/sales`, `src/components/installer-pay-page-ui.tsx`, `src/components/installer-financials-panel.tsx`, `src/components/customer-quote-preview-modal.tsx`.
- Change: Renamed bill actions from print-first wording to `Preview Bill`/`Preview`, and changed the quote preview footer action to `Print / Save PDF` so the UI matches the preview-first print flow. The actual OS print dialog remains behind the printable preview overlay's `Print / Save PDF` button.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 458 checks, 0 warnings, and 0 failures.

### Preview-first print browser guard
- Source: `/installer-pay`, `/sales`, `scripts/verify-launch-clickthrough.mjs`, `scripts/README.md`.
- Change: Extended authenticated browser QA so quote preview and installer-pay preview actions must open the in-page Printable Preview overlay with an explicit `Print / Save PDF` action. Updated the maintenance README so the click-through and audit guardrails are clear to future developers.
- Verified: `npm.cmd run launch:check`, `npm.cmd run launch:browser:auth` with 41 pages, 481 checks, 0 warnings, and 0 failures, and `git diff --check`.

### Waiver report retirement guard
- Source: `/reports`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Added authenticated browser coverage confirming waiver follow-up is not a standalone launch report. Waiver state remains in closeout, calls, jobs, and the Documents waiver folder instead of a separate report-library item.
- Verified: Authenticated browser click-through pass with 41 pages, 482 checks, 0 warnings, and 0 failures.

### Quote line duplicate-action cleanup
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Removed the duplicate `Edit Line Items` button from the quote lines panel. The workspace now keeps one broad `Edit Quote Lines` action in the header, while individual quote rows remain directly editable and Add Labor/Add Material stay in the quote lines panel.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 489 checks, 0 warnings, and 0 failures.

### Dispatch packet action wording
- Source: `/dispatch`, `src/components/dispatch-page-ui.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Renamed terse dispatch `Packet` buttons to `Preview Packet` so the action matches the job workspace and does not read like a different packet/PO operation.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 491 checks, 0 warnings, and 0 failures.

### Closeout checklist guard
- Source: `/jobs/[id]?tab=closeout`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Added authenticated browser coverage confirming the closeout checklist does not include the retired `Final walkthrough` item. Launch closeout stays focused on work completed, customer contacted, waiver status, and documentation.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 491 checks, 0 warnings, and 0 failures.

### Receive-material modal guard
- Source: `/jobs?view=awaiting-material`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Extended launch browser QA so `Receive material` must open a confirmation modal before mutating job material state. This keeps the awaiting-material shortcut fast without making it an accidental one-click write.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 491 checks, 0 warnings, and 0 failures.

### Duplicate action label guard
- Source: `/sales`, `src/lib/sales-page-helpers.ts`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Made product signal actions distinct (`Set product selection` vs. `Set product handling`) and extended browser QA to fail duplicate visible action labels, aside from intentional global nav/close labels. This keeps repeated buttons from looking like unexplained duplicate actions.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 491 checks, 0 warnings, and 0 failures.

### Financial-record import wording guard
- Source: `/financials`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Added authenticated browser coverage that the Xero import is labeled as financial-record import (`Import Xero financial records`, `Choose financial CSV`) and not the older balance-import wording. This matches the launch decision that Xero import updates/matches accounting records only and does not create portal jobs or customers.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 493 checks, 0 warnings, and 0 failures.

### Installer bills status wording guard
- Source: `/financials`, `src/components/financials-installer-bills-section.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Added browser coverage confirming the installer bills section is week-first (`Weekly pay review`, `Open week`) with launch billing filters (`Active bills`, needs review, ready, approved, exported, all history) instead of the old generic `Week-ending bills` / `All statuses` wording.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 493 checks, 0 warnings, and 0 failures.

### Field typography polish
- Source: `src/app/globals.css`.
- Change: Tightened the field/data font stack with Aptos first, removed added letter spacing from inputs, table data cells, and field values, and kept tabular numbers for readable phone, email, quantity, and money fields.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 493 checks, 0 warnings, and 0 failures.

### Waiver document folder guard
- Source: `/documents`, `src/app/documents/page.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Kept waiver tracking in Documents/job records instead of the retired reports library, fixed pagination so the Waivers folder can page through larger waiver sets, and added authenticated browser coverage that the Waivers folder opens a job/customer-linked waiver list.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 495 checks, 0 warnings, and 0 failures.

### Dispatch notes action cleanup
- Source: `/jobs/[id]?tab=dispatch`, `src/components/job-workspace-ui.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Changed the dispatch notes area from a sentence-length clickable block into a readable note panel with a concise `Edit Installer Notes` action. Added browser coverage so the retired sentence-shaped action cannot come back.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 496 checks, 0 warnings, and 0 failures.

### Reports export action cleanup
- Source: `/reports`, `src/components/reports-page-ui.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Removed the duplicate top `Export PDF` action and kept report exports grouped as `Excel`, `PDF`, and `CSV`. Added browser coverage confirming `View Details` and the duplicate top PDF action stay retired.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 497 checks, 0 warnings, and 0 failures.

### Parent job wording guard
- Source: customer detail, PO/work-order index, reports, `scripts/verify-launch-clickthrough.mjs`.
- Change: Replaced launch-facing `Project Job` labels with `Parent Job` wherever the link opens the customer/project container, while preserving `PO / WO` and work-order wording for the actual work rows. Added browser coverage across launch pages so `Project Job` wording cannot reappear in visible UI.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 537 checks, 0 warnings, and 0 failures.

### Quote notes action cleanup
- Source: `/sales?leadId=...`, `src/components/sales-page-ui.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Split quote notes into a read-only note preview plus a concise `Edit Notes` action, replacing the merged notes-card action that read like `NotesView all notes...` in the browser action inventory.
- Verified: `npm.cmd run launch:check` and authenticated browser click-through pass with 41 pages, 544 checks, 0 warnings, and 0 failures.

### Compact helper-copy cleanup
- Source: Schedule selected panel, job work-line picker, financial balance adjustment modal, and `scripts/audit-runtime-hygiene.mjs`.
- Change: Tightened remaining sentence-like helper copy into compact operational labels: upcoming installer work, work-line picker guidance, and open-balance selection.
- Verified: `npm.cmd run launch:check`, authenticated browser click-through pass with 41 pages, 544 checks, 0 warnings, and 0 failures, and `git diff --check`.

### Source residue wording cleanup
- Source: `src/lib/customer-financials.ts`, `src/lib/quote-line-catalog.ts`, `scripts/README.md`, `next.config.ts`.
- Change: Clarified preserved financial snapshot compatibility and prior imported quote-line inference so required compatibility code no longer reads like abandoned launch UI. Clarified scripted Playwright browser QA wording.
- Verified: `npm.cmd run launch:check`.

### Estimate-era field cleanup
- Source: Job Workspace sales-lead source query, `src/lib/sales-workspace.ts`, `src/lib/job-detail-page-helpers.ts`, and `SUPABASE-SQL-RUNBOOK.md`.
- Change: Removed unused estimate-era fields from launch TypeScript types and the Job Workspace sales-lead query. Kept the database backfill migration intact for rerunnable setup, while replacing launch/runbook wording with prior/imported language.
- Verified: `npm.cmd run launch:check`.

### Packet display helper extraction
- Source: Work-order packet PDF route and `src/lib/work-order-packet-display.ts`.
- Change: Moved packet date, quantity, safe-value, manual labor parsing, and visible installer-note formatting out of the oversized packet API route. The route still owns auth, readiness, Supabase reads, PDF layout, and document assembly.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Packet PDF drawing helper extraction
- Source: Work-order packet PDF route and `src/lib/pdf-drawing.ts`.
- Change: Moved generic PDF wrapping, panel, section-title, key/value, and paragraph drawing primitives out of the packet API route. Packet-specific layout remains in the route, but reusable low-level PDF drawing code now has one focused home.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Financial calculation helper extraction
- Source: `/financials`, `src/lib/financials-page-helpers.ts`.
- Change: Moved financial overview totals, open-balance queue calculation, and manual-balance option/context formatting out of the route into pure helpers. The page still owns Supabase loading, filters, Xero import state, and manual balance mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job work-line helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved labor/work-order line construction out of the oversized Job Workspace route. The page still owns material state, PO grouping, scheduling, saves, and closeout mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job PO grouping helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved PO/work-order labor section grouping out of the oversized Job Workspace route. The pure helper now owns existing PO grouping, fallback PO generation, service-line filtering, and padding PO detection; the page still owns UI state and PO mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job material PO grouping helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved material-line-to-PO section grouping out of the oversized Job Workspace route. The pure helper now owns matching material lines to existing PO sections, preventing linked material rows from showing under the wrong PO, and preserving the `Needs PO link` bucket for unlinked material.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales selected-view helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved selected-lead duplicate matching, existing-customer intake dropdown shaping, shared install quantity detection, and sales activity de-duping out of the oversized Sales route. The page still owns URL state, modal state, quote saves, customer/job creation, and approval mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote summary helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote display totals, customer-facing material summary, primary quoted quantity, padding visibility, and quote address display out of the oversized Sales route. These are now shared, named helpers so quote preview, readiness, and workspace cards all use the same customer-presentable rules.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote draft snapshot helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote draft snapshot normalization out of the oversized Sales route. The quote editor now calls a named helper for trimming and normalizing draft material, product, padding, scope, quantity, price, commission, review, and note state before unsaved-change checks run.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales deep-link helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved `leadId` workspace/focus deep-link interpretation out of the oversized Sales route. Query parameters now resolve through a named helper for the target workspace, scroll target, and quote-line filter.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote date and follow-up helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote date/expiration label calculation and selected-lead scheduled appointment/follow-up sorting out of the oversized Sales route. The quote workspace now uses shared helpers for date labels and open quote follow-up detection.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales salesperson and price-rule helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved selected-lead salesperson matching and price-rule rate validation out of the oversized Sales route. The price book modal now uses a named helper for parsed rates, minimum-vs-suggested gap detection, and invalid amount state.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job audit snapshot helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved Job Workspace audit snapshot formatting, changed-field detection, and next dispatch-state derivation out of the oversized Job Workspace route. The page still owns the save, schedule sync, event writes, and Supabase mutations.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Database SQL context cleanup
- Source: `database/README.md`, `SUPABASE-SQL-RUNBOOK.md`.
- Change: Added a database folder README that explains launch SQL file groups and why prior estimate tables remain as migration/backfill support rather than active launch UI direction. Linked it from the Supabase runbook so old SQL names do not look like abandoned app code.
- Verified: `npm.cmd run lint` and `git diff --check`.

### Job event metadata helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved shared job event metadata shaping out of the oversized Job Workspace route. PO scheduling, packet, dispatch, closeout, document, and save events now share one named helper for actor, customer, job number, and scope labels.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales selected-lead collection helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved selected-lead record collection shaping out of the oversized Sales route. Quote line filtering, material/labor splitting, quote work-group construction, shared install quantity, selected appointments, deduped activity, documents, and document buckets now come from one named helper.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job audit helper module split
- Source: `/jobs/[id]`, `src/lib/job-workspace-audit.ts`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved audit/event metadata snapshot helpers from the broad Job Detail helper file into a focused Job Workspace audit module so audit trail shaping has its own owner and `job-detail-page-helpers.ts` does not become a new catch-all.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Customer quote print helper extraction
- Source: `/sales`, `src/lib/customer-quote-print-html.ts`, `src/lib/sales-page-helpers.ts`.
- Change: Moved customer-facing quote print HTML out of the broad Sales helper file into a focused quote-print module. The Sales page still owns the preview action and quote state, while the print module owns the generated document markup.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Financial balance total helper extraction
- Source: `/financials`, `src/lib/financials-page-helpers.ts`.
- Change: Moved open-balance and credit-balance account counting into a named helper so header tiles use one auditable rule for open due balances, credit balances, net owed, and account counts.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Installer bill PO row shaping cleanup
- Source: `/financials`, `src/lib/installer-bill-groups.ts`.
- Change: Moved installer bill row initialization and PO/work-order row attachment into the installer bill grouping module, avoiding inline row mutation in Financials and keeping PO labels shaped before the UI renders them.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Installer weekly bill print helper extraction
- Source: `/installers/[id]`, `src/lib/installer-detail-page-helpers.ts`.
- Change: Moved installer profile weekly bill print HTML into a named helper so the page only opens the preview/print document and the generated bill markup has one focused owner.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Dispatch readiness helper extraction
- Source: `/dispatch`, `src/lib/dispatch-page-helpers.ts`.
- Change: Moved missing dispatch readiness rules into a named helper so installer, arrival window, job address, and route-order blockers are auditable outside the page component.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Installer pay view helper extraction
- Source: `/installer-pay`, `src/lib/installer-pay-page-helpers.ts`.
- Change: Moved Review/Xero/Paid/All view filtering, search filtering, and installer grouping into named helpers so weekly bill lists have one auditable set of status rules.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job material/labor line normalization helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved editable material/labor row normalization and material-vs-labor splitting out of the oversized Job Workspace route. Work-order saves, PO sections, material summaries, and labor rows now share one named helper path for trimmed labels, quantities, units, packet flags, and primary-material selection.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job PO number and default quantity helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved next-PO-number collision handling and default material quantity selection into named helpers. Creating or previewing a new PO/work order now shares one rule for existing PO labels, material suffixes, and labor-derived quantity defaults.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Jobs queue filter and sort helper extraction
- Source: `/jobs`, `src/lib/jobs-page-helpers.ts`.
- Change: Moved workspace-view filtering, customer/status/search filtering, stable sorting, and queue-count source shaping out of the Jobs route. The open, awaiting material, needs contact, unassigned, closeout, all, and closed queues now share named helper rules.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Financials installer bill dashboard model extraction
- Source: `/financials`, `src/lib/installer-bill-groups.ts`.
- Change: Moved installer bill week grouping, year filtering, status filtering, summary totals, rollups, and visible rollup slicing into one dashboard model helper. The Financials page now consumes one auditable model for the week-ending bill section instead of coordinating separate memo chains.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Financials manual balance selection helper extraction
- Source: `/financials`, `src/lib/financials-page-helpers.ts`.
- Change: Moved open-balance option sorting, selected invoice lookup, customer label, and selected balance context into one helper model for the manual balance modal.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote approval and job-handoff patch helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved repeated lead quote financial patches, customer-approval patches, approved-job link patches, and quote-to-job eligibility checks into named helpers. Quote approval, customer conversion, existing-customer linking, and approved quote job creation now share one auditable rule for quoted amount, commission, sold review state, and job creation readiness.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales customer conversion/link helper extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved customer-profile insert payloads, lead-to-customer link patches, sold-review fallback patches, and customer conversion success copy into named helpers. New-customer conversion and existing-customer linking now share the same auditable customer/linking rules before optional job creation.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Sales quote-to-job create payload extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved the job insert payload for approved quote conversion into a named job-create model helper. The page still owns the Supabase write, line/document copying, and activity recording, but the created job defaults, install address, material, quantity, notes, and initial status now live in one auditable launch helper.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Sales quote-line job-copy row shaping extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote-line-to-job-line row shaping into one helper model. PO number selection, material fallback, material labels, scope/details, quantity/unit normalization, and primary-line selection are now outside the page handler, while the page still owns the actual job-line inserts and legacy-schema retry.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Sales lead and quote intake payload extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved lead-create payloads, optional first-appointment payloads, lead-created activity summary copy, and intake success messaging into named helpers. The page still validates and writes the records, but the new lead/new quote intake data shape is now visible in one auditable place.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Sales quote-line save model extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote-line save modeling into a helper that owns quantity/sell/commission parsing, labor-vs-material defaults, customer-facing product/scope values, padding/product-source notes, review flags, and the final `sales_quote_lines` payload. The page still owns validation messaging, inserts/updates, totals sync, and activity recording.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Job Workspace line-item save row helper extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved `job_line_items` save-row shaping into a helper. Work-order/PO matching, optional material metadata, packet inclusion, quantities, and primary-line flags now live outside the Job Workspace save handler while the page still owns delete/insert and legacy-schema retry behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Job Workspace save-event builder extraction
- Source: `/jobs/[id]`, `src/lib/job-workspace-audit.ts`.
- Change: Moved Job Workspace save-event classification into a helper. Schedule-only updates, workflow-only updates, general job updates, and closeout audit events now share one auditable event builder while the page still owns the actual job save, schedule sync, and event insert call.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Job Workspace schedule sync row-selection extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved parent-job and PO schedule-entry row selection into helper models. Matching entries, active entries, stale entries, PO-specific entries, and generic stale schedule rows are now identified outside the page before the page performs the same normalized schedule writes.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Job Workspace save-model extraction
- Source: `/jobs/[id]`, `src/lib/job-workspace-audit.ts`.
- Change: Moved the Job Workspace save-state derivation and jobs-table update payload into helpers. The page still owns validation, Supabase writes, PO visit closeout writes, line-item refresh, schedule sync, event insertion, and data reload, but the launch-critical status/phase/closeout/date payload is now auditable in one place.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Job Workspace PO and continuation payload extraction
- Source: `/jobs/[id]`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved PO create-row shaping, PO route ordering, parent schedule-summary updates, continuation visit numbering, continuation schedule rows, and `job_po_visits` insert rows into helpers. The page still owns permissions, Supabase writes, fallback handling, schedule sync, history events, and reloads.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Job Workspace PO fallback wording cleanup
- Source: `/jobs/[id]`, `src/app/jobs/[id]/page.tsx`, `src/components/job-workspace-ui.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Stopped the job workspace from presenting the parent job number as a selected PO/work order when no PO section exists. The header and dispatch facts now show `Needs PO setup`, and the workspace summary uses `Parent Job` wording so the customer/project container stays distinct from the operational PO/work-order layer.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 530 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales material-line verifier alignment
- Source: `/sales`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Updated the authenticated browser verifier to match the current quote workspace language: `Add Material Line`, `Add material quote line`, and `Product / Style / Color`. The check now fails if retired `Add Material` or `Product / Color` wording returns, so the launch pass covers the UI the user actually sees.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, and authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures.

### Job material-line action wording cleanup
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`.
- Change: Renamed the selected-work-order material action from `Add Material` to `Add Material Line`, matching the quote workspace and clarifying that the button adds a material line to the active PO/work order rather than creating another PO.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 544 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job material-line click-through verifier
- Source: `/jobs/[id]?tab=materials`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Added browser coverage for the job materials tab. The verifier now checks that the job workspace uses `Add Material Line`, rejects retired `Add Material` wording, clicks the action, and confirms the `Material Line` modal opens without mutating data.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 546 checks / 0 warnings / 0 failures.

### Sales quote-line remove confirmation verifier
- Source: `/sales?workspace=quote`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Added non-destructive browser coverage for removing mistaken quote lines. The verifier now chooses a data-backed quote with lines, confirms the row-level `Remove quote line...` action exists, clicks it, and verifies the `Remove Quote Line` confirmation with `Remove Line` appears before any data-changing action can happen.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 560 checks / 0 warnings / 0 failures.

### Sales quote-line restore model extraction
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote-line removal activity, restore insert payload, restore update payload, and restore activity copy into named helper models. The page still owns Supabase writes, totals sync, data reload, and UI recovery state, but the delete/undo data shape is now auditable outside the large page component.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 560 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote-line removal and stage visibility polish
- Source: `/sales`, `src/components/sales-page-ui.tsx`.
- Change: Moved the quote-line remove action out of the far-right table column and into the line description itself, so mistaken lines such as placeholder `OTHER` material rows can be removed from the row the user is already reading. The quote sidebar stage card now uses readable stage tiles with titles instead of a tiny unlabeled progress strip.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 560 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote-line UI component extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-quote-lines-panel.tsx`.
- Change: Extracted the quote-line mini table, line type badge, and unified quote-lines panel into a dedicated component file. This keeps the quote-line UI and remove affordance together while reducing the broad Sales page UI component.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 560 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote sidebar component extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-quote-sidebar.tsx`.
- Change: Extracted quote readiness, quote stage, notes, handoff preview, and next-action sidebar panels into a dedicated component file. The Sales page still supplies all state and handlers, but the right-side quote workflow UI is now isolated and easier to review.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 560 checks / 0 warnings / 0 failures, and `git diff --check`.

### Jobs list repair wording verifier
- Source: `/jobs`, `src/components/jobs-page-ui.tsx`, `src/lib/jobs-page-helpers.ts`, `src/lib/installer-pay-page-helpers.ts`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Replaced terse repair labels with explicit launch wording: `Set date`, `Assign installer`, and `Add material line`. The authenticated browser verifier now rejects exact `Add material` and `Assign` repair labels on Jobs list routes, while the existing receive-material modal check remains non-destructive.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job Workspace PO table component extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`, `src/components/job-work-orders-panel.tsx`, `src/components/job-workspace-panel.tsx`.
- Change: Extracted the PO/work-order table and shared workspace panel wrapper into dedicated components. The Job Workspace still imports through the same UI barrel, but the PO/work-order launch surface now has its own file for schedule, edit, add-line, work-order PDF, and installer-packet actions.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job Workspace documents and financial panels extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`, `src/components/job-documents-panel.tsx`, `src/components/job-financials-panel.tsx`.
- Change: Extracted the Job Workspace Documents and Financials tab panels into dedicated component files while preserving the same re-export path from `job-workspace-ui.tsx`. The large workspace UI file now keeps less tab-specific table/rendering code, and document packet actions plus PO/work-order financial rows remain isolated for review.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job Workspace primitives, dispatch, and schedule extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`, `src/components/job-workspace-primitives.tsx`, `src/components/job-dispatch-tab-panel.tsx`, `src/components/job-schedule-tab-panel.tsx`.
- Change: Extracted reusable workspace primitives plus the Dispatch and Schedule tab panels into dedicated component files. The existing `job-workspace-ui.tsx` barrel still re-exports the same public names, while packet preview, work-order preview, dispatch reset, installer notes, and PO schedule edit buttons stay in isolated tab components.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job Workspace materials and closeout panel extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-ui.tsx`, `src/components/job-materials-tab-panel.tsx`, `src/components/job-closeout-panel.tsx`.
- Change: Extracted the Work Lines & Materials tab panel and the Closeout / History panel into dedicated component files. Quantity edit links, material-line edit buttons, add-line actions, closeout blocker messaging, audit timeline, and signature facts remain wired through the same props while the central Job Workspace UI file drops another launch-critical tab bundle.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote workspace header extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-quote-workspace-header.tsx`.
- Change: Extracted the quote workspace header, action rail, approval/create-job buttons, and quote tab strip into a dedicated component file. The Sales UI barrel still re-exports the same header name, keeping the page wiring stable while isolating the launch-critical quote workflow controls for review.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote tab panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-quote-tab-panels.tsx`.
- Change: Extracted the quote Pricing, Documents, Approval, and History tab panels into a dedicated component file. Labor pricing, quote document packet toggles, approval document links, and activity history remain wired through the same props, while the Sales UI barrel keeps the existing exports for the page.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote overview and handoff panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-quote-overview-handoff-panels.tsx`.
- Change: Extracted the quote overview metrics, work-order preview table, and handoff preview/action panels into a dedicated component file. The Sales UI barrel still re-exports the same names, while customer approval, quote handoff, work-order preview, and create-job actions keep the same props and data flow.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote customer, scope, and materials panel extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-quote-customer-scope-panels.tsx`.
- Change: Extracted the quote Customer, Work Scope, and Materials tab panels into a dedicated component file. Customer edit, quote-line add/edit/remove, and material-line add/edit/remove actions continue flowing through the same props, while the broad Sales UI file is smaller and the material/scope tabs are easier to review together.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales review action and modal extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-review-actions.tsx`.
- Change: Extracted lead repair actions, quote-line review modal, and price-rule review modal into a dedicated component file. Fix-details, fix-quote, packet-doc repair, create/open job, quote-line review/remove, and price-rule edit/deactivate controls keep the same handler props while the Sales UI shell drops another launch-critical modal bundle.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales pipeline panel and signal extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-pipeline-panel.tsx`.
- Change: Extracted the open-lead pipeline table, pipeline filter/search controls, stage summary tiles, and signal badge/action rendering into a dedicated component file. Lead row click-through, pipeline signal actions, and queue filtering keep the same props while the Sales UI barrel is now a thin re-export/shell instead of a broad page component.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales shared primitive extraction
- Source: `/sales`, `src/components/sales-page-ui.tsx`, `src/components/sales-page-primitives.tsx`.
- Change: Extracted shared Sales metric, readiness card, info block, and field wrapper primitives into a dedicated component file. Lead intake, details, touchpoints, quote editor, quote amount modals, price book, and pipeline readiness surfaces still import through the Sales UI barrel, but the primitive UI is now separated from the page shell.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales selected quote workspace model extraction
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved selected quote sell totals, status timeline, readiness/handoff models, and next-action selection into a named helper model. The page still owns the stateful actions for sending quotes, adding/reviewing lines, recording approval, creating customers/jobs, and opening linked jobs.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote-line wording polish
- Source: `/sales`, `src/components/sales-quote-line-editor-modal.tsx`, `src/components/sales-quote-lines-panel.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Tightened quote-line copy so material editing reads as a quote-line workflow, not PO creation. Quote-line tables now use `Line Details`, supporting text prefixes product and padding facts, and the footer action says `Add labor line` instead of a vague line-item action.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Sales quote workspace model module extraction
- Source: `/sales`, `src/lib/sales-page-helpers.ts`, `src/lib/sales-quote-workspace-model.ts`.
- Change: Moved quote status timeline, readiness checklist, handoff checklist, and selected-quote next-action model out of the general Sales helper into a dedicated quote workspace model module. `sales-page-helpers.ts` re-exports the same names so existing page/component imports stay stable.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 562 checks / 0 warnings / 0 failures, and `git diff --check`.

### Schedule board panel extraction
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`, `src/components/schedule-board-panel.tsx`.
- Change: Extracted the schedule board into a dedicated component file while keeping the same barrel export from `schedule-page-ui.tsx`. Week navigation, all/installer/office schedule modes, compact day cards, time-grid lane layout, installer filters, office staff filters, and selected-item handlers remain wired through the same props.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `git diff --check`.

### Schedule selection panel extraction
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`, `src/components/schedule-selection-panel.tsx`.
- Change: Extracted the right-side selected schedule detail panel into a dedicated component file. Selected work-order facts, office appointment facts, day summary, next work days, edit-installer action, and job/lead links keep the same props while the remaining schedule UI file now focuses on modal workflows.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `git diff --check`.

### Schedule modal extraction and barrel cleanup
- Source: `/schedule`, `src/components/schedule-page-ui.tsx`, `src/components/schedule-modals.tsx`.
- Change: Moved the day agenda modal and assign-installer modal into a dedicated component file. `schedule-page-ui.tsx` is now a 5-line compatibility barrel for the schedule header, sidebar, board, selection panel, and modals instead of a mixed component file.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `git diff --check`.

### Quote line delete action and material wording polish
- Source: `/sales?leadId=...&workspace=quote`, `src/components/sales-quote-lines-panel.tsx`, `src/components/sales-confirmation-modals.tsx`, `src/components/sales-quote-sidebar.tsx`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Moved quote-line removal into an explicit table action column labeled `Delete`, shortened the delete confirmation copy, changed the quote material action to `Add Material Quote Line`, and tightened the quote stage sidebar from clipped status boxes into readable status rows. The verifier now checks the clearer material and delete actions.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job closeout modal extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-modals.tsx`, `src/components/job-closeout-modals.tsx`.
- Change: Extracted the closeout workflow and closeout confirmation modals into a dedicated component file while preserving the same exports through `job-workspace-modals.tsx`. The main job modal bundle is smaller and closeout/waiver behavior remains isolated for review.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `git diff --check`.

### Job material modal extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-modals.tsx`, `src/components/job-material-modals.tsx`.
- Change: Extracted the material line editor and saved-material library modal into a dedicated component file while preserving the same exports through `job-workspace-modals.tsx`. PO-linked material editing, receive date, location, saved material lookup, and catalog save controls are now isolated from other job workspace modals.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `git diff --check`.
### Job quick-edit modal extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-modals.tsx`, `src/components/job-quick-edit-modal.tsx`.
- Change: Extracted install address/date, arrival window, installer, labor/scope, and installer-notes quick-edit modal into a dedicated component file while preserving the same re-export through `job-workspace-modals.tsx`. The remaining workspace modal bundle is now mostly document delete, dispatch reset, and installer notes.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `git diff --check`.
### Job document, dispatch, and notes modal extraction
- Source: `/jobs/[id]`, `src/components/job-workspace-modals.tsx`, `src/components/job-document-dispatch-modals.tsx`.
- Change: Extracted job document delete, dispatch/packet reset, and installer note dialogs into a dedicated module. `job-workspace-modals.tsx` is now a 13-line compatibility export file instead of a mixed modal implementation bundle.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 564 checks / 0 warnings / 0 failures, and `git diff --check`.
### Quote line and work-order wording hardening
- Source: `/sales`, `src/components/sales-quote-customer-scope-panels.tsx`, `src/components/sales-quote-overview-handoff-panels.tsx`, `src/lib/sales-page-helpers.ts`, `scripts/verify-launch-clickthrough.mjs`.
- Change: Standardized the remaining sales material action to `Add Material Quote Line`, changed quote work-order preview from `Area / Notes` to `Rooms / Areas`, and stopped using the install address as a fallback in that column. Missing room/area data now reads `Area not set` so it is visible data to fix rather than misleading context.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Financial manual balance modal extraction
- Source: `/financials`, `src/components/financials-balance-modals.tsx`, `src/components/financial-manual-balance-modal.tsx`.
- Change: Split manual balance adjustment into its own focused modal file and kept `financials-balance-modals.tsx` as the balance queue plus compatibility export. This separates the accounting queue from the manual invoice adjustment workflow without changing the caller API.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Jobs page action modal extraction
- Source: `/jobs`, `src/components/jobs-page-ui.tsx`, `src/components/jobs-page-modals.tsx`.
- Change: Split delete-job confirmation, quick job update, and receive-material confirmation modals out of the jobs table/sidebar UI file. The jobs page UI file now stays focused on the list, filters, rows, and sidebar while preserving the existing exports used by `/jobs`.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Admin access modal extraction
- Source: `/admin`, `src/components/admin-page-ui.tsx`, `src/components/admin-access-modals.tsx`.
- Change: Split user invite, access edit, and setup/reset email confirmation modals out of the admin panels/activity file. Admin page UI is now focused on team metrics, user rows, settings, and recent activity, while access mutation dialogs live in their own module.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Dispatch modal extraction
- Source: `/dispatch`, `src/components/dispatch-page-ui.tsx`, `src/components/dispatch-modals.tsx`.
- Change: Split dispatch/email confirmation and reviewed/dispatched reset dialogs out of the dispatch board/detail UI file. The dispatch page UI now stays focused on route boards, installer groups, editable dispatch rows, and packet actions.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Customer detail UI extraction
- Source: `/customers/[id]`, `src/components/customer-detail-ui.tsx`, `src/components/customer-profile-ui.tsx`, `src/components/customer-job-financial-ui.tsx`.
- Change: Split customer profile/edit/customer-document/account-pulse UI away from customer jobs/invoices panels. `customer-detail-ui.tsx` is now a compatibility export file, while the customer job panel keeps the PO/work-order rows visible for customer -> job -> PO review.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer pay group review extraction
- Source: `/installer-pay`, `src/components/installer-pay-page-ui.tsx`, `src/components/installer-pay-group-ui.tsx`.
- Change: Split the detailed installer weekly bill review modal and pay-line table out of the installer-pay workspace summary. The page UI now owns the weekly installer list and summary metrics, while the review/export/pay-note workflow lives in its own focused component file.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### New job form section extraction
- Source: `/jobs/new`, `src/components/new-job-page-ui.tsx`, `src/components/new-job-form-sections.tsx`.
- Change: Split the new-job customer/type/material/PO preview form and material-readiness sidebar out of the sales-handoff/intake context panels. The new job UI is now separated into launch context, duplicate-job guardrails, and the actual operational job form.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Calls detail panel extraction
- Source: `/calls`, `src/components/calls-page-ui.tsx`, `src/components/calls-detail-panel.tsx`.
- Change: Split the selected call detail panel for schedule, closeout, and follow-up actions out of the calls queue/table UI. The calls page component now focuses on queue filters and row tables while the right-side action/detail surface is isolated.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer pay rates table/modal extraction
- Source: `/installer-pay/rates`, `src/components/installer-pay-rates-page-ui.tsx`, `src/components/installer-pay-rates-table.tsx`.
- Change: Split the rate book table, reusable rate inputs, unit selector, and rate editor modal out of the installer pay rates workspace shell. The rates page now keeps admin gating, starter-line controls, and the new-rate panel separate from the editable rate table/modal workflow.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Dispatch board extraction
- Source: `/dispatch`, `src/components/dispatch-page-ui.tsx`, `src/components/dispatch-board-panel.tsx`.
- Change: Split the compact dispatch board summary, date controls, work-order preview action, crew status rows, and dispatch action buttons out of the detailed route assignment table. `dispatch-page-ui.tsx` preserves the same export for the dispatch page while the remaining file focuses on assignment/edit tools.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Dispatch route details extraction
- Source: `/dispatch`, `src/components/dispatch-page-ui.tsx`, `src/components/dispatch-route-details-panel.tsx`.
- Change: Moved the detailed route assignment table, route/installer/arrival inline edits, packet links, customer address repair action, and clear-dispatch action into a dedicated route details panel. `dispatch-page-ui.tsx` is now a small compatibility export file for board, route details, and modal pieces.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Jobs workspace table extraction
- Source: `/jobs`, `src/components/jobs-page-ui.tsx`, `src/components/jobs-workspace-table.tsx`.
- Change: Split the jobs table, sortable headers, customer/schedule/material cells, receive-material action, closeout link, and delete action out of the jobs workspace panel. The jobs page UI now owns filters, search, queue tabs, and summary sidebar while row-level rendering lives in a focused table component.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer pay review table extraction
- Source: `/installer-pay`, `src/components/installer-pay-group-ui.tsx`, `src/components/installer-pay-review-table.tsx`.
- Change: Split the weekly installer bill review table, pay-line display, row status controls, adjustment notes, repair links, and per-row save actions out of the group modal/header component. The group file now focuses on modal framing, summary counts, preview/export controls, and export readiness.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### App shell navigation/menu extraction
- Source: global shell, `src/components/app-shell.tsx`, `src/components/app-shell-navigation.tsx`, `src/components/app-shell-menus.tsx`.
- Change: Split sidebar/mobile navigation, quick-add actions, and account menu rendering out of the global app shell. `app-shell.tsx` now owns route state, role filtering, back behavior, and shell composition while the launch-visible navigation/menu surfaces live in focused components.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Schedule compact week board extraction
- Source: `/schedule`, `src/components/schedule-board-panel.tsx`, `src/components/schedule-compact-week-board.tsx`.
- Change: Split the `All work` compact six-day schedule board out of the timed installer/office grid component. The main board file now owns toolbar controls and the time-grid view, while the compact operational week cards live in a focused component for future fit/polish work.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer documents panel extraction
- Source: `/installers/[id]`, `src/components/installer-detail-ui.tsx`, `src/components/installer-documents-panel.tsx`.
- Change: Split installer document checklist, upload controls, secure document view/delete rows, and required-document status out of the profile primitives file. `installer-detail-ui.tsx` now stays focused on profile cards, field primitives, section pills, metrics, and the secure profile photo preview.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Job PO manage modal extraction
- Source: `/jobs/[id]`, `src/components/job-po-modals.tsx`, `src/components/job-po-manage-modal.tsx`.
- Change: Split PO manage/delete/continuation-visit controls out of the PO creation modal bundle. `job-po-modals.tsx` now focuses on Add PO and Service PO creation, while multi-day visit management and delete guardrails live in a dedicated PO manage modal.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Customer document email modal extraction
- Source: `/customers/[id]`, `src/components/customer-profile-ui.tsx`, `src/components/customer-document-email-modal.tsx`, `src/components/customer-detail-ui.tsx`.
- Change: Split the customer-facing document email confirmation and attachment checklist out of the remaining customer profile component. `customer-profile-ui.tsx` now stays focused on customer identity/editing and account pulse, while the job document email workflow lives in a focused modal module.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Customer profile edit modal extraction
- Source: `/customers/[id]`, `src/components/customer-profile-ui.tsx`, `src/components/customer-profile-edit-modal.tsx`, `src/components/customer-detail-ui.tsx`.
- Change: Split the profile edit dialog, field primitive, and customer profile input styling into a dedicated modal module. The remaining customer profile component is now down to profile summary, mini metrics, and account pulse display.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales quote line editor section extraction
- Source: `/sales`, `src/components/sales-quote-line-editor-modal.tsx`, `src/components/sales-quote-line-editor-sections.tsx`.
- Change: Split material quote-line fields, labor catalog fields, and shared quantity/pricing fields out of the quote-line editor shell. The modal file now coordinates dialog state and save actions, while the material/labor form sections are isolated for future quote builder UX polish.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales price book section extraction
- Source: `/sales`, `src/components/sales-price-book-modal.tsx`, `src/components/sales-price-book-sections.tsx`.
- Change: Split salesperson commission defaults and reusable pricing rules out of the price book modal shell. The price book wrapper now owns only modal framing/message state, while the two pricing workflows are named and isolated for future launch polish.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales quote modal grouping extraction
- Source: `/sales`, `src/components/sales-quote-modals.tsx`, `src/components/sales-quote-amount-modals.tsx`, `src/components/sales-quote-approval-notes-modals.tsx`.
- Change: Split the quote total/amount editing modals away from quote notes/approval confirmation modals. The existing `sales-quote-modals.tsx` import path is now a small compatibility export, so the sales page contract is preserved while each quote modal group has clearer ownership.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Calls queue table extraction
- Source: `/calls`, `src/components/calls-page-ui.tsx`, `src/components/calls-queue-tables.tsx`.
- Change: Split schedule, follow-up, and closeout call tables out of the calls queue shell. `calls-page-ui.tsx` now owns queue heading, tab links, and table selection wiring, while row-level rendering and contact/status cells live in a dedicated table component module.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Financials overview and receivables extraction
- Source: `/financials`, `src/components/financials-page-ui.tsx`, `src/components/financials-overview-sections.tsx`.
- Change: Split the financial overview metrics, open balance trend, cash summary, and customer receivables list out of the shared financial primitive helper file. `financials-page-ui.tsx` now stays focused on tiny reusable financial fields/readouts/badges used by modals, while page-level overview and receivables rendering has a dedicated owner.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Financial balance queue table extraction
- Source: `/financials`, `src/components/financials-balance-modals.tsx`, `src/components/financial-balance-queue-table.tsx`.
- Change: Split the customer balance queue table, customer repair links, invoice amount cells, job-count links, and pagination controls out of the balance queue modal shell. The modal now owns filters and summary readouts, while row-level receivables behavior lives in a focused table component.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales review modal extraction
- Source: `/sales`, `src/components/sales-review-actions.tsx`, `src/components/sales-review-modals.tsx`, `src/components/sales-page-ui.tsx`.
- Change: Split quote-line and price-rule review dialogs out of the lead repair action strip. `sales-review-actions.tsx` now stays focused on compact lead/customer/job repair actions, while review dialog behavior has a dedicated modal module re-exported through the existing sales UI barrel.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales price rule section extraction
- Source: `/sales`, `src/components/sales-price-book-modal.tsx`, `src/components/sales-price-book-sections.tsx`, `src/components/sales-price-rule-section.tsx`.
- Change: Split the price-rule editor, amount guardrail, and active rule table out of the salesperson commission section file. The price book modal still owns the same public props, while commission defaults and reusable quote pricing rules now have separate component owners.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales lead touchpoints section extraction
- Source: `/sales`, `src/components/sales-lead-touchpoints-modal.tsx`, `src/components/sales-lead-touchpoint-sections.tsx`.
- Change: Split visits/follow-ups, measure floor-plan uploads, and activity history/add-activity forms out of the touchpoints modal shell. The modal now only frames the lead touchpoints workspace, while appointments and activity logging have named section owners.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Calls workflow modal grouping extraction
- Source: `/calls`, `src/components/calls-workflow-modals.tsx`, `src/components/calls-schedule-modal.tsx`, `src/components/calls-closeout-modals.tsx`.
- Change: Split the calls schedule dialog away from closeout survey/waiver dialogs. The old workflow-modal import path remains a small compatibility export so the calls page contract stays stable, while schedule and closeout call workflows now have separate component owners.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Quote material PO attachment polish
- Source: `/sales`, `/jobs/[id]`, `/jobs`, `/calls`, `src/components/sales-quote-line-editor-sections.tsx`, `src/components/job-material-modals.tsx`.
- Change: Changed quote material entry from a generic Add Material action into an Attach Material flow that selects the target work-order group, copies the group material/quantity/unit defaults, and blocks saving orphan material rows when work-order groups exist. Job material dates now behave as received/expected dates: today or earlier makes material ready in Jobs and Calls, while future dates keep the PO awaiting material until the date arrives.
- Verified: `npm.cmd run lint`, `npm.cmd run launch:check`, authenticated browser click-through with 41 pages / 571 checks / 0 warnings / 0 failures, and `git diff --check`.
### Jobs list queue and summary helper cleanup
- Source: `/jobs`, `src/app/jobs/page.tsx`, `src/lib/jobs-page-helpers.ts`.
- Change: Moved queue-tab grouping, summary counts, current-date formatting, and today's scheduled-job slicing out of the page component and into Jobs page helpers. The page now keeps data loading and user actions local while reusable display derivation has a named owner.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer profile pay summary helper cleanup
- Source: `/installers/[id]`, `src/app/installers/[id]/page.tsx`, `src/lib/installer-detail-page-helpers.ts`.
- Change: Moved linked-job totals and weekly installer-pay grouping out of the profile page and into installer detail helpers. The page now reads the pay summary and workload model instead of rebuilding week buckets inline.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 44 pages / 603 checks / 0 warnings / 0 failures, and `git diff --check`.
### Calls follow-up action helper cleanup
- Source: `/calls`, `src/app/calls/page.tsx`, `src/lib/calls-page-helpers.ts`.
- Change: Moved follow-up snooze/clear row construction and user-facing result copy into Calls helpers. The page now saves the action without duplicating snooze-day policy or dismissed-state wording inline.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Jobs Awaiting Material queue wording
- Source: `/jobs`, `src/lib/job-views.ts`, `src/lib/jobs-page-helpers.ts`, `/calls`.
- Change: Kept Awaiting Material as a stable Jobs queue and clarified its intent: POs stay there while material is missing or future-dated, then move to Calls for scheduling once received today or earlier.
- Change: Corrected the queue metadata fallback so malformed/unknown job views resolve visually to Open Jobs rather than the Awaiting Material label.
- Verified: `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Multi-day PO visit schedule display
- Source: `/jobs/[id]`, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`, `database/job-po-visit-continuation.sql`.
- Change: Added a shared PO scheduled-visit display model so continuation visits no longer collapse to the first date inside the Job Workspace. Work Orders, Schedule, Dispatch, and Financials now summarize multi-day PO schedules, the Schedule tab renders continuation days as separate PO visit rows, and the PO manage modal can remove an incorrectly added continuation visit while refreshing the parent job schedule summary.
- Launch boundary: continuation visits are now visible scheduling/dispatch dates for a PO. Closeout and installer pay are still PO-level workflows; a future production model can split closeout/pay by visit/day if Next Step decides that detail is needed operationally.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales material work-group matching helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote material work-group matching out of the oversized Sales route. Matching by durable quote work-group id, material, and room/area scope now lives beside the quote work-group option builder, while the route only applies the selected group to form state.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Sales workspace URL helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved sales workspace URL construction and intake-flag clearing into shared helpers. Lead/quote deep links still push the same browser history entries, but the route no longer hand-builds `leadId`, `workspace`, `newLead`, `newQuote`, and `focus` query handling inline.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, and `git diff --check`.
### Sales quote-line edit draft helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote-line edit draft hydration out of the oversized Sales route and into the Sales page helpers. Editing a material or labor quote line still opens the same form state, but product-source parsing, catalog defaults, padding details, quantity/unit, pricing, and work-group matching now have a named helper owner.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Sales price-rule edit draft helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved price-rule edit draft hydration out of the Sales route and into the Sales page helpers. Editing a price rule still loads the same material, product, unit, rate, commission, and note fields, but the row-to-form mapping is no longer inline route logic.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Sales appointment edit draft helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved appointment edit draft hydration out of the Sales route and into the Sales page helpers. Editing an appointment still preserves type, date/time fallback, and notes, but the route no longer parses appointment dates inline.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Sales price-rule save model helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved price-rule save validation and payload construction out of the Sales route. Required material, numeric rate validation, minimum/default quote guardrails, and Supabase payload shaping now live beside the price-rule edit helper.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Sales quote totals status helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved quote total synchronization policy out of the Sales route. Manual quote totals are still preserved, calculated line totals still update the lead, and lead status still advances to Quote Ready or back to Measured under the same rules, but the policy is now a named helper.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Job workspace line-picker helper cleanup
- Source: `/jobs/[id]`, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved line-picker validation, picked line conversion, primary-material merging, and success copy out of the Job Workspace route. Adding picked labor/material rows to a PO still behaves the same, but the PO-line creation policy now has a shared helper owner.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Work-order packet display helper cleanup
- Source: `/api/work-orders/[id]/packet`, `src/app/api/work-orders/[id]/packet/route.ts`, `src/lib/work-order-packet-display.ts`.
- Change: Moved packet line sorting, PO grouping, material detail formatting, and scope-line generation out of the PDF route and into the packet display helper. The route still owns auth, data fetching, and PDF drawing, while PO/work-order packet display policy now has a reusable owner for print/preview consistency.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, and `git diff --check`.
### Jobs material-first queue polish
- Source: `/jobs`, `src/lib/jobs-page-helpers.ts`, `src/components/jobs-workspace-table.tsx`.
- Change: Adjusted Jobs queue action priority so POs waiting on material show Receive material before schedule/installer blockers. Rows that are still awaiting material now show schedule as "After material" and the window line as "Material pending," keeping the user in the correct workflow until the received/expected date makes the job ready for Calls scheduling.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Portal email sender consolidation
- Source: `/dispatch`, `/jobs/[id]`, `src/lib/server-auth-email.ts`, `src/app/api/work-orders/batch-packets/email/route.ts`, `src/app/api/jobs/[id]/customer-documents-email/route.ts`.
- Change: Centralized Resend email delivery with optional attachments in the shared server email helper. Installer packet emails and customer document emails now use the same sender path after their workflow-specific validation, so the codebase has one obvious place for provider/from-address behavior.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Job Workspace PO context helper cleanup
- Source: `/jobs/[id]`, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved active PO selection, per-section PO/material status context, PO manage modal target construction, and PO schedule editor draft construction out of the oversized Job Workspace render block. Work-order actions still open the same modals and preserve PO/work-order numbering, material attachment counts, schedule visits, dispatch status, and financial work-order status rows.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Job Workspace dispatch reset helper cleanup
- Source: `/jobs/[id]`, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved Job Workspace packet-print/dispatch reset patch construction, event payload construction, request labels, and success copy into shared helpers. The route still performs the same job update, PO visit reset, PO status reset, audit event write, and data refresh, but the reset policy is no longer embedded in the page.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer pay status payload helper cleanup
- Source: `/installer-pay`, `src/app/installer-pay/page.tsx`, `src/lib/installer-pay-page-helpers.ts`.
- Change: Moved installer pay review/export payload construction out of the route and into the installer pay helpers. The same installer/date/pay validation, required pay-note guardrail for custom or adjusted pay, compact pay-line note cleanup, pay-line snapshot generation, approval timestamp, and exported timestamp policy now live beside the pay-line display and printable bill helpers.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer pay Xero text helper cleanup
- Source: `/installer-pay`, `src/app/installer-pay/page.tsx`, `src/lib/installer-pay-page-helpers.ts`.
- Change: Moved tab-delimited Xero bill text construction out of the route and into the installer pay helpers. Xero rows now reuse the same compact PO/job/customer/pay-line description helper and persisted pay-line snapshot policy as printable bills, while the page only copies the prepared text.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales quote material work-group save helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved material quote-line save guardrails and quote work-group id resolution out of the oversized Sales route. Material quote lines still require a valid labor/install work-order group before saving, durable quote work-group ids are still persisted when available, schema fallback behavior is unchanged, and new labor lines still receive a durable quote work-group id.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales lost quote lifecycle helper cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved auto-expired quote in-memory status updates, scheduled appointment cleanup, and user-facing expiration success copy into Sales helpers. The route still performs the same quote-expiration write, scheduled-appointment cancel write, and activity insert, while the Lost quote lifecycle display/state policy now has a named helper owner.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Customer profile save model helper cleanup
- Source: `/customers/[id]`, `src/app/customers/[id]/page.tsx`, `src/lib/customer-profile-model.ts`.
- Change: Moved customer profile validation and save payload shaping into the customer profile model. Customer name, phone, email, address, dedicated primary contact payload, structured primary address payload, and contact-line note cleanup now share one save model, while the route still performs the same customer, `customer_contacts`, and `customer_addresses` writes.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Financials manual balance save model helper cleanup
- Source: `/financials`, `src/app/financials/page.tsx`, `src/lib/financials-page-helpers.ts`.
- Change: Moved manual open-balance adjustment validation and invoice update payload shaping out of the Financials route. The page still owns permissions, Supabase invoice updates, customer financial rollup rebuilds, modal closing, and reloads, while the helper now owns the selected-balance guardrails, money parsing, adjustment-note construction, invoice/contact fallback policy, and last-sync payload.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Financials customer rollup helper cleanup
- Source: `/financials`, `src/app/financials/page.tsx`, `src/lib/financials-page-helpers.ts`.
- Change: Moved the invoice-to-customer-financial snapshot rollup out of the Financials route. Manual balance saves still fetch the same invoice rows and use the same customer financial upsert/fallback path, while the helper now owns invoice totals, amount-paid totals, balance totals, status rollup, invoice-id summary, contact fallback, and last-sync selection.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Xero invoice job-match helper cleanup
- Source: `/financials`, `src/app/financials/page.tsx`, `src/lib/xero-financial-import.ts`.
- Change: Moved Xero invoice-to-job match orchestration into the Xero financial import helper. The Financials route still fetches the same existing jobs and line items, while the helper now owns the one-match-per-job claim set, explicit job-number reference preference, logical work/date/address match fallback, and match result shaping for import previews.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Reports derived model helper cleanup
- Source: `/reports`, `src/app/reports/page.tsx`, `src/lib/reports-page-helpers.ts`.
- Change: Moved report view model derivation out of the Reports route. The route still loads jobs, PO schedule rows, line items, and financial rows the same way, while the helper now owns installer option lists, date-range work-order rows, closed production rows, financial date filtering, financial summary totals, daily production rows, and production quantity totals.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer profile save model helper cleanup
- Source: `/installers/[id]`, `src/app/installers/[id]/page.tsx`, `src/lib/installer-detail-page-helpers.ts`.
- Change: Moved installer profile edit validation and update payload shaping out of the Installer detail route. The page still owns permissions, Supabase updates, reloads, edit-mode state, and success/error messages, while the helper now owns required name validation, optional phone/email validation, and normalized installer profile payload construction.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Calls schedule-entry sync helper cleanup
- Source: `/calls`, `src/app/calls/page.tsx`, `src/lib/calls-page-helpers.ts`.
- Change: Moved Calls schedule-entry matching, update/insert payload construction, and stale schedule-entry cleanup id selection into the Calls helper. The route still owns PO/job schedule writes, `job_schedule_entries` upsert/deactivation calls, and job events, while the helper now owns the PO/work-order schedule note policy and duplicate cleanup model.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Documents office upload model helper cleanup
- Source: `/documents`, `src/app/documents/page.tsx`, `src/lib/documents-page-helpers.ts`.
- Change: Moved office-library upload validation and protected storage path construction out of the Documents route. The page still owns the Supabase storage upload, file input reset, refresh state, and user-facing messages, while the helper now owns required-file validation, shared upload-policy validation, and durable office-library storage path shaping.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Dispatch ready-action helper cleanup
- Source: `/dispatch`, `src/app/dispatch/page.tsx`, `src/lib/dispatch-page-helpers.ts`.
- Change: Moved Dispatch ready-job selection and packet-email target fallback into Dispatch helpers. The route still owns the mark-dispatched and packet-email API calls, job-event writes, installer-email redirect, reloads, and messages, while the helper now owns action-specific ready filtering and installer email/id selection for PO/work-order packet actions.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer pay weekly submit model cleanup
- Source: `/installer-pay`, `src/app/installer-pay/page.tsx`, `src/lib/installer-pay-page-helpers.ts`.
- Change: Moved weekly installer-bill submit validation, exported payload construction, and duplicate-week scope grouping into installer pay helpers. The route still owns the Supabase duplicate lookup, exported upsert/fallback, reload, and messages, while the helper now owns the PO/work-order export-ready model used by weekly bill submission.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Sales auto-expired quote persistence model cleanup
- Source: `/sales`, `src/app/sales/page.tsx`, `src/lib/sales-page-helpers.ts`.
- Change: Moved auto-expired quote persistence model construction into Sales helpers. The route still owns the Supabase quote status update, scheduled appointment cancellation, activity insert, and load-state refresh, while the helper now owns expired lead ids, expiration timestamp, and Lost Quote activity rows.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Installer pay assignment save model cleanup
- Source: `/installer-pay`, `src/app/installer-pay/page.tsx`, `src/lib/installer-pay-page-helpers.ts`.
- Change: Moved installer-pay assignment validation, active schedule-row selection, and schedule/job update payload construction into installer pay helpers. The route still owns permission checks, Supabase schedule/job writes, missing-table fallback behavior, reloads, and messages.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Job Workspace document delete model cleanup
- Source: `/jobs/[id]`, `src/app/jobs/[id]/page.tsx`, `src/lib/job-detail-page-helpers.ts`.
- Change: Moved job-document delete safety and event modeling into Job Workspace helpers. The route still owns admin permission checks, protected storage deletion, `job_documents` row deletion, job-event writes, reloads, and messages, while the helper now owns storage-path guardrails, delete event payload, and success copy.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check`.
### Login auth feedback polish
- Source: `/login`, `src/app/login/page.tsx`, `src/components/login-page-ui.tsx`, `src/components/feedback-state.tsx`.
- Change: Failed password/email sign-in now shows a clear visible danger alert with launch-safe copy instead of relying on a quiet neutral feedback message or raw provider text. Password setup, signup, and reset messages now use explicit success/warning/danger tones through the shared feedback component.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check` with local dev server route checks, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.
### Customer quote preview label and area polish
- Source: `/sales`, customer quote preview/print flow, `src/lib/sales-page-helpers.ts`, `src/components/customer-quote-preview-modal.tsx`, `src/lib/customer-quote-print-html.ts`.
- Change: Customer-facing quote preview and print/PDF output now use a clean quote-line label helper that favors catalog/product/scope names instead of internal bucket prefixes like `Other / ...` or redundant flooring categories. The `Quoted Area` summary now prefers the primary install labor line before prep/removal/add-on quantities, so incidental items like skim coat no longer override the main work-order quantity when an install line is present.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.
### Sales needs and work-queue label polish
- Source: `/sales`, `/jobs`, `/calls`, `src/components/sales-pipeline-panel.tsx`, `src/lib/job-views.ts`, `src/lib/calls-page-helpers.ts`, `src/app/calls/page.tsx`.
- Change: Kept the workflow boundaries unchanged: Jobs remains the operational PO/work-order list, Calls remains the contact-action queue, and Sales remains lead/quote readiness. Reduced jargon by renaming the Sales `Signals` column to `Needs`, making the no-action state quieter (`No needs` / `No urgent needs`), changing `No job` to `Job needed`, renaming the Jobs open queue to `Open Work Orders`, and clarifying Calls follow-ups as `Follow-Up Calls`.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.
### Sales undo/recovery copy polish
- Source: `/sales`, `src/app/sales/page.tsx`, `src/components/sales-page-ui.tsx`.
- Change: Confirmed the yellow recovery area is memory-only UI state, not a hidden data archive: it stays until restored, replaced by a newer change of the same type, hidden by selecting another lead, or cleared by page reload/navigation. It tracks the latest stage change, latest deleted quote line, and latest edited quote line separately. Copy now labels the area as `Undo Available` / `Latest reversible changes` and uses clearer actions like `Restore Deleted Line` and `Undo Line Edit`.
- Verified: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run launch:check`, authenticated browser click-through with 47 pages / 655 checks / 0 warnings / 0 failures, and `git diff --check` with CRLF warnings only.
### QA/Codex disposable data cleanup
- Source: Supabase launch data, `scripts/audit-qa-test-data.mjs`, `exports/cleanup/qa-test-data-audit-2026-06-02T11-59-07-543Z.json`, `exports/cleanup/qa-test-data-cleanup-backup-2026-06-02T11-59-27-764Z.json`, `exports/cleanup/qa-test-data-audit-2026-06-02T11-59-55-158Z.json`.
- Change: Added a manifest-backed QA/test data audit and cleanup utility. The audit found 8 disposable QA/Codex customers, 5 sales leads, 15 quote lines, 1 appointment, and 28 activity rows, with no linked jobs, invoices, customer financials, job events, POs, or installer pay rows. Cleanup deleted only the unblocked disposable rows, wrote a backup manifest first, and a follow-up read-only audit confirmed zero remaining QA/Codex marker rows.
- Verified: `node scripts\audit-qa-test-data.mjs` with Supabase access after cleanup returned 0 matched customers, leads, jobs, invoices, financials, POs, pay rows, quote lines, appointments, lead activity, and lead documents.
### Human/data review scope
- Source: Remaining launch data review, historical cleanup reports/scripts, Financials import previews, Jobs/Sales/Installer Pay queues.
- Meaning: This is not hidden code work. It is the final human judgment pass for real business rows where the app cannot safely infer intent. It includes malformed imports, duplicate-looking jobs, questionable service POs, missing customer/job info, installer pay gaps, quote grouping oddities, and imported financial rows that need a person to decide whether to correct, merge, delete, or leave alone.
- Launch policy: Disposable test data can be deleted after a manifest-backed dependency audit. Real customer/job data should not be archived to hide bad data; it should be corrected/deleted only when the business intent is clear. Items that are ambiguous stay in review reports/queues instead of being silently changed.
- Current read-only audit results: duplicate-looking jobs returned 0 groups; service/PO review returned 3 rows (`413255-S`, `413256-S`, `413319-S`); PO state review returned the same 3 service rows; imported-job interpretation returned 6 review rows (`413256`, `413261`, `413263`, `413272`, `413319`, `413330`). These are business-review items, not automatic cleanup candidates.
### Seeded end-to-end write-through plan
- Source: `scripts/seed-qa-workflow-jobs.mjs`, `scripts/verify-qa-workflow-jobs.mjs`, `scripts/verify-qa-workflow-mutations.mjs`, `scripts/audit-qa-test-data.mjs`.
- Reusable procedure: create the disposable seed batch with a unique marker, verify baseline workflow fixtures, perform the write-through actions for quote approval/job creation, scheduling/dispatch, closeout, installer pay export, and financial linkage, run mutation verification, then clean the seed batch with a manifest-backed cleanup path.
### Seeded end-to-end write-through proof
- Source: `scripts/seed-qa-workflow-jobs.mjs`, `scripts/apply-qa-workflow-mutations.mjs`, `scripts/verify-qa-workflow-jobs.mjs`, `scripts/verify-qa-workflow-mutations.mjs`, `scripts/audit-qa-test-data.mjs`.
- Change: Completed the disposable QA workflow proof. The seed created 7 customers, 2 sales leads including the disposable Lost quote, 6 jobs, 6 POs, 4 schedule rows, 4 PO visits, 10 job line items, 3 quote lines, 1 installer pay review, 1 invoice, and 1 customer financial row. Baseline verification passed against manifest-created job numbers, then write-through mutations verified dispatch, PO visit/PO closeout, installer pay export, quote-to-job linkage, and lost quote status.
- Cleanup: Seed rows were deleted with a backup manifest and the explicit seeded-workflow cleanup flag. Final audit `exports/cleanup/qa-test-data-audit-2026-06-02T12-14-50-197Z.json` shows 0 matching QA/Codex rows across customers, leads, jobs, invoices, financials, POs, schedule rows, visits, line items, pay rows, documents, and job events.
### Login remember-email and reporting quantity final polish
- Source: `/login`, `/reports`, shared operational report helpers, `src/app/login/page.tsx`, `src/lib/operational-workspace.ts`.
- Change: The login page now updates the remembered email on sign-in submit and password reset request when `Remember email on this device` is enabled, not only after a successful session. Reporting production quantities now prefer the main install labor line and exclude prep/skim/level/add-on support lines so incidental quote/work-order lines do not inflate installed production totals.
### Quote line editor final modal polish
- Source: `/sales`, quote line editor modal, `src/components/sales-quote-line-editor-modal.tsx`, `src/components/sales-quote-line-editor-sections.tsx`, `src/app/sales/page.tsx`.
- Change: The shared quote-line editor is tighter and clearer: material responsibility is a compact dropdown, material-only/supply-only routing is explicit when no labor work order exists, and quantity/unit now use one compact `Quantity / Unit` control across applicable quote-line dialogs.
### Release SQL order alignment
- Source: `README.md`, `SUPABASE-SQL-RUNBOOK.md`.
- Change: Aligned the README release SQL list with the full Supabase runbook so launch setup includes sales quote work groups, follow-up actions, installer pay line snapshots, PO/work-order foundation/hardening/import cleanup, interpretation cleanup, PO visit continuation, reconciliation, RLS hardening, and storage upload limits.
## Active launch review notes
- Login wrong-password feedback: handled and verified; keep only for final review confirmation.
- Quote preview line labels/categories: handled and verified for customer preview/print; internal builder labels intentionally unchanged pending broader catalog taxonomy work.
- Quote/job quantity source: handled and verified for quote summary by preferring install labor quantity before incidental add-on lines.
- Sales stage/signals clarity: handled and verified with wording/weight polish; no broad redesign or workflow change.
- QA/test/Codex data cleanup: handled with manifest-backed audit, backup, cleanup, and zero-remaining verification.
- Human/data review scope: defined; remaining work is the real-business-data judgment pass, not a hidden code blocker.
- Jobs vs Calls workflow overlap: handled and verified as copy/label clarification; queue logic intentionally unchanged because Jobs is operational state and Calls is contact-action work.
- Edited-field undo tag: handled and verified; behavior documented as latest reversible Sales changes, memory-only, no automatic timeout.
- Seeded end-to-end write-through: handled and verified; baseline seed, workflow mutations, mutation verifier, cleanup, and final zero-row audit all passed.
