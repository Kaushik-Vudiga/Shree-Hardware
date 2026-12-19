# Shree Hardware local implementation

2026-12-17 · Branch `feat/initial-fullstack-build` · Baseline `9beafbb` · Phase 4 resumed at verified `038c8ea`. See [the current coverage matrix](REQUIREMENTS_TRACEABILITY.md) and [independent review](ENGINEERING_AUDIT.md).

**PARTIAL. Development and test only.** All external merchant and messaging behavior stays disabled. Local PASS refers to the stated subset. See TEST_REPORT.md for commands, KNOWN_ISSUES.md for gaps and SETUP.md to run.

| Gate              | Result       | Working scope                                                                                                                                                                                   |
| ----------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–2               | PASS locally | Original materials intact, locked workspaces, database roles, migrations 0001–0010, constraints, seed, test DB and recovery drill                                                               |
| FR-04,21          | PARTIAL      | Argon2id, hashed revocable sessions, CSRF checks, rate limiting, reset consumption, profile, owned addresses, permission and audit controls                                                     |
| FR-01–03,05,10,19 | PARTIAL      | Category, product and multi-unit SKU publication, search, inventory ledger, guest cart and authenticated merge                                                                                  |
| FR-06,08,11       | PARTIAL      | Effective retail and approved quantity tiers, cart repricing and policy-gated net coupon pricing with atomic limits                                                                             |
| FR-07,09          | PARTIAL      | Application and independent approval, suspension, synthetic private registration proof, owned RFQ destination, admin preview and offer, revision, withdrawal, decline and single-use conversion |
| FR-12–15          | PARTIAL      | Delivery checks, preview and conditional submission, reservations, cancellation and expiry, signed capture inbox, exceptions and order history                                                  |
| FR-16–18          | PARTIAL      | Whole-order shipment controls, internal invoice issuance and reconciliation, inspected returns and locked refundable balance                                                                    |
| FR-20–22          | PARTIAL      | Role-based dashboard, operational queues, inventory history, dated paid sales, restricted export, audit view, transactional messages and retry adapter                                          |
| §§4,11,12         | PARTIAL      | Responsive dark storefront and admin, Chrome and Edge journeys and component states. Release, production monitoring and owner approvals outstanding                                             |

## Checkpoints after resuming

- `21b0aa1` and `2d37c3f` return quantities, financial limits and panels
- `2c2e21b` customer and admin quotation lifecycle
- `5201a4f` encrypted synthetic documents and reviewer gate
- `685696f` and `6d15977` notification delivery contract, tracking and stock release
- `0403cf0` dashboard, audit history and dated reports
- `10e777d` policy-controlled cart orders and coupon race protection
- `90606ab` refund reconciliation boundary and synthetic browser journey through inspection and pending refund
- Recovery drill verified a fresh replay of nine migrations and a separate local backup restore.
- `9957f78` clean migration replay, keyboard, network and accessibility coverage.
- `54e5835` FR-18 review queue at /admin/refunds. Filtered and paginated current statuses under payments.read, including failure and uncertain holds. Audited PROCESSING status check with injected lookup only. No merchant adapter.

- `2100a5c` FR-07–09/11–18/22 offline owner demo in apps/api/src/demo.ts, database/demo-*, database/local.mjs and web order, checkout and refund screens. See SETUP.md for the isolated 3100/4100 procedure. No merchant or legal launch readiness.
- `18f4cca` FR-09 customer RFQ composer and history, staff and owner request filters and version history, repeat-safe expiry worker. No schema change.
- `64e2c9e` FR-07 dedicated proof access, version-aware encryption and retention policy evaluation in apps/api/src/modules/proof-keys.ts. Persistent custody, rotation and erasure remain disabled.
- `e63215b` FR-01/02 and §4 wishlist. Migration 0010, apps/api/src/modules/catalogue.ts and /account/wishlist. Save/remove products, select selling units for cart, related products and category filtering.
- `5afd805` FR-06/11/19 immediate and scheduled retail updates, coupon drafts, editing before use, limits, activation and pause in price-admin.ts and /admin/promotions. Live redemption remains disabled.
- FR-10/15/20/22 customer and staff order history filters and pagination, staff operational inbox, audited reorder levels, stock alerts and reserved balance in movement history.

## Phase 4 · resumed 038c8ea

- FR-20/21. Added apps/api/src/modules/directory.ts, shared contracts and /admin/customers list and detail. Only customer profiles without staff privileges qualify. Orders and wholesale status require separate grants. Integration and browser checks in commerce.integration.ts and shop.spec.mjs.

- 577094b directory pushed. FR-15/18/20/22. Moved staff returns to /admin/returns with number and status filters. Updated payment labels across staff and customer orders, capped interrupted dispatch, serialized transaction commands and extended database/local.mjs restore probes.

