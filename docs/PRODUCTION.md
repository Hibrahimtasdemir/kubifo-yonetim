# KUBIFO APP - Production Runbook

This document defines the minimum production-readiness process for KUBIFO APP.

## 1. Environment model

Use three clearly separated environments:

| Environment | Application | Database |
| --- | --- | --- |
| Local | Developer machine | Staging Supabase |
| Preview | Vercel preview deployments | Staging Supabase |
| Production | Production domain | Production Supabase |

Production must never use the staging Supabase project.

## 2. Required environment variables

### Core - mandatory

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`

`SUPABASE_SECRET_KEY` is server-only. It must never be exposed through
`NEXT_PUBLIC_*`, committed to Git, printed to logs, or sent to the browser.

### SEPA - mandatory before real banking data is entered

- `SEPA_ENCRYPTION_KEY`

The key must decode to exactly 32 bytes. Existing encrypted IBAN data depends
on this key. Losing or rotating it without a migration plan can make stored
IBAN values unreadable.

Back up this secret in an approved password/secret manager before go-live.

### Owner/bootstrap

- `KUBIFO_OWNER_EMAIL`

This is used by the owner-profile recovery/bootstrap path. Configure the
intended owner address explicitly in production.

### Web Push

When push notifications are enabled, configure all of:

- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT`

Recommended subject:

`mailto:info@kubifo.de`

### E-mail communication

- `EMAIL_COMMUNICATION_MODULE_ENABLED`

Keep this set to `false` until the mail provider, sender domain and production
delivery flow have been completed and tested.

## 3. Vercel environment scopes

Configure values separately for:

- Production
- Preview
- Development, if Vercel CLI is used

Recommended mapping:

- Production -> Production Supabase credentials
- Preview -> Staging Supabase credentials

Never copy `SUPABASE_SECRET_KEY`, `SEPA_ENCRYPTION_KEY` or
`VAPID_PRIVATE_KEY` into public variables.

## 4. Supabase production project

Before go-live:

- create/confirm the dedicated production project
- enable the intended paid production plan
- apply all repository migrations in order
- verify RLS/policies and storage policies
- verify Auth redirect URLs for the production domain
- verify production users/roles
- verify backup availability and retention
- record the project reference and recovery ownership securely

Do not use `supabase/seed.sql` blindly against production. Seed operations must
be reviewed before execution.

## 5. Pre-deployment checks

From a clean production-readiness branch:

```powershell
npm ci
npm run lint
npm run build
git diff --check
```

All commands must complete successfully.

## 6. Production smoke test

After deployment, verify at minimum:

- login / logout
- TR / DE locale switching
- role-based navigation
- student detail and registration flow
- member detail and SEPA-sensitive flow
- class / teacher access
- attendance
- curriculum / lesson preparation
- payments and receipt view
- expenses
- cash / bank
- finance reports
- members / donors
- board administration
- audit log
- notifications
- push opt-in, when enabled

Test with representative roles rather than only an administrator.

## 7. Security rules

- no real secret in Git
- no production secret in screenshots, tickets or chat logs
- no `SUPABASE_SECRET_KEY` in client components
- no `SEPA_ENCRYPTION_KEY` in client components
- least-privilege user access
- production access limited to authorized maintainers
- review logs for personal or financial data before enabling verbose logging

## 8. Backup and restore

Before go-live, document and test:

1. how a production database backup is obtained
2. who has permission to restore it
3. where critical non-database secrets are stored
4. how recovery is performed if deployment and database schema become
   incompatible

A backup is not considered operational until the restore procedure is known.

## 9. Rollback

Application rollback:

1. identify the last known-good Vercel deployment
2. promote/redeploy that deployment
3. run a targeted smoke test

Database rollback:

- do not automatically reverse migrations on production
- use a reviewed corrective migration or a tested restore procedure
- take special care with destructive schema/data changes

## 10. Go-live gate

Production may be considered ready only when:

- [ ] production Supabase project is active
- [ ] production Vercel project/domain is configured
- [ ] all mandatory environment variables are configured
- [ ] SEPA encryption key is backed up securely
- [ ] migrations are applied and verified
- [ ] Auth redirect URLs are correct
- [ ] RLS/permissions have passed the final role smoke test
- [ ] `npm run lint` passes
- [ ] `npm run build` passes
- [ ] production smoke test passes
- [ ] backup/restore process is documented
- [ ] rollback process is understood
- [ ] production ownership/access is documented
