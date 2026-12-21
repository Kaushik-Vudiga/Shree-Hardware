# Astra Prompt 8 — Deep Security, Financial Integrity and Operational Reliability

## Objective

Validate the existing implementation under adverse conditions. Correct confirmed defects and close approved local gaps. This brief preserves the planned Phase 8 scope for Antigravity.

## Scope and acceptance

- Authentication and authorization — test session expiry, revocation, suspension, password and verification token races, independent permissions and cross-account access. Exercise shared rate limits across processes.
- Financial integrity — test payment and refund replay, conflicting evidence, timeouts and capture ceilings. Verify decimal allocation, price cutover, immutable order and quote snapshots.
- Inventory — exercise competing checkouts, adjustments and expiry. Verify one release or capture per reservation and reconcile movement totals.
- Workers — test process interruption before and after commits, lease recovery, competing workers, poison records and retry exhaustion. Preserve uncertain provider outcomes.
- Database — inspect runtime and function privileges, constraints and immutable records. Use new migrations only. Replay and restore into fresh local databases when persistence or grants change.
- Private proofs — test synthetic encryption, identity binding, key rotation and recovery. Keep real key custody, retention and document collection disabled.
- Configuration — prove inactive proposals cannot affect commercial calculations. Record owner decisions before any activation.
- Operations — validate diagnostics, bounded queries, API errors, fixture isolation and local performance. Exercise Chrome, Edge, selected accessibility checks and isolated demo smoke.
- Record test commands, outcomes, limitations and remaining work in the acceptance matrix, audit and handoff.

## Existing evidence

Phase 7 already implemented catalogue filters, category and product revision guards, future price cancellation, shared authentication limits, one-use verification, staff visibility and provider comparison. The 51-record backlog test covers competing service sweeps and rollback after injected audit failure. Process tests cover a worker exiting after claim and recovery after lease expiry. Consult TEST_REPORT.md for exact outcomes and limitations.

## Exclusions

No real payment or refund, external messages, uploads, production deployment, schema resets or deletion of volumes. No invented tax, delivery, retention or access policies. Do not claim production readiness from synthetic tests. Keep provider and commercial activation disabled until explicitly approved.
