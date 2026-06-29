# Maintenance Scripts

These scripts are not part of the portal runtime. They are local maintenance tools for launch cleanup, QA seeding, import verification, and historical data repair.

## Runtime helpers

- `local-preview.mjs`: starts/stops the local preview server.
- `build-customer-leave-behind.mjs`: generates the customer leave-behind PDF asset used by document workflows.
- `seed-installer-pay-starter-rates.mjs`: seeds installer pay rules/rates when setting up an environment.
- `seed-installers-from-contacts.mjs`: one-time installer contact bootstrap.

## Launch QA

Run `npm run launch:check` when the local preview is running to execute lint, build, launch action audit, runtime/source hygiene audits, Supabase schema verification, route/file inventory, local export verification, and QA workflow verification.
Run `npm run launch:browser` for a scripted local Playwright browser pass. Set `PORTAL_TEST_EMAIL` and `PORTAL_TEST_PASSWORD` to include authenticated page and safe click-through checks.

Run `npm run launch:browser:auth` for the launch QA pass. It creates or resets the dedicated Supabase Auth user `launch.qa.codex@nextstepflooring.test`, maps it to an admin portal role, signs in through the normal login screen, and writes the click-through summary to `exports/browser-clickthrough/`.

- `seed-qa-workflow-jobs.mjs`: creates disposable jobs across workflow states.
- `verify-qa-workflow-jobs.mjs`: validates disposable QA workflow data when seeded; reports `not_seeded` cleanly after launch cleanup unless run with `--require-seed`.
- `apply-qa-workflow-mutations.mjs`: applies the disposable QA workflow write-through mutations that the mutation verifier expects.
- `verify-qa-workflow-mutations.mjs`: tests destructive workflow actions against QA targets.
- `reset-qa-workflow-mutation-targets.mjs`: resets QA mutation targets after tests.
- `audit-qa-test-data.mjs`: inventories and, with explicit confirmation, deletes disposable QA/Codex test rows after dependency checks and a backup manifest.
- `clean-qa-seed-notes.mjs`: removes visible QA marker text from records.
- `create-disposable-lost-quote-lead.mjs`: creates a safe quote-loss test target.
- `verify-local-export-files.mjs`: verifies locally generated export files.
- `verify-launch-clickthrough.mjs`: opens a local browser, verifies login, and runs authenticated safe-click checks when test login credentials are configured, including preview-first print overlays.
- `audit-launch-actions.mjs`: static launch UI audit for accidental form-submit buttons, empty click handlers, inert role-button controls, and bad link targets.
- `audit-runtime-hygiene.mjs`: static runtime audit for accidental `console.log`, `debugger`, `alert`, `confirm`, and retired quote-workflow copy in `src`.
- `audit-source-inventory.mjs`: static shared-source audit for unused `src/components` and `src/lib` files, plus a guard against new top-level maintenance scripts bypassing the curated launch inventory.
- `verify-launch-schema.mjs`: checks required Supabase launch tables/columns such as follow-up actions, PO visits, job POs, sales quote lines, and installer pay reviews.
- `verify-launch-routes.mjs`: checks active launch routes, compatibility redirects, retired routes, and unexpected page/API files against the local preview.

## Data repair and audit

- `import-xero-financial-records.mjs`: financial-record-only Xero CSV import. It should not create operational jobs.
- `historical-cleanup/audit-*.mjs`, `historical-cleanup/inspect-*.mjs`: read-only audits for duplicate jobs, PO state, service POs, and installer pay.
- `historical-cleanup/cleanup-*.mjs`, `historical-cleanup/collapse-*.mjs`, `historical-cleanup/repair-*.mjs`, `historical-cleanup/prune-*.mjs`, `historical-cleanup/delete-*.mjs`, `historical-cleanup/close-*.mjs`, `historical-cleanup/reopen-*.mjs`, `historical-cleanup/force-close-*.mjs`, `historical-cleanup/catch-up-*.mjs`: historical cleanup tools. Review the script body before running; most mutate data.
