# Windows PowerShell setup

Use Node 24.19.0 with npm 11.17.0 and Docker Desktop Linux containers. Run from the repository root. Install with `npm ci`. Use `npm run check` for lint, strict types, compiled Node tests and production builds. Start both applications with `npm run dev`. Open http://127.0.0.1:3000 and check http://127.0.0.1:4000/api/v1/health. Restart after changing API sources or contracts. Use loopback only.

After npm ci, before check or dev, run in sequence

```powershell
npm run db:up
npm run generate
npm run db:migrate
npm run check
npm run integration
npm run dev
```

db:up generates ignored .local/db.env (operator URLs), .local/bootstrap (Docker secret) and apps/api/.env (runtime only) on first use. Set $env:PG_PORT before first run if 5432 is busy. Keep these files private with the named volume. No global installation. Do not replace local credentials with remote URLs. If this terminal lacks Docker use $env:Path="$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin;$env:Path". Stop with docker compose --env-file .local/db.env stop. Never delete the volume. Verify /api/v1/ready. DBeaver can use the shree_app development URL from apps/api/.env on 127.0.0.1 with the PostgreSQL driver. Do not share its password.

npm run db:restore-test uses pg_dump on dev, writes a private .local/*.dump and uses pg_restore into a fresh random disposable DB owned by migrator. No overwrite, automatic deletion or production access. Keep dumps local. Monitor docker compose ps, pg_stat_activity, pg_locks, pg_stat_database and disk usage. See DATABASE_REVIEW_REPORT.md.

## Identity

Register a disposable local account. Inspect GET /api/v1/me in that session, verify ID and email, then from the local operator shell run `node database/local.mjs first-admin USER_UUID` once with your own UUID. Confirm ownership before promoting. This revokes existing sessions and records the operator event. Sign in again. No bootstrap password. Never promote another person's account.

Mutations require application/json, X-Shree: 1 and the exact WEB_ORIGIN. Use 127.0.0.1 consistently. Cross-origin access is disabled. Session cookies are Secure, HttpOnly, Lax, valid for 12 hours with 30 minutes idle. Browser support for secure loopback required. API route inventory at /openapi-json. Shared Zod request schemas in packages/contracts. Reset request fails closed until a trusted delivery adapter is installed. Local registration is active with unverified email, for synthetic users only.

## Local catalogue and browser tests

After migrations run `npm run demo` for six labelled development-only products, including an out-of-stock example. This creates no user, delivery zone or tax rate. Register a separate test shopper from /register and use the operator procedure above only for your own staff test account.

After a production build, with ports 3000 and 4000 free, `npm run e2e` starts test-only servers and uses installed Chrome. It uses random synthetic accounts, including an operator-granted test admin, in shree_hardware_test only. Screenshots are written to test-results and ignored. CI uses Playwright Chromium if installed. Do not run concurrent suites on the same test database.

## Regression and recovery

- Run `npm run check`, then `npm run integration`, then `npm run e2e` sequentially. Never run the browser and integration suites together. The browser suite starts an isolated server entry at apps/api/test/browser.ts, uses a synthetic delivery area in the test database and drives a signed synthetic capture from apps/api/test/captured.ts. No test HTTP bypass is installed. Do not start that entry for development.
- Local Playwright expects installed Chrome. The CI workflow currently runs build and PostgreSQL checks. To run the browser suite on a CI host install Playwright Chromium first. Use only synthetic records. Generated screenshots and test reports are ignored.
- Use `npm run db:replay` for a separate, fresh local migration and schema comparison. It creates a randomly named database owned by the migrator, restricts access, applies all migrations, reference seed and grants, and checks the database structure against development. No reset. Like restore-test it leaves the database in the local Docker volume.
- Never use the test environment file for development. Normal development has no settlement, document or return policy. Use the tests to exercise those paths offline. No merchant connectivity is required. At /admin/refunds only staff with both payment permissions can request a PROCESSING status check. The ordinary server has no provider adapter.
