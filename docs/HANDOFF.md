# Antigravity continuation · Phase 5

Use feat/initial-fullstack-build in the existing private checkout. Draft [PR #1](https://github.com/Kaushik-Vudiga/Shree-Hardware/pull/1) targets main. No merge, deployment, real accounts, files, provider contact or commercial use. The original intake was 038c8ea. Latest verified application commit **10a0e483fefd229740bfeab59f28b753112f86f6** passed [Actions 49978104835](https://github.com/Kaushik-Vudiga/Shree-Hardware/actions/runs/49978104835). This includes browser credential isolation and the demo confirmation regression. The handoff update is documentation only. Resolve the latest documentation commit with git rev-parse HEAD and verify the workflow for that SHA before proceeding.

Read AGENTS.md and apps/web/AGENTS.md, README, the V2 master and extracts, DB01, original reviewed DB package, manifest and relevant boards. Start with [REQUIREMENTS_TRACEABILITY](REQUIREMENTS_TRACEABILITY.md), [ENGINEERING_AUDIT](ENGINEERING_AUDIT.md), [OWNER_CONFIGURATION_CHECKLIST](OWNER_CONFIGURATION_CHECKLIST.md) and [UI_REFINEMENT_PLAN](UI_REFINEMENT_PLAN.md). Also read SETUP, IMPLEMENTATION_STATUS, DECISIONS, TASKS, KNOWN_ISSUES and TEST_REPORT. The supplied materials and ten applied migrations stay unchanged.

## Reproduce

Use PowerShell at the repository root, Node 24.19.0, npm 11.17.0, Docker Desktop Linux containers, PostgreSQL 17, Chrome or Edge. Inspect git status -sb, git log -8 --oneline and git ls-remote origin refs/heads/feat/initial-fullstack-build. Install with npm ci on a clean checkout. Keep existing local credentials and volume. Stop ordinary or demo servers before builds. Use one test suite at a time.

```powershell
npm run db:up
npm run generate
npm run db:migrate
npm run check
npm run integration
npm run e2e
npm run dev
```

Open http://127.0.0.1:3000 and http://127.0.0.1:4000/api/v1/ready. The optional npm run demo command seeds development catalogue fixtures only. Register synthetic identities. First-admin instructions and recovery drills are in SETUP.md. Stop servers with Ctrl+C. Leave .local, apps/api/.env, test-results and build outputs untracked.

## Isolated manual demonstration

After db:up and generate, with ordinary servers stopped, run

```powershell
$env:SHREE_DEMO='local-only'
npm run demo:setup
npm run demo:start
```

Open http://127.0.0.1:3100. Verify DEMO ONLY and http://127.0.0.1:4100/api/v1/ready. Use only @example.invalid accounts and synthetic addresses. The separate shree_hardware_demo database and role retain data. For owner bootstrap verify your own synthetic UUID from /api/v1/me. In a second opted-in shell run npm run demo:admin -- YOUR_UUID once and sign in again. Use the distinct shopper journey in SETUP. For automatic checks in a second opted-in terminal run node database/demo-smoke.mjs. This consumes sample stock. Stop servers with Ctrl+C and run Remove-Item Env:SHREE_DEMO in each opted-in shell. Never reset databases to repeat a test.

## Verified scope and limitations

TEST_REPORT.md records exact outcomes. Local regression covers identity, carts, stock and coupon contention, approval and quote conversion, order history, expiry and replay, invoice and fulfillment, inspected returns, held refunds, restricted customer projections, alerts, audit, staff search and customer navigation. The demo is a synthetic exercise. Missing seller, GST, service rules, payment credentials, refund policy, proof custody, hosting and consent still block real operation. See the ranked audit for late payments, limited failure recovery, enumeration risk, partial operations and worker reliability. No verified production financial recovery, provider settlement, legal publishing or full accessibility certification.

## Next implementation task

Continue the last Phase 5 checkpoint below. Keep financial controls read-only until approved provider read-back and operational rules exist.

### Phase 5 · FR-14/18/20 payment exceptions

Next add immutable, validated commercial drafts with independent review, no active state and no reads from checkout or invoice code. Retain payment queue regressions.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

Use /admin/configuration with an authorized local user, choose topic and a unique code, validate synthetic inputs, then save. A different reviewer must open the same code. A decision has no commercial effect.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

Follow Wholesale review → Applications or Wholesale accounts. Open an application to inspect permissions and decision state. Products → Wholesale pricing opens a selling unit’s history. Test using a synthetic application only.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

At /admin/products search by name or SKU. Choose publication status, category and sort. Open a published item for gallery, SKU and price history controls. Use placeholder descriptions only.

### Phase 5 · FR-04/12/20/21/22 · Account security

Account → Profile and security. Use synthetic credentials. Verify the current password before ending other sessions. A successful password change requires signing in again. Select address preferences at /account/addresses.

### Phase 5 · FR-10/18/20 · Inventory and return queues

Use Inventory → All stock movements. Search by SKU, product, reason or exact reference. Filter by movement type and dates. Returns use request dates, refunds use latest update dates.

### Phase 5 · FR-06/20/21 · Promotion usage

Open Retail coupons, filter by status and code and open Redemption history. No new activation workflow.


### Phase 6 · FR-06/20 · Coupon verification

Complete the reporting checkpoint, then worker diagnostics.


### Phase 6 · FR-20/21 · Reporting and immutable dimensions

Add permissioned worker diagnostics, bounded expiry sweeps and shutdown tests.


### Phase 6 · FR-09/10/20/22 · Worker diagnostics

Verify recovery on a populated synthetic clone, conflict handling, role isolation and claim interruption.


### Phase 6 · FR-04/14/18/21/22 · Evidence and privilege boundaries

Rehearse populated recovery with revised grants. Verify mobile navigation, isolated demo and CI browser coverage.


### Phase 6 · FR-20 · Mobile staff navigation

Measure synthetic latency, verify isolated demo, perform release rehearsal.


### Phase 6 · FR-09–22 · Financial restore and measurements

Complete sequential regression, startup checks and the owner handoff.


### Phase 6 · FR-04/09/14–22 · Isolated demonstration

Preserve active branch and verify CI before the backlog test in HANDOFF.md.
