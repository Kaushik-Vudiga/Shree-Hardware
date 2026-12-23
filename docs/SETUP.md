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

After schema updates run `npm run generate` and `npm run db:migrate`, then `npm run demo:setup` separately if using the opt-in demo. Migration 0010 adds authenticated saved products at /account/wishlist. After migrations run `npm run demo` for six labelled development-only products, including an out-of-stock example. This creates no user, delivery zone or tax rate. Register a separate test shopper from /register and use the operator procedure above only for your own staff test account.

After a production build, with ports 3000 and 4000 free, `npm run e2e` starts test-only servers and uses installed Chrome. It uses random synthetic accounts, including an operator-granted test admin, in shree_hardware_test only. Screenshots are written to test-results and ignored. CI uses Playwright Chromium if installed. Do not run concurrent suites on the same test database.

## Retail and coupon administration

Run `npm run db:migrate` for updated column grants and rerun `npm run demo:setup` with opt-in for demo access. In /admin/products open a published item and expand Retail prices. Use a positive pre-tax amount per selling unit. Leave the time blank for immediate changes or choose a future IST time. Existing schedules require separate review. Use /admin/promotions for a retail coupon draft. Set dates in IST and explicit overall and per-customer limits. Edit before use. Pausing stops new redemptions. Only the isolated manual demo and configured test harness can activate or redeem. Ordinary development keeps activation disabled.

## Operations

Use /admin/orders and /account/orders for order number, product, SKU or state filters. /admin/notifications lists operational alerts with read and unread views based on current permissions. At /admin/inventory set an SKU reorder level in base units if needed. Stock alerts summarize all online inventory levels after reservations. Zero disables low-stock alerts for that SKU. Out-of-stock levels are still reported.

## Regression and recovery

- Run `npm run check`, then `npm run integration`, then `npm run e2e` sequentially. Never run the browser and integration suites together. The browser suite starts an isolated server entry at apps/api/test/browser.ts, uses a synthetic delivery area in the test database and drives a signed synthetic capture from apps/api/test/captured.ts. No test HTTP bypass is installed. Do not start that entry for development.
- Local Playwright expects installed Chrome. CI installs the pinned Playwright Chromium after the build and PostgreSQL checks and runs the same suite. Use only synthetic records. Generated screenshots and test reports are ignored.
- Use `npm run db:replay` for a separate, fresh local migration and schema comparison. It creates a randomly named database owned by the migrator, restricts access, applies all migrations, reference seed and grants, and checks the database structure against development. No reset. Like restore-test it leaves the database in the local Docker volume.
- Run `npm run db:migrate` after updating to apply the reference permissions including wholesale.proofs.read and operations.read plus the restricted column grants. This does not enable proof intake. Never use the test environment file for development. Normal development has no settlement, document or return policy. Use the tests or the separate demo below to exercise financial paths offline. No merchant connectivity is required. At /admin/refunds only staff with both payment permissions can request a PROCESSING status check. The ordinary server has no provider adapter.

## Isolated manual demonstration

Separate from the ordinary catalogue seed named `npm run demo`. Use synthetic records and disposable passwords only. Keep ordinary dev and tests stopped while using the shared workspace build output. With dependencies already installed, run in PowerShell at the repository root.

```powershell
npm run db:up
npm run generate
$env:SHREE_DEMO='local-only'
npm run demo:setup
npm run demo:start
```

Setup creates local role shree_demo, database shree_hardware_demo and ignored .local/demo.env. Re-running applies outstanding migrations and fills missing fixtures without resetting existing stock, accounts or orders. Keep all .local files private. The API validates the database name, login and isolation before listening. Use http://127.0.0.1:3100 only. Check http://127.0.0.1:4100/api/v1/ready. Every page should show a gold DEMO ONLY strip. If missing, stop.

1. Register your synthetic staff account with a unique @example.invalid address. In the same browser open http://127.0.0.1:3100/api/v1/me. Check your own email and copy your user id. Run the following once in a second PowerShell at the root. Promotion revokes existing sessions and cannot replace an existing admin.

```powershell
$env:SHREE_DEMO='local-only'
$staffId = Read-Host 'Your verified synthetic staff UUID'
npm run demo:admin -- $staffId
Remove-Item Env:SHREE_DEMO
```