- 00daa2b pushed. FR-04/20. Hardened temporary operator access in identity.ts and database/demo-smoke.mjs. Added rollback-only demo-admin rehearsal in database/local.mjs. Browser smoke includes wishlist, directory, reports and permission removal.

- 063c651 pushed. FR-14/18/22. Signed matched exceptions finish once with a staff alert. Added order and capture consistency checks before refund staging and cumulative demo allocation. No provider access.

- 18f8522 pushed. FR-13/15/20 and §4.3. Added order confirmation under /orders/[id]/confirmation, permission-aware workspace search, support and unpublished policies. Review findings and next tasks are in ENGINEERING_AUDIT.md, OWNER_CONFIGURATION_CHECKLIST.md, REQUIREMENTS_TRACEABILITY.md and UI_REFINEMENT_PLAN.md.

- a44be0b passed Actions. FR-04 and DB01. Narrowed test server and synthetic capture credentials in playwright.config.mjs and e2e/shop.spec.mjs. Updated database.ts to skip ordinary runtime credentials in demo and tests. Extended demo-smoke.mjs to exercise pending and confirmed checkout screens.

### Coverage at handoff

The traceability matrix classifies 1 of 22 local workflows as implemented and tested, 7 as implemented but partially tested and 14 as partially implemented. A missing production setting is never inferred from the demo. Key release blockers are grouped in the audit and owner checklist.

Latest verified application revision `10a0e48` passed local and GitHub checks. Six Phase 4 implementation commits from `038c8ea`, followed by a documentation-only evidence checkpoint. [Draft PR #1](https://github.com/Kaushik-Vudiga/Shree-Hardware/pull/1) remains open. No deployment or merge.

### Phase 5 · FR-14/18/20 payment exceptions

Resumed at 9165424 on feat/initial-fullstack-build. Added apps/api/src/modules/payment-review.ts, shared schemas, staff navigation and evidence pages. No schema or history changes.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

PARTIAL · Configuration proposals for seller and invoice, SKU tax component, delivery, operations and support content are isolated from live tables. Reviewed proposals remain inactive.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

FR-07/08/20/21/22 expanded. Separate application and account lists with status, paginated business/city search, detail, review, suspension and reinstatement. Unit history supports immediate and scheduled wholesale rates.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

FR-01/02/03/06/19 expanded. Searchable archive, category and sorting filters, staff specification inputs, new SKU with optional pack, read-only unit conversions, retail history and product placeholder galleries. No remote media connection.

### Phase 5 · FR-04/12/20/21/22 · Account security

FR-04/12/20/21/22 PARTIAL · Dedicated profile, password change with reauthentication, active session summary, sign out other sessions, ownership-safe shipping and billing preferences and support navigation.

### Phase 5 · FR-10/18/20 · Inventory and return queues

FR-10/18/20 expanded · Searchable stock movement history, staff return status timeline and independent return request/refund update dates. Corrected refund field visibility.

### Phase 5 · FR-06/20/21 · Promotion usage

FR-06/20/21 expanded · Retail coupon search by name/code and status, paginated usage and permission-limited changes.


### Phase 6 · FR-06/20 · Coupon verification

Reconciled 5cac433, draft PR 1 and successful run 50082086388. Desktop and 360px coupon coverage in e2e/shop.spec.mjs exercises pricing.read history, empty results and inactive activation on /admin/promotions and /admin/promotions/[id].


### Phase 6 · FR-20/21 · Reporting and immutable dimensions

GET /api/v1/admin/reports/activity and /admin/reports use IST intervals. reports.read gates orders, segment, SKU and category. Inventory, customer, promotion, RFQ, wholesale, return and payment metrics additionally check domain permissions. Migration 202612190012_reporting_snapshots preserves eligibility at checkout and single-category slugs.


### Phase 6 · FR-09/10/20/22 · Worker diagnostics

GET /api/v1/admin/diagnostics and /admin/diagnostics require operations.read. Financial queue counts also require payments.read. Expiry sweeps page through 50 due rows with transaction guards and isolate failures.


### Phase 6 · FR-04/14/18/21/22 · Evidence and privilege boundaries

Signed capture evidence is deduplicated without editing event identity. Payment processing serializes provider payment IDs and checks references, currency, totals and state. Refund adapters get cancellation and a ten-second deadline. Runtime UPDATE grants narrowed on 14 tables.


### Phase 6 · FR-20 · Mobile staff navigation

Replaced persistent fragment navigation with an accessible native workspace dialog. Desktop permission-filtered links are reused. Browser CI runs after integration with bundled Chromium and no retained checkout token.


### Phase 6 · FR-09–22 · Financial restore and measurements

Added npm run db:financial-drill and npm run measure. See RECOVERY_AND_PERFORMANCE.md for isolated restore, measured latency and proposed objectives.


### Phase 6 · FR-04/09/14–22 · Isolated demonstration

Extended demo-smoke.mjs to check session reauthentication, profile changes, activity, diagnostics, payment queue, inactive proposal review, denial of self-review and cleanup for both staff leases.
