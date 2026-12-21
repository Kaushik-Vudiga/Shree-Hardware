# Shree Hardware · Codex to Antigravity

## A. Project overview

Shree Hardware is a single-seller online hardware store for retail customers and approved wholesale buyers. It supports one online stock location, local delivery and quotation requests. It runs locally with synthetic demonstration data. There is no production approval.

The npm workspace contains apps/web (Next.js App Router, React and TypeScript), apps/api (NestJS modular monolith), packages/contracts (shared Zod contracts), packages/ui (design tokens), database (local operations and recovery scripts), and docs. Start at apps/web/src/app and apps/api/src/app.ts. Prisma lives in apps/api/prisma.

## B. Business requirements

- Retail customers browse categories, featured products and search. Filters match attributes, brand, price and free stock on the same selling unit. Customers can save products and manage their basket.
- A SKU identifies a variant. Selling units have a base conversion, minimum and step. Inventory is tracked in base units. Price and quantity calculations remain server authoritative.
- Wholesale customers apply for review. Approved active accounts see eligible quantity tiers. Suspended accounts lose current entitlement. Requests use owned addresses and immutable line snapshots. Staff can issue, revise or withdraw offers. Customers compare versions and accept once within validity.
- Retail prices have effective periods. Future schedules can be cancelled with a revision check. Historical orders and offers retain their snapshots. Coupon limits are enforced transactionally. Eligibility and rounding policies require owner approval before activation.
- Checkout previews and revalidates stock, price, tax and delivery. Reservations expire or commit once. Signed provider evidence is required for payment transitions. Refunds have capture and quantity ceilings and remain held when uncertain. Real payments, refunds and invoice publication remain disabled.
- Delivery requires approved serviceability, fees and windows. Staff process whole shipments. Reporting uses scoped stored financial facts. Returns require inspection. Paid cancellation, partial fulfillment, credit notes and restocking require decisions.
- Server sessions use secure HttpOnly cookies. Staff permissions are evaluated on the server. Private proofs require separate permissions and encrypted storage. Staff access is read-only here. Commercial proposals remain inactive until an approved publication process exists.

## C. Architecture

Frontend routes call the same-origin API through the Next rewrite. Components live in apps/web/src/components. API controllers and services are in apps/api/src/modules. common.ts handles authentication context, audit and errors. identity.ts and verification.ts handle sessions and one-use challenges. catalogue.ts, offer-filter.ts, pricing.ts and price-admin.ts own catalogue and prices.

checkout.ts, quotes.ts, inventory.ts, payments.ts and refunds.ts enforce transactional boundaries. Monetary values use decimal arithmetic. Capture and release use reservation locks and movement records. operations.ts handles fulfillment and inbox access. expiry.ts and batch.ts run bounded expiry sweeps. notifications.ts uses a leased outbox with bounded attempts. Worker diagnostics require operations.read.

proofs.ts validates and re-encodes synthetic PNGs. proof-keys.ts binds encrypted content to its document identity. Key custody and retention are unresolved. configuration.ts stores independently reviewed inactive proposals. Provider interfaces accept synthetic adapters in tests. Ordinary endpoints cannot activate real services. demo.ts uses a separate database role and lease-bound staff permissions.

## D. Database and migrations

There are 14 migrations under apps/api/prisma/migrations, applied in lexical order. The latest are 202612190012_reporting_snapshots, 202612200013_future_price_cancellation and 202612200014_identity_controls. Never edit applied migrations. database/grants.sql limits runtime privileges. The database enforces period exclusions, financial constraints and immutable evidence. Migration 14 restricts verification functions and shared authentication windows.

Development, test and demo use separate databases and roles. db:up creates local configuration and starts the Docker PostgreSQL service. db:migrate applies migrations and grants to development and test. demo:setup separately applies migrations and synthetic data to demo. db:replay creates a fresh disposable database. db:restore-test and db:financial-drill create isolated restores. These commands consume disk space and leave local databases or private backups. Never delete volumes or reset databases.

## E. Development history

