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

Phase 3 priority 2 after FR-18. Add the isolated opt-in demo using separate shree_hardware_demo and shree_demo, synthetic delivery, checkout, signed offline capture, invoicing and lookup-only refund review. Exercise a complete owner journey, refusal checks and ordinary-mode regression. Keep credentials, dev/test data and original materials intact. Then FR-07/09 in TASKS.md.
