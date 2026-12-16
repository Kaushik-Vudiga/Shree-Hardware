# Antigravity continuation

Stay on `feat/initial-fullstack-build`. Read root AGENTS.md, apps/web/AGENTS.md, the authoritative specs and docs/IMPLEMENTATION_STATUS.md, TASKS.md, DECISIONS.md, KNOWN_ISSUES.md, TEST_REPORT.md. Inspect `git status -sb` and `git log -12 --oneline` first. Never regenerate the project. Keep supplied materials unchanged. No production use, real payment, merge or external delivery.

## Reproduce the checkpoint

PowerShell at the workspace root. Node 24.19.0, npm 11.17.0, Docker Desktop and installed Chrome. Keep ports 3000 and 4000 free for browser tests. On a fresh checkout install with `npm ci`. Preserve existing local credentials and volume. Run these steps sequentially.

```powershell
npm run db:up
npm run generate
npm run db:migrate
npm run check
npm run integration
npm run e2e
```

For local development use `npm run demo` once if desired, then `npm run dev`. Open http://127.0.0.1:3000 and check http://127.0.0.1:4000/api/v1/ready. Stop the servers before testing again. See SETUP.md for the first-admin procedure and DB checks. Local development intentionally lacks real tax, delivery, payment, return, messaging and document policies. Use disposable test journeys for financial paths.

## Next task

FR-18. Extend the read-only refund review queue in apps/api/src/modules/returns.ts and apps/web/src/app/admin/refunds/page.tsx with an audited, permission-checked **lookup only** action for PROCESSING entries. Use a test adapter via server injection and the existing RefundSettlement.run implementation in refunds.ts. Require payments.read plus payments.refund. Add integration and Chrome tests for wrong role, pending initiation refusal, unknown result, mismatched payment/reference, replay and one terminal ledger entry. The action must never initiate a transfer, accept a provider result from the browser or release an uncertain hold. Configure no live provider. Keep FAILED records for manual review until an explicit recovery policy is supplied. Then continue TASKS.md gate 2. Record commands and results in all six progress docs.
