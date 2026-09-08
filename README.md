# KUBIFO APP

KUBIFO APP is the association-management platform developed for
Kunst und Bildungsforum e.V.

The application combines educational administration, association membership
and financial workflows in one role-based web application.

## Technology

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Supabase Postgres / Auth
- next-intl
- Vercel

## Main areas

The current application includes, among other areas:

- students and guardians
- courses and classes
- teachers and assignments
- attendance
- curriculum and lesson preparation
- payments and receipts
- expenses
- cash and bank
- financial reports
- members and donors
- SEPA-sensitive banking information
- board administration
- notifications
- audit history
- Turkish / German UI

## Local development

Install dependencies:

```powershell
npm ci
```

Create `.env.local` based on `.env.example` and insert the local/staging
credentials. Never commit `.env.local`.

Start the development server:

```powershell
npm run dev
```

## Validation

Before committing a functional change:

```powershell
npm run security:role-audit
npm run lint
npm run build
````

The role audit is a local, read-only source check. Runtime role and record-scope
evidence is collected with `docs/STAGING_ROLE_SMOKE_AUDIT.md`.

For localization work:

```powershell
npm run i18n:audit
npm run i18n:ui-audit
```

## Production

The production foundation (environment separation, backup, smoke testing and
rollback) is documented in `docs/PRODUCTION.md`.

The current production decision gates, recent feature regressions and evidence
ledger are documented in `docs/FINAL_PRODUCTION_CUTOVER_AUDIT.md`.

The staging/production identity, ownership and environment scope evidence is
tracked in `docs/PRODUCTION_ENVIRONMENT_INVENTORY.md`. Its companion script
checks local configuration without printing secret values or contacting remote
services.

The current cutover execution order, completed staging evidence, open production
gates and final GO/NO-GO decision record are maintained in
`docs/PRODUCTION_CUTOVER_READINESS.md`.

Run the read-only repository preflight from a clean branch with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\production-cutover-preflight.ps1
```

Do not point local or preview deployments at the production Supabase project.
