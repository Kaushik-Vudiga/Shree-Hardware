# Antigravity implementation brief

Continue Shree Hardware on feat/initial-fullstack-build in the private [repository](https://github.com/Kaushik-Vudiga/Shree-Hardware) and keep [PR 1](https://github.com/Kaushik-Vudiga/Shree-Hardware/pull/1) in draft. Single seller, online orders, one fulfillment location, local delivery, retail and approved wholesale with RFQs. No real transactions, personal documents, external messages, production credentials, deployment or merge.

Read AGENTS.md, apps/web/AGENTS.md, README, specifications/MASTER_SPECIFICATION.md and chapter extracts, DATABASE_SPECIFICATION.md, reviewed database sources and design-references/REFERENCE_MANIFEST.md. Owner instructions take precedence, then V2, DB01 infrastructure, reviewed physical schema and finally the reference boards. Never edit source materials or applied migrations. Inspect git status -sb, git log -8 --oneline and the remote head before editing. Use docs/HANDOFF.md, SETUP.md, REQUIREMENTS_TRACEABILITY.md, ENGINEERING_AUDIT.md, OWNER_CONFIGURATION_CHECKLIST.md, TEST_REPORT.md and UI_REFINEMENT_PLAN.md for state and evidence.

## Environment

Use Windows PowerShell from the repository root with Node 24.19.0, npm 11.17.0, Docker Desktop and PostgreSQL 17. Install with npm ci on a fresh checkout. Stop other servers before builds. Keep .local, credentials and dumps private.

```powershell
npm run db:up
npm run generate
npm run db:migrate
npm run check
npm run integration
npm run e2e
npm run dev
```

Use 127.0.0.1 ports 3000 and 4000. Stop with Ctrl+C. In a separate PowerShell session after ordinary setup, use only synthetic addresses and example.invalid accounts for the isolated demo.

```powershell
$env:SHREE_DEMO='local-only'
npm run demo:setup
npm run demo:start
```

Demo ports are 3100 and 4100. Preserve the DEMO ONLY indicator, separate cookies, role and database. Never enable demo by default or replace the temporary smoke-test lease with a persistent grant.


### Phase 6 · FR-06/20 · Coupon verification

Reconciled 5cac433, draft PR 1 and successful run 50082086388. Desktop and 360px coupon coverage in e2e/shop.spec.mjs exercises pricing.read history, empty results and inactive activation on /admin/promotions and /admin/promotions/[id]. Ordinary activation still needs approved settlement policy. No live transactions.


### Phase 6 · FR-20/21 · Reporting and immutable dimensions

GET /api/v1/admin/reports/activity and /admin/reports use IST intervals. reports.read gates orders, segment, SKU and category. Inventory, customer, promotion, RFQ, wholesale, return and payment metrics additionally check domain permissions. Migration 202612190012_reporting_snapshots preserves eligibility at checkout and single-category slugs. Multi-category rows are unattributed. Each report request has its own snapshot. Current statuses and inventory are not historical reconstructions.


### Phase 6 · FR-09/10/20/22 · Worker diagnostics

GET /api/v1/admin/diagnostics and /admin/diagnostics require operations.read. Financial queue counts also require payments.read. Expiry sweeps page through 50 due rows with transaction guards and isolate failures. Local timers reset on restart. No distributed health history, merchant polling, refund transfers or external sends.


### Phase 6 · FR-04/14/18/21/22 · Evidence and privilege boundaries

Signed capture evidence is deduplicated without editing event identity. Payment processing serializes provider payment IDs and checks references, currency, totals and state. Refund adapters get cancellation and a ten-second deadline. Runtime UPDATE grants narrowed on 14 tables. No proof of exactly-once external sends after ambiguous transport. Provider IDs still need update grants for initial binding. Verify them with merchant evidence before live resolution.


### Phase 6 · FR-20 · Mobile staff navigation

Replaced persistent fragment navigation with an accessible native workspace dialog. Desktop permission-filtered links are reused. Browser CI runs after integration with bundled Chromium and no retained checkout token. Android, iOS, screen reader and high zoom matrix incomplete.


### Phase 6 · FR-09–22 · Financial restore and measurements

Added npm run db:financial-drill and npm run measure. See RECOVERY_AND_PERFORMANCE.md for isolated restore, measured latency and proposed objectives. Off-host recovery, key escrow, PITR and full HTTP cutover still require infrastructure. Demo setup is separate.


### Phase 6 · FR-04/09/14–22 · Isolated demonstration

Extended demo-smoke.mjs to check session reauthentication, profile changes, activity, diagnostics, payment queue, inactive proposal review, denial of self-review and cleanup for both staff leases. The demo writes synthetic records and consumes sample stock. Never reuse its policies for live operations.

## Continuation order

The Phase 7 assignment supersedes the earlier direct UI handoff. Start with HANDOFF.md and the current acceptance matrix when available. For the UI pass, read BACKEND_READINESS_REPORT.md, COMPONENT_AND_ROUTE_INVENTORY.md and UI_REFINEMENT_PLAN.md. Reuse the server reads and client writes in apps/web/src/lib. Preserve /api/v1 session, permission and owner checks, server totals, reference binding, decimal strings and idempotency. Never unlock a blocked action in the client.

Verify the branch and test evidence, resolve essential backend blockers, then refine tokens, forms and navigation. Start the first visual slice with home and category results against 04/01 and 45/07. Continue with product and basket, account, wholesale, then staff. Test reduced motion, keyboard focus, live errors and long labels at the widths in UI_REFINEMENT_PLAN. Run check, integration, Chrome and Edge sequentially before handoff. Verify the isolated demo from another terminal with SHREE_DEMO set to local-only and node database/demo-smoke.mjs. Review staged files and sizes, exclude secrets, push tested milestones to the authorized branch and check CI. Keep PR 1 in draft.
