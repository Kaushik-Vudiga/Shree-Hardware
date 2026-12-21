# Antigravity handoff · Phase 6

Use the existing [private branch and draft PR 1](https://github.com/Kaushik-Vudiga/Shree-Hardware/pull/1). No merge, force push, deployment, live money movement, external messages or real documents. No environment secrets in source.

| Checkpoint | Evidence |
|---|---|
| Intake | 5cac433540926609ddad6367f8b6fedd4760258f and the interrupted report edits |
| Latest API and web code | 46e21a168e8c38225d472821f674f804678f4f28 including [hosted browser CI](https://github.com/Kaushik-Vudiga/Shree-Hardware/actions/runs/50481193134) |
| Recovery and measurement commands | 39fc13d69a6e78d7bd5096a9bfda78c17220be88, [CI](https://github.com/Kaushik-Vudiga/Shree-Hardware/actions/runs/50481301881) |
| Latest tested application and operational checkpoint | b176feefc0328a2945893e5c45440e19644c9f81 including the separate local demo smoke runner. [CI run 50482366986](https://github.com/Kaushik-Vudiga/Shree-Hardware/actions/runs/50482366986) |
| Subsequent documentation | Resolve the documentation SHA and its own run from Git and PR checks. CI runs on each pushed PR head |

```powershell
git status -sb
git log -8 --oneline
git rev-parse HEAD
git log -1 --format=%H -- README.md docs
git ls-remote origin refs/heads/feat/initial-fullstack-build
git rev-list --count origin/main..HEAD
git rev-list --left-right --count HEAD...origin/feat/initial-fullstack-build
```

Read [agent brief](ANTIGRAVITY_CONTINUATION_BRIEF.md) first, then [setup](SETUP.md), [backend assessment](BACKEND_READINESS_REPORT.md), [test evidence](TEST_REPORT.md) and [inventory](COMPONENT_AND_ROUTE_INVENTORY.md). The branch has 12 applied migrations. No resets. Dev and demo use different databases, cookies, ports and opt-ins. Start them separately. Synthetic tests add rows. Recovery creates additional private databases.

## Exact first implementation task

Add an isolated PostgreSQL regression for a backlog of 51 due reservations with a persistent first-row failure. Run two expiry services concurrently, verify later rows release exactly once, verify the failed row stays visible in diagnostics, then remove the test fault and verify one successful release. Use test-only fault injection and a fresh synthetic fixture, never an HTTP bypass. Repeat for SENT quotations. Preserve the batch cap and every order and stock lock.

Use npm run check, npm run integration and npm run e2e sequentially. Proceed with boards 04/01 and 45/07 after this gate. Preserve all guards in the [UI plan](UI_REFINEMENT_PLAN.md). Refer blocked business settings to the [owner checklist](OWNER_CONFIGURATION_CHECKLIST.md).

### Phase 7 · FR-01–22 · Intake and acceptance

Implement server-filtered catalogue results tied to the same SKU and selling unit, then guarded administrative edits and pricing.

### Phase 7 · FR-01/02 · Catalogue filters

Protect category hierarchy changes and product edit/archive writes against stale copies. Verify refund inbox masking for payments-only readers.

### Phase 7 · FR-19/22 · Catalogue administration and inbox privacy

Implement guarded cancellation of future per-unit retail and wholesale schedules, preserving effective prices and exclusion constraints.

### Phase 7 · FR-06/08 · Future price cancellation

Add owner-bound email challenges, a shared login budget and read-only staff visibility. Run migration replay and both recovery drills after schema changes.

### Phase 7 · FR-04/20 · Identity and permanent staff

Test independent worker competition and outages. Harden callback, lookup, dispatch and delivery proposal boundaries. Rerun populated recovery.

### Phase 7 · FR-12/14/20/22 · Endorsement, provider evidence and recovery

Connect controlled active brand assignment and compare saved quotation versions for staff and customers. Rerun final browser, static and API checks.

## Current handoff

Use ANTIGRAVITY_HANDOFF.md and ANTIGRAVITY_START_HERE.md for the recovered Phase 7 checkpoint. PHASE_8_BRIEF.md specifies the next milestone. The Phase 6 details below are historical. The final validation results are in TEST_REPORT.md. Resolve the current SHA with git rev-parse HEAD and compare it with the remote feature branch.
