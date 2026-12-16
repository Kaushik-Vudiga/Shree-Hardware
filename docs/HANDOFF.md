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

FR-18. Continue the staff refund review workflow with explicit failure handling and reconciliation tests. Begin with apps/api/src/modules/refunds.ts, returns.ts and apps/api/test/commerce.integration.ts. Preserve the immutable request key, single initiation and processing hold. Add definitive failure, stale provider reference and recovery coverage. Never convert a timeout to failure or submit a second transfer. Keep live adapters off. Update the six progress documents and push a focused checkpoint. See TASKS.md for the following gates.
