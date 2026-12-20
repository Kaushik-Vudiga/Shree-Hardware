# Owner configuration checklist

All entries are OPEN. The trading gate covers the affected activity. Core gates block any commercial launch. Optional channels must remain off until approved. Test values demonstrate code paths only. Record named approvals, effective dates and change history outside test fixtures. Store secrets in an approved secret manager and document references only.

| Decision to supply                                                                                                         | Operational reason                              | Dependent modules                  | Gate                                  | Isolated evidence                    |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------- | ------------------------------------- | ------------------------------------ |
| Legal seller name, authorized signatory and contacts                                                                       | Identify contracting party                      | Invoicing, checkout, support       | Core                                  | Demo sample text                     |
| Registered and dispatch address, state and place-of-supply inputs                                                          | Determine source and invoice header             | Tax, delivery, invoices            | Core                                  | Synthetic only                       |
| GST registration status and identifiers, accountant-approved invoice fields and format                                     | Accurate statutory documents                    | BusinessProfile, Invoicing         | Core                                  | No valid fiscal profile              |
| Financial year, document prefix, sequence start, void and reissue controls                                                 | Prevent collisions and preserve history         | InvoiceSequence, invoices          | Core                                  | Test sequence                        |
| HSN per SKU, effective rates, component selection, delivery/handling tax, discount order and rounding                      | Reconcile checkout with invoice                 | TaxCategory, tax, quotes, checkout | Core                                  | Synthetic component rates            |
| Approved products, brands, specifications, SKUs, dimensions, selling conversions and tolerances                            | Correct quantities and descriptions             | Catalogue, pricing, inventory      | Core                                  | Fixture SKUs                         |
| Photographs, media rights, allowed formats and moderation                                                                  | Avoid unauthorized or misleading listings       | Catalogue, Cloudinary              | Before media                          | No licensed assets                   |
| Opening counts by SKU, online location and adjustment authority                                                            | Prevent phantom stock                           | Inventory and alerts               | Core                                  | Local stock and reason               |
| Retail price book, tax inclusion and effective dates                                                                       | Customer price commitment                       | RetailPrice, cart                  | Core                                  | Fixture prices                       |
| Wholesale minimums, quantity bands, periods and exceptions                                                                 | Resolve trade rates consistently                | Tiers and RFQ                      | Wholesale                             | Sample bands                         |
| Eligibility, independent reviewer roles, revocation and reapplication rules                                                | Protect trade terms                             | Wholesale accounts                 | Wholesale                             | Test approval and suspension         |
| Evidence types, validation thresholds, consent and who may view them                                                       | Minimize personal data                          | Proofs, wholesale review           | Before collection                     | Generated PNG in tests               |
| Encryption key custody, rotation, recovery, retention and erasure schedule                                                 | Keep evidence private through backup and expiry | Proof keys, storage, audit         | Before collection                     | Ephemeral key tests                  |
| Quote validity, revision, negotiation and acceptance rules                                                                 | Bind reviewed terms                             | RFQ, checkout                      | RFQ                                   | Test and demo offers                 |
| Covered PINs, boundary exceptions and delivery radius                                                                      | Block unsupported orders                        | DeliveryZone, addresses            | Core                                  | Demo PIN                             |
| Fees, distance/weight rules, minimum order and free-delivery thresholds                                                    | Deterministic checkout charges                  | Delivery, quotes, checkout         | Core                                  | Flat sample fee, no approved minimum |
| Days, windows, holidays, cutoff, capacity, courier and delivery evidence                                                   | Promise achievable fulfillment                  | Delivery, shipments                | Core                                  | Test courier only                    |
| Reservation duration, grace period and delayed capture escalation                                                          | Avoid overselling and orphan payments           | Checkout, inventory, payments      | Core                                  | Test and demo holds                  |
| Unpaid and paid cancellation rights, coupon reuse and fees                                                                 | Govern stock and funds                          | Orders, reservations, promotions   | Core                                  | Unpaid path only                     |
| Return window, eligible SKUs, reason and condition rules, collection cost                                                  | Decide eligible quantity                        | Returns and inspection             | Core                                  | Synthetic acceptance                 |
| Warranty period, evidence, supplier escalation and exclusions                                                              | Handle defects                                  | Support and returns                | Core                                  | None                                 |
| Refund timing, partial allocation, fee/tax reversal, final paise and failed-transfer escalation                            | Prevent duplicate or incorrect refunds          | Returns and refunds                | Core                                  | Offline simulations only             |
| Inspection authority, quarantine, restock and scrap rules                                                                  | Avoid unsafe resale                             | Returns, inventory ledger          | Core                                  | Condition only                       |
| Credit notes, numbering, tax adjustments and reconciliation owner                                                          | Account for reversals                           | Invoices, refunds                  | Core                                  | None                                 |
| Basic coupon scope, stacking, eligibility, redemption and restoration                                                      | Enforce discount limits                         | Promotions and checkout            | Promotions                            | Single synthetic code                |
| Merchant onboarding, approved environment, capture policy, key rotation, webhook verification, reconciliation and disputes | Safely settle funds                             | Razorpay, payment inbox, refunds   | Core                                  | Signed offline events only           |
| Sender, templates, channels, retries, bounce handling and escalation                                                       | Deliver verified messages                       | Notifications, identity, invoices  | Before external messages and recovery | In-app and test adapter              |
| Account verification, password recovery, consent versions and contact preferences                                          | Prove account control and lawful purpose        | Identity, profile, outbox          | Core                                  | Local login and reset tests          |
| Privacy, terms, shipping, cancellation, return, warranty, grievance contacts and publication approval                      | Show applicable customer commitments            | Storefront, support, checkout      | Core                                  | None                                 |
| Staff roles, privilege review, strong authentication and emergency access                                                  | Protect sensitive actions                       | RBAC and audit                     | Core                                  | Synthetic grants                     |
| Hosting, region, domain, TLS, secure origins, secrets management, deployment and rollback owners                           | Isolate live data                               | API, web, PostgreSQL, media        | Core                                  | Loopback only                        |
| Backup retention, encrypted offsite copies, recovery point and time objectives, restore drills                             | Recover business records                        | Database, documents and keys       | Core                                  | Local dump and restore               |
| Monitoring, retention, incident contacts and alert thresholds for errors, jobs, stock and payment discrepancies            | Detect failures and reconcile                   | Readiness, audit, workers          | Core                                  | Local logs only                      |

