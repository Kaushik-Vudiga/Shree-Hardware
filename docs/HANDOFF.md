# Antigravity continuation · Phase 4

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

FR-14/18/20. Implement a read-only staff payment exception queue at /admin/payments/review backed by GET /api/v1/admin/payments/review. Require payments.read on the server. Include REQUIRES_REVIEW attempts and unresolved failed capture events, including unmatched provider orders. Distinguish late, mismatch and unmatched using existing evidence. Do not infer success or write historical records. Return only minimal reference, time, amount, reservation and status fields. Gate order links separately with orders.read. Never expose raw payloads, signatures, customer contacts or keys. Add bounded paging and status filters, an audited detail view and a permission-aware link from the staff payment alert. Verify denied grants, cross-role fields, duplicates, expiry, no financial mutations and mobile browser states. Avoid any resend or resolution control pending owner approval and authenticated provider read-back.

Then complete configuration drafts and audited approval/version controls without activation, separated wholesale queues, remaining account/profile and support content, worker diagnostics and populated recovery. Apply the UI plan to existing screens. Retain closed commercial gates and update all progress documents at each checkpoint. Review staged files and sizes, commit and push the working branch, update the existing draft and verify Actions.