2. Sign in again as staff. In a private window register a different @example.invalid shopper. Add a synthetic address with PIN 500074. Browse a stocked demo product, add it to the cart, open /checkout, choose the address and try DEMO10. The retail fixture gives 10% off merchandise before tax, 100 uses per account and 10,000 total within one year of seeding. Placing an order consumes a use, even on later cancellation. Shipping is ₹50 before tax, 2–3 simulated days, with 18% synthetic tax on merchandise and delivery. All terms are fictitious.
3. Place a local order. Choose a payment scenario on the confirmation page. Use Track order for order details. Failure closes it and releases stock. Success uses a locally signed capture. Uncertain leaves a 30-minute reservation from order creation. Before expiry, staff can verify the simulated payment in /admin/orders. The shopper can check notifications under /account/orders and staff use /admin/notifications. The customer inbox excludes operational notices. No external messages or money transfers.
4. On a paid order staff can issue a test invoice before a return. Download the text snapshot as staff or the owning customer. Advance through processing, packed, out for delivery with a synthetic courier, then delivered. Reload the shopper order to see tracking. Submit a return using the displayed base quantity. Staff approve, receive, inspect and stage the refund at /admin/returns. In /admin/refunds start the simulated refund, then check its status. Refresh the shopper order. Use full lines for predictable demo refunds. Delivery is excluded and stock disposition is manual.
5. Shopper applies at /wholesale with synthetic details. Staff review at /admin/wholesale. After approval sign in again. Seeded tiers start at three units. Use /wholesale/quotations/new to select selling units by SKU or edit quantities copied from your cart. Submit with a covered address, review versions in /wholesale/quotations, then have staff review and issue at /admin/quotations. Review and accept as the shopper, then use the same simulation on the converted order. Real proof intake stays disabled.
6. Stop with Ctrl+C in the server terminal. Run `Remove-Item Env:SHREE_DEMO` there. Verify ports 3100 and 4100 are free. Optionally stop PostgreSQL as above. Never reset or delete volumes. Ordinary `npm run dev` continues on 3000/4000.

## Customer support

Open /admin/customers as staff with customers.manage. Copy the synthetic account ID from the customer's account page. Search with the full ID and account status. Review a record, then check customer.view in /admin/audit with audit.read. Order history and wholesale status require orders.read and wholesale.read respectively.

Staff handle return requests under /admin/returns. Filter by order or RT number and return status. For local Edge regression after building, set `$env:SHREE_BROWSER='edge'`, run `npm run e2e` and remove that environment variable afterwards. Stop local writers before comparing restored development records.

With demo running, in a second PowerShell window set `$env:SHREE_DEMO='local-only'` then run `node database/demo-smoke.mjs`. This consumes synthetic stock. It creates two synthetic staff assignments tied to operator leases, tests access loss and checks cleanup. It never claims the owner's ADMIN slot. With no administrator yet, it rehearses the bootstrap in a transaction that rolls back. To rehearse manually, append `--dry-run` after the UUID in the demo:admin command.

The Razorpay sandbox gate additionally requires a development process. Leave all merchant settings absent. A late or mismatched capture needs payment review even when stock has expired.

Use Search workspace on staff pages for published products, orders, returns, full customer IDs and audit actions where permitted. Never enter sensitive contact information in a search URL. /support and /policies intentionally have no contact channel or active commercial policy.

Do not launch the browser API using --env-file=.local/db.env. Use npm run e2e. Playwright passes only the test connection to that API. The separate fixture runner needs the local operator file.

### Phase 5 · FR-14/18/20 payment exceptions

Use /admin/payments/review with payments.read. Filter source, exception and inclusive IST dates. Open evidence to generate an audit record. No provider credentials needed.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

Run npm run generate then npm run db:migrate and repeat the documented demo:setup opt-in after migration 202612170011_configuration_proposals. No extra environment variables. Use test data only.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

No migration. Refresh after a 409. Clients must pass expected (account updatedAt for suspension/reinstatement or first history tier id for replacements). Use an ISO instant for optional effectiveAt. UI interprets entered time as IST.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

Reapply npm run db:migrate for dev/test and the documented opt-in demo:setup for updated database/grants.sql. No new schema migration or external asset account.

### Phase 5 · FR-04/12/20/21/22 · Account security

No new environment values or database migration. Use two private browser contexts for manual session checks. Do not reuse real passwords.

### Phase 5 · FR-10/18/20 · Inventory and return queues

No migration. Existing users with inventory.read, orders.read and payments.read have separate scopes.

### Phase 5 · FR-06/20/21 · Promotion usage

No migration or provider configuration. Local coupon activation remains blocked without settlement policy.

## Additional gates

Use the following in the root PowerShell with all servers stopped after the main tests. A current integration dataset is required for the populated drill. Each restore and replay leaves new private local databases. See [recovery notes](RECOVERY_AND_PERFORMANCE.md).

```powershell
$env:SHREE_BROWSER='edge'
npm run e2e
Remove-Item Env:SHREE_BROWSER
npm run db:replay
npm run db:restore-test
npm run db:financial-drill
npm run measure
npm audit
```

For worker visibility open /admin/diagnostics with operations.read. Ordinary startup schedules reservation and quotation expiry every 30 seconds. Refresh after the first interval. Process clocks reset on restart. Outbox and financial counts are observational. Never replay a financial mutation to clear them. Re-run demo:setup separately after grant changes.