Require written approval and a separate activation change with fresh tests for each provider. No entry here authorizes commercial use or production deployment.

### Phase 5 · FR-14/18/20 payment exceptions

Assign the payments.read reviewer separately from orders.read. Supply authenticated provider lookup, escalation owner and authorized handling before enabling any resolution.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

Supply approved seller and invoice series, tax mappings, zones, operational rules and public support copy separately. Owner authorization, legal review, operator assignments, rollout and rollback design are required before any activation.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

Confirm reinstatement and verification renewal procedures before commercial use. No membership, credit, external delivery or real proof intake.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

Before licensed photos, specify approved assets, provider credentials, upload moderation, retention and deletion procedures. Tier and retail tax configuration remains inactive.

### Phase 5 · FR-04/12/20/21/22 · Account security

Approve recovery channel, verification rules, staff MFA and session policy. Confirm state code directory and billing address model before real invoicing.

### Phase 5 · FR-10/18/20 · Inventory and return queues

Determine retention for operational history and approve refund resolution and inventory disposition procedures. No new live control.

### Phase 5 · FR-06/20/21 · Promotion usage

Approve cancellation consumption, scope allocation and tax treatment before enabling redemption in ordinary operation.

## Phase 6 approvals still required

Independent endorsement is recorded evidence of review only. No proposal activates production settings. Confirm metric definitions, staff visibility and treatment of cancellations and refunds before using exports for business decisions. Name operators for failed payments, uncertain refunds, unmatched webhooks, overdue expiry and final notification leases. Approve escalation timing and delivery consent. Confirm the proposed 15-minute data-loss and four-hour restoration targets or specify alternatives. Choose off-host retention, encryption, key custodians and recovery witnesses. See [recovery notes](RECOVERY_AND_PERFORMANCE.md).
