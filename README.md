# Next Step Flooring Office Portal

Secure operations portal for Next Step Flooring scheduling, jobs, customers, documents, sales pipeline, installer pay, and launch administration.

## Local Preview

Use one known local URL:

```bash
npm run preview:local
```

This command clears old local Next/Node servers on ports `3000`, `3001`, and `3002`, runs a production build, and starts the app at:

[http://127.0.0.1:3002/login](http://127.0.0.1:3002/login)

For hot-reload development:

```bash
npm run dev:local
```

To stop old local Next/Node servers on ports `3000`, `3001`, and `3002`:

```bash
npm run local:stop
```

If you intentionally have another local Node app running on `3000` or `3001`, use `node scripts/local-preview.mjs --keep-other-ports`.

Local preview uses plain `http` because it is running on your machine. Staff credentials and production review must use the final HTTPS domain.

## Verification

Run these before calling a slice done:

```bash
npm run lint
npm run build
```

## Address Autocomplete

Address autocomplete uses Google Places through a server-side portal route. Add one of these server-only
environment variables locally and in production:

```bash
GOOGLE_MAPS_API_KEY=your_google_maps_platform_key
```

`GOOGLE_PLACES_API_KEY` is also accepted. The key needs Places API access and should be restricted to the
portal's deployment environment. Do not use a `NEXT_PUBLIC_` key for this flow; suggestions are requested
through the authenticated server route. Without the key, address fields continue working as plain manual entry.

## Email Delivery

Portal emails use Resend from the server. Add these server-only environment variables locally and in production:

```bash
RESEND_API_KEY=your_resend_api_key
PACKET_EMAIL_FROM="Next Step Flooring <donotreply@nxtstepflooring.com>"
```

`PACKET_EMAIL_FROM` is the visible sender for installer packet emails, customer document emails, invites, and
password reset/setup links. If either key is missing, email actions stay blocked and the app shows the missing
configuration before sending.

## Release Setup

Production must be served over HTTPS with `NEXT_PUBLIC_SITE_URL` set to the final trusted domain. See [SUPABASE-SQL-RUNBOOK.md](./SUPABASE-SQL-RUNBOOK.md) for the release SQL order, [SECURITY-DEPLOYMENT.md](./SECURITY-DEPLOYMENT.md) for the security checklist, and [PRODUCT-ROADMAP.md](./PRODUCT-ROADMAP.md) for current product status.

Release SQL order:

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
