# Security Deployment Notes

## Non-negotiable security rule

- Production must be served only over HTTPS on a real trusted domain.
- Never ask staff to sign in on a plain `http://` production URL.
- Local review URLs such as `http://127.0.0.1:3002` are development-only. Browser/password-manager "unprotected website" warnings on local HTTP do not represent the production deployment, but real staff credentials should be tested on HTTPS whenever possible.
- Use `npm run preview:local` for local review. It frees old local Next/Node servers on ports `3000`, `3001`, and `3002`, builds the app, and starts one known preview URL.
- `src/proxy.ts` redirects non-local production HTTP requests to HTTPS.
- `next.config.ts` sends HSTS in production, plus frame, content-type, referrer, permissions, opener, and CSP headers.

## Vercel launch checklist

- Keep `NEXT_PUBLIC_ALLOW_SELF_SIGNUP` unset or set to `false` in production.
- Create users manually through Supabase Auth, or enable invite-only flows.
- Set strong `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` env vars in Vercel.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser. Keep it server-only.
- Server routes that need service-role access use one shared server-only Supabase client helper, so service credentials are checked consistently.
- Set `NEXT_PUBLIC_SITE_URL` or Supabase redirect URLs to the final HTTPS domain only.
- Server-generated auth and packet URLs trust `NEXT_PUBLIC_SITE_URL` first; non-local production requests require that value so a Host header cannot steer generated links.
- In Supabase Auth:
  - enable email confirmation if you want user verification
  - review redirect URLs so only your real domains are allowed
  - remove localhost URLs before launch
- In Supabase Database:
  - keep Row Level Security enabled on every app table
  - review every policy before launch
  - confirm storage buckets do not allow anonymous writes unless intended
- In Vercel:
  - use production environment variables only
  - restrict preview deployments if the app contains real customer data
  - connect a custom domain so users do not see browser trust warnings

## App-side hardening already added

- public self-signup can be disabled by env
- display names are stored in auth metadata
- invite and password reset redirects prefer `NEXT_PUBLIC_SITE_URL` when configured
- production link generation rejects local `NEXT_PUBLIC_SITE_URL` values so invite, reset, packet, and customer document links cannot quietly point staff back to localhost
- password reset requests are throttled by account metadata plus public request/email windows, and reset links are not generated when email delivery is not configured
- public password reset responses use the same success message for valid requests so the endpoint does not reveal whether an account exists
- admin setup/reset actions check email configuration before generating auth links, and new portal invites are blocked before user creation if email delivery is not configured
- team access API responses are private/no-store, and only owners can assign or change owner/admin accounts
- shared confirmation and workflow modals now use dialog semantics, focus handling, scroll lock, Escape/backdrop cancellation, and action-specific button tones for risky workflows
- security headers are set in `next.config.ts`
- retired queue/work-order/edit UI routes redirect to current authenticated workspaces instead of falling through to dead pages
- production HTTP is redirected to HTTPS in `src/proxy.ts`
- production HSTS is sent after HTTPS is active
- production role fallback is read-only if explicit user roles are missing
- Supabase role helpers now reject anonymous checks before granting even read-only policy access
- sales reps are sales-scoped roles, not full office-staff access
- portal start-page choices and direct dashboard/customer/job/schedule/dispatch/installer/sales/document/report/financial/open-balance page access now follow the same role model used by sidebar navigation
- role-aware RLS limits permanent lead deletion to the owner role
- the login route is marked `no-store`
- generated installer packet PDFs are returned as private/no-store responses
- installer packet batch requests are capped and de-duplicated before PDF generation or email send
- installer packet batch generation uses the trusted portal origin for internal packet fetches
- installer packet email uses the saved installer email from job/schedule data instead of trusting a browser-provided recipient
- dispatch packet email requests no longer send browser-provided installer names or recipient emails, and successful sends add job-history events
- customer document email uses the saved customer email on the job instead of trusting a browser-provided recipient
- customer and installer email API responses are private/no-store
- portal setup/reset, installer packet, and customer document email paths share one server-side email readiness check so missing `RESEND_API_KEY` or `PACKET_EMAIL_FROM` is reported consistently without exposing key values
- service-role Supabase access is centralized in `src/lib/server-supabase.ts` and used only from server routes/helpers
- job, sales lead, installer document, and installer photo uploads share one file allowlist and size policy before files reach Supabase storage
- packet generation, customer document email, job document links, and lead document transfer verify storage paths belong to the related job or lead before signing, copying, deleting, or attaching files
- generated office document PDFs are returned as private/no-store responses
- reusable office PDFs are served through authenticated office document routes instead of public direct links
- job documents, sales lead documents, installer documents, and installer profile photos are opened through authenticated app routes instead of browser-created storage links
- the Documents page uses an authenticated packet QA endpoint so asset, private storage bucket, email, saved-recipient, and production-domain readiness can be checked without exposing secret values
- Documents packet QA and Admin production readiness now share the same email and production-domain checks, so local HTTP and missing sender keys are reported consistently across launch boards
- Documents packet QA scans existing job and lead document rows for storage-path ownership mismatches before launch
- the Admin page uses an admin-only launch readiness endpoint to check domain, invite-only access, role enforcement, Supabase/email configuration, SQL artifacts, runtime table readiness, and security-header readiness without revealing secret values
- the Admin page shows release SQL order and launch handoff steps so deployment setup is visible in the app
- `X-Powered-By` header is disabled
- `database/security-role-foundation.sql` prepares owner/admin/office-staff/sales-rep/read-only role mapping for future RLS tightening
- `database/role-aware-rls-hardening.sql` replaces broad authenticated policies with role-aware read/write/delete rules
- `database/role-aware-rls-hardening.sql` also keeps `job-documents` private, capped at 50 MB per file, and limited to approved document/image MIME types
- release SQL adds storage-path ownership checks for job and sales lead document rows so new records cannot point at unrelated files
- Admin production readiness verifies that the Supabase role helper rejects anonymous read-only access

## Before going live

- deploy behind HTTPS and verify the browser shows the lock icon before entering real credentials
- run release SQL in the order listed in `SUPABASE-SQL-RUNBOOK.md`
- replace `YOUR_LOGIN_EMAIL@example.com` in `database/release-launch-reconciliation.sql` before running the owner seed block
- use the Admin page to assign `sales_rep` only to reps who should work Sales without customer/job conversion, approval, or pricing access
- run through the app as a non-admin user and verify they can only see what they should
- test file uploads and signed URLs with real permissions
- confirm the `job-documents` Supabase storage bucket is private before uploading real customer or installer files
- rotate any service-role keys that were used during development if needed
- seed `app_user_roles` with at least one `owner` user before converting broad authenticated policies to role-aware policies
- confirm Admin > Production readiness shows Owner role seeded before running or relying on role-aware hardening
- once `app_user_roles` exists, any authenticated user without a role row falls back to `read_only`
