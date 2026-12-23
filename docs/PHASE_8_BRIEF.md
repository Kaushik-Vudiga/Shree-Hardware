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

## Detailed acceptance gates

Read [FINAL_HARDENING_PLAN.md](FINAL_HARDENING_PLAN.md) for the full release gates, including owner decisions, operator MFA, neutral recovery, accessibility, performance and deployment authorization. Phase 8 can test local controls and prepare interfaces where external approval is absent.

### Modules and security

Cover identity, verification, directory, common authorization, customer, proofs, wholesale, quotes, checkout, pricing, payments, refunds, inventory, operations, notifications, expiry and database grants. Prove session revocation and suspension take effect on subsequent requests. Race one-use tokens and shared limits across application processes. Exercise cross-account reads and writes, independent permissions, permission loss during navigation and denied direct database access. Document unresolved MFA and recovery delivery dependencies.

### Financial integrity

Exercise duplicate, conflicting, delayed and unknown evidence, timeout after an attempted provider operation, wrong references and amount or currency mismatch. Assert capture and refund ceilings under concurrent attempts. Verify decimal allocation and historical price, tax, order and quotation snapshots across cutover. Uncertain outcomes remain held until authorized reconciliation. Commercial policies need owner approval.

### Inventory consistency

Race checkout, adjustment, expiry and capture on the same stock. Reconcile balances with movements and assert one terminal effect per reservation. Retain the 51-record backlog and injected audit rollback regression. Verify failed records remain visible without starving later records.

### Worker reliability

Interrupt before and after claim and commit. Run competing workers, expire leases, exhaust poison records and verify retry bounds. Assert no duplicate financial or stock effect and no unverified provider success. Record recovery timing and any process-local diagnostic limitations.

### Database and private evidence

Test runtime grants, protected functions, exclusion constraints and immutable evidence. Apply new migrations only. Replay and restore into fresh disposable databases after persistence or grant changes. Compare populated financial and stock invariants and application reads. Use synthetic proof keys to verify encryption identity binding, rotation and restored-key access. Real custody, retention and erasure require owner decisions.

### Test requirements and completion evidence

Run npm run check, npm run integration and npm run e2e sequentially. Exercise Chrome and Edge where installed, selected accessibility checks and isolated demo smoke. Run database replay and recovery drills when persistence or grants change. Record exact commands, outcomes, failures, affected requirement IDs and remaining gaps in TEST_REPORT.md and BACKEND_ACCEPTANCE_MATRIX.md. Document untested browser, manual accessibility, load and recovery objectives. Keep credentials and local artifacts out of Git.
