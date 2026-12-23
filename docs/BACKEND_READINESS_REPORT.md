# Backend readiness for Antigravity

Local engineering assessment, 19 December 2026. See [evidence](TEST_REPORT.md), [audit](ENGINEERING_AUDIT.md), [routes](COMPONENT_AND_ROUTE_INVENTORY.md) and [recovery](RECOVERY_AND_PERFORMANCE.md). Assessment is per workflow. **Yes** permits UI iteration with preserved contracts. **Limited** permits the named working states only. Neither means a module is ready for public use.

C denotes the commerce PostgreSQL suite, A the auth suite, G grant and configuration suites, U compiled unit and health tests, P process restart, B browser, D isolated demo and R recovery probes. The last column identifies the work and dependencies that remain after the local evidence.

| Module | Working surface | Evidence | UI | Remaining work and dependencies |
|---|---|---|---|---|
| Architecture | Nest modules, shared contracts, App Router and loopback API | U, B | Yes | Separate production environment, ingress, health alerts and deployment rehearsal |
| Authentication | Argon2id, hashed session tokens, idle and absolute expiry, password rotation, single-use reset service | A, B | Limited | Verify email, choose recovery and staff MFA, implement delivery, shared abuse controls and session review |
| Authorization | Re-read active user grants, resource ownership, restricted projections | A, G, C | Limited | Staff lifecycle, step-up access, audited provisioning and revocation signoff |
| Catalogue | Search, related products, attributes, gallery, saved products, variants and archive | C, B | Yes | Advanced facets, richer variant maintenance, approved catalogue and media |
| Inventory | One online location, ledger, low-stock alerts, precision, reservation and release | U, C, R | Yes | Opening reconciliation, backlog soak, approved disposition and adjustments |
| Pricing | Exact decimal periods, bands and price history | U, C, B | Yes | Schedule amendment/cancellation policy, approved price book, tax settings |
| Promotions | Single retail coupon, limits, redemption history and status | C, B | Limited | Category and variant scopes, accounting treatment and campaign policy |
| Cart | Guest and owned basket, login merge and repricing | C, B | Yes | Multi-tab recovery, cleanup and high-line-count tests |
| Checkout | Address, PIN, server digest, quantities, snapshot placement and replay | C, D | Limited | Approved service areas, fees, holidays, cutoff, tax, holds and policy activation |
| Payments | Signed event inbox, reference serialization, guarded capture, read-only exceptions | U, C, D | Limited | Provider order read-back, failed events, settlement reconciliation, authenticated recovery, merchant credentials and webhook drill |
| Orders | Customer confirmation, history, staff queues, unpaid cancellation | B, C, D | Yes | Paid cancellation and delivery exceptions require approved policy and backend work |
| Fulfillment | Whole-shipment state transitions, courier and timeline | B, C, D | Yes | Delivery evidence and exception decisions. Keep partial fulfillment disabled |
| Invoices | Transactional issue, sequence, snapshots, isolated test download | C, D, R | Limited | Accountant signoff, legal numbering, seller, compliant output, storage and delivery |
| Wholesale | Restricted onboarding, review, suspension, approvals, tier gating | C, B, D | Limited | Eligibility and evidence policy, durable proof handling, reviewer operations |
| Quotations | Request, version, revision, decline, expiry and single-use conversion | C, B, D | Yes | Final comparison UI, approved validity, tax and delivery settlement settings |
| Returns | Single-line request, inspection and held limits | C, B, D | Limited | Eligibility, multi-line treatment, zero value, shipping allocation, warranty and disposition |
| Refunds | Verified capture ceiling, held amounts, processing fence, bounded adapter and lookup | U, C, D | Limited | Authenticated merchant outcome, definitive failure policy, credit notes, transfers and reconciliation |
| Customer management | Profile, addresses, private wishlist, limited directory | A, B, C | Yes | Consent, contact verification, supported access management and recovery |
| Reporting | IST metrics, CSV, segments, paid rankings, separate ledger and queue summaries | B, C, R | Yes | No settlement or accounting reports. Older dimensions unknown. Load test long ranges |
| Notifications | Private in-app records, scoped staff inbox, leased outbox | B, P, C | Limited | Provider, consent, preferences, idempotent delivery, scheduling, escalation and retention |
| Workers | Bounded keyset sweeps, record isolation, shutdown drain and permissioned diagnostics | U, C, P, B | Yes | Persistent telemetry, distributed alerts and multi-process expiry/backlog trials |
| Configuration | Validated inactive versions and independent review | G, B | Limited | Approved activation, rollback, impact preview, policy content and access control |
| Audit | Append-only runtime access, filtered events and exports | C, G, B, R | Yes | Event coverage review, retention, restricted export and independent tamper detection |
| Media | Restricted synthetic PNG processing, proof encryption and public gallery controls | U, C, B | Limited | Cloudinary upload authorization, licensing, safe deletion, private scanning, key custody and recovery |
| Database | Twelve migrations, reviewed SQL, restricted writes, isolated roles, populated restore | G, C, R | Yes | Off-host encrypted backups, PITR, storage monitoring, immutable binding review and key recovery |
| API contracts | Shared schemas and types, validation, errors, request ID, JSON OpenAPI | C, A, B | Yes | Expand response schemas and generated docs. Split dependent fixtures into focused tests |

## Decisions for the next team

1. Start dedicated refinement on catalogue, basket, profile, addresses, wishlist, order history, RFQ history, stock, directories, reports and diagnostics. Show disabled commercial gates truthfully.
2. Substantial engineering remains for verified identity, staff access, commercial policy activation, external reconciliation, legal invoice generation, secure media and messaging.
3. Narrow local follow-ups include list empty states, RFQ comparison layout, unknown report labels, filter reset, keyboard and long-reference checks. Keep their existing data contracts.
4. Owner-only inputs include business copy, product facts, support contact, licensed assets and operating choices. Most choices also need wiring, tests and approval after supply.
5. Merchant callbacks, provider lookup and refunds, mail or SMS, Cloudinary, key management, scanning, backup storage and monitoring require real implementation or authorized external trials.
6. No working live actions exist for verified recovery, publishing policy, staff provisioning, payment resolution, official invoices, live transfers, proof custody or notification delivery. Build only their supported local states.
7. Unverified contacts, unknown financial outcomes, undeployed policies, unprotected operational infrastructure and untested legal artifacts block production.
8. Before staging, finish environment separation, security and role review, rehearsal on masked data, reversible migrations, alerting and off-host recovery. Obtain explicit staging approval.
9. Before commercial launch, reconcile stock and opening financial data, complete provider and adverse-path trials, verify accessibility and legal requirements, train operators and obtain written release approval.