Phases 1–3 established the workspace, catalogue, identity, cart and wholesale foundation. Phases 4–5 added checkout, reservation, payment evidence, orders, returns, reports and administrative workflows. Phase 6 hardened permissions, recovery and demo isolation. Phase 7 added catalogue filters, revision guards, schedule cancellation, verification, shared rate limits, staff visibility and provider evidence contracts. The acceptance matrix distinguishes tested behavior from remaining work. Consult TEST_REPORT.md for actual evidence and historical failures. Phase 8 security work remains planned.

## F. Repository state

Work on feat/initial-fullstack-build in the private Shree-Hardware repository. PR 1 remains a draft. The recovered Phase 7 intake was 32c3380f9310e363b3f77560c392ed1023d06472. Resolve the current checkpoint and its remote state with the commands below. The final checkpoint is recorded in HANDOFF.md and the test report.

```powershell
git status -sb
git branch --show-current
git log -10 --oneline
git rev-parse HEAD
git ls-remote origin refs/heads/feat/initial-fullstack-build refs/heads/main
```

## G. Outstanding work

See [the engineering backlog](TASKS.md) and [acceptance matrix](BACKEND_ACCEPTANCE_MATRIX.md) for requirement IDs, acceptance and dependencies. First validate cross-account permissions and financial races. Extend synthetic tests for rate-limit process contention, price cutover, interrupted workers and private key recovery. Preserve the 51-record expiry test and prior recovery evidence. Next complete approved missing API behavior with focused tests. UI refinement can proceed for working routes using the UI coverage matrix.

## H. Risks

Real settlement, refund reconciliation, tax and invoice policy, delivery serviceability, proof retention and key custody require owner decisions and authorized providers. Registration can reveal an existing account. Shared limits can be targeted and create database write load. Local worker diagnostics are process-local. Notification acceptance does not prove delivery. Local recovery excludes off-host key escrow and production recovery objectives. Catalogue facets and long lists need further UI refinement. Automated accessibility scans cover selected states only.

## I. Developer setup

Use Windows PowerShell, Node 24.19.0, npm 11.17.0 and Docker Desktop Linux containers. Run commands from the repository root.

```powershell
npm ci
npm run db:up
npm run generate
npm run db:migrate
npm run check
npm run integration
npm run e2e
npm audit --audit-level=moderate
npm run dev
```

Stop the dev servers with Ctrl+C before builds and tests. Run integration and browser tests sequentially because they share synthetic fixtures. For Edge set `$env:SHREE_BROWSER='edge'` before npm run e2e and remove the variable afterward. Browser tests require installed Chrome or Edge. CI uses Playwright Chromium.

For local recovery checks run `npm run db:replay`, `npm run db:restore-test` and `npm run db:financial-drill` with adequate disk space. These create new local databases and private backups. Use only the isolated local environment. See SETUP.md and RECOVERY_AND_PERFORMANCE.md.

## J. Environment and safety

Web http://127.0.0.1:3000, API http://127.0.0.1:4000/api/v1, health /health and readiness /ready. PostgreSQL defaults to loopback port 5432. Runtime DATABASE_URL and WEB_ORIGIN are configured locally. Operator URLs and secrets live in ignored .local/db.env and local environment files. Never commit these files or dumps.

For demo use `$env:SHREE_DEMO='local-only'`, `npm run demo:setup`, then `npm run demo:start`. Demo web uses 3100 and API 4100. Follow SETUP.md for synthetic smoke testing. Never use real documents, provider credentials or customer communications. Keep Docker volumes intact. No production deployment or PR merge.

## K. Next development milestone

**Astra Prompt 8 — Deep Security, Financial Integrity and Operational Reliability**

Begin with authentication lifecycle and cross-account authorization, shared rate-limit contention and privileged database grants. Continue with payment and refund evidence, decimal and historical snapshot invariants, inventory concurrency, synthetic private key recovery and worker interruption. Test failure recovery, migration safety and diagnostics. Record adversarial tests and security acceptance evidence. Reuse Phase 7 results for unchanged migrations, catalogue filters, schedule cancellation, verification, staff visibility and worker leases. Do not enable live integrations or begin a UI redesign as part of this milestone.

Read PHASE_8_BRIEF.md for the full acceptance scope. Use the existing feature branch and incremental commits.
