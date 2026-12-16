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

For local development use `npm run demo` once if desired, then `npm run dev`. Open http://127.0.0.1:3000 and check http://127.0.0.1:4000/api/v1/ready. Stop the servers before testing again. See SETUP.md for the first-admin procedure and DB checks. Local development intentionally lacks real tax, delivery, payment, return, messaging and document policies. For the isolated owner demo, follow docs/SETUP.md. Use only synthetic records.

## Next task

FR-20 customer directory. Require customers.manage, keep list fields minimal and audit detail reads. Gate recent orders separately with orders.read and wholesale information with wholesale.read. Keep external reset delivery disabled. Continue remaining gate 5 in TASKS.md.
