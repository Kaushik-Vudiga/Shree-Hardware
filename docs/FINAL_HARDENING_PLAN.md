# Phase 6 · Astra hardening plan

Use the latest application revision in HANDOFF.md and verify the branch head independently. Preserve the isolated PostgreSQL and provider boundaries. These are release gates. Testing the local implementation does not authorize publication.

| Priority and area | Evidence now | Required work and acceptance | Dependency |
|---|---|---|---|
| P0 payment and refund reconciliation | Matched event replay and expiry are covered. Staff exception views are read-only. No merchant lookup | Require authenticated order, payment, amount and currency read-back. Exercise delayed, wrong-reference, failed and conflicting outcomes. Never deduct or transfer twice. Maintain holds on ambiguity | Merchant approval, escalation and accounting decisions |
| P0 eligibility and accounting | Settlement policies absent in ordinary use | Review seller, GST, HSN, coupon basis, charges and credit notes. Prove item, tax, invoice and refund sums on independently approved examples. Preserve snapshots | Owner and accountant |
| P0 evidence custody | Synthetic PNG and ephemeral AES keys only | Verify rotation against restored keys, retention and deletion, role separation, revocation and audit. No real upload before approval | Key custody, retention, consent |
| P0 identity | Argon2id and revocation covered. Unverified email and in-process throttle | Add verified enrollment, MFA for operators, shared rate limiting, neutral recovery responses. Test revocation races and account isolation across instances | Local tests, approved identity delivery service |
| P0 database and recovery | Local populated recovery and runtime denials verified | Rehearse encrypted recovery with populated orders, stock, captures, quotes, proof keys and refunds. Compare ledger totals, enforce negative privilege tests and run app reads. Measure RTO and RPO | Owner targets, secure offsite storage and key escrow |
| P1 operations | Expiry timers and bounded outbox retries. No external scheduler | Local diagnostics, record isolation and outbox interruption tested. Rehearse multi-process expiry and sustained backlog. Require one financial or stock effect per event and no sixth send | Local concurrency tests, provider opt-in separately |
| P1 configuration | Commercial settings inactive | Preserve tested history and stale-write checks. Verify separate reviewers, date overlaps and effective timezone. Require a separate authorized activation design | Owner policy decisions |
| P1 API and structure | Shared Zod inputs, incomplete OpenAPI output and large commerce fixture | Split reusable fixtures, test response contracts and error envelopes. Check every role combination including permission loss during navigation | Local |
| P1 performance | Bounded API and SQL probes in RECOVERY_AND_PERFORMANCE.md | Populate realistic distributions. Measure search, admin projections, cart merge, staff fan-out and queue query plans, bundle transfer and representative LCP, INP and CLS. Compare with master acceptance gates before adding indexes | Local first, field telemetry requires consent |
| P1 browser and accessibility | Chromium-based journeys, axe sampling and keyboard skip | Test Firefox, WebKit, mobile Safari, screen readers, 200% zoom, keyboard focus recovery, offline, slow requests and stale forms. Keep hosted Chromium tests passing | Local browser support and CI capacity |
| P1 functional gaps | See REQUIREMENTS_TRACEABILITY.md | Exercise remaining catalogue edits, eligibility and filtering, staff workflows, publication and support before release. Preserve inactive states when approvals are absent | Local implementation plus owner catalogue and policy content |
| P0 deployment | Loopback development only | Review TLS, proxy origin, cookies, secrets separation, alerting, rollback, incident response and launch signoff. No live deployment under this assignment | Separate written authorization |

## Deployment checklist, blocked pending authorization

1. Approve environment boundaries, trusted proxy, TLS, secure origins and cookies, secret rotation, MFA and verified contacts. Replace local-only configuration through a separately reviewed deployment change.
2. Back up and rehearse on a clean isolated host. Verify key recovery and PITR. Apply forward-only migrations as migrator, reconcile grants and seed, then run negative runtime tests. Preserve historical snapshots.
3. Prepare rollback by retaining the last compatible binary, testing old readers, stopping writes and reconciling in-flight settlements. Never blindly roll a payment ledger back to a snapshot.
4. Require live and ready probes, request correlation, redacted logs, volume monitoring, expiry lag and failed-event alerts, provider incident ownership and evidence of failover.
5. Validate approved commercial rules, external sandbox flows and accessibility with signoff. Obtain separate owner authorization for staging, launch and merge.
