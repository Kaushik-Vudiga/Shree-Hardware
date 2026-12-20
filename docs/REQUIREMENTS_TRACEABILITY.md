# Requirements traceability · Phase 6

Primary coverage index for the V2 master §3 and UI §4. Status describes the local workflow, never launch approval. Backend names resolve to apps/api/src/modules/*.ts, screens to apps/web/src/app, models to apps/api/prisma/schema.prisma. Evidence keys map to apps/api/test/commerce.integration.ts (C), the auth integration suite (A), compiled unit tests (U), e2e/shop.spec.mjs (B) and database/demo-smoke.mjs (D). See TEST_REPORT for executed checks, OWNER_CONFIGURATION_CHECKLIST for approvals and UI_REFINEMENT_PLAN for interaction gaps.

| ID and requirement             | Backend                                                      | Screens                                                           | Principal models                                                          | Evidence                                                                                        | Status                           | Gaps and dependencies                                                                   |
| ------------------------------ | ------------------------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------- |
| FR-01 Catalogue discovery      | catalogue                                                    | /, /categories/[slug], /search, /account/wishlist                 | Product, Category, WishlistItem                                           | B mobile, empty search, wishlist, C private save                                                | PARTIALLY IMPLEMENTED            | Collections, broader filtering and sorting, approved catalogue                          |
| FR-02 Product detail           | catalogue, pricing                                           | /products/[slug]                                                  | ProductVariant, VariantSalesUnit, ProductImage                            | B purchase, related links and save                                                              | PARTIALLY IMPLEMENTED            | Approved images, richer trade cues and deeper spec coverage                                    |
| FR-03 SKU and units            | catalogue, pricing, cart, inventory                          | /admin/products, product detail, /cart                            | ProductVariant, UnitOfMeasure, VariantSalesUnit                           | C publication, conversion and stock, U precision                                                | IMPLEMENTED BUT PARTIALLY TESTED | Expand mixed dimensional and variant combinations, owner units                          |
| FR-04 Identity                 | identity, customers                                          | /register, /login, /account, /account/addresses                   | User, UserSession, PasswordReset, CustomerProfile, CustomerAddress        | A rotation, reset replay, C foreign address, B sign-in                                          | PARTIALLY IMPLEMENTED            | External reset, verification and recovery screens blocked by provider and consent       |
| FR-05 Guest basket             | cart, identity                                               | /cart, product detail, auth                                       | Cart, CartItem                                                            | C merge on login and logout, B merge on registration                                            | IMPLEMENTED AND TESTED           | Add multi-tab stress and long-term guest cleanup                                        |
| FR-06 Retail and coupons       | price-admin, promotions, checkout                            | /admin/products, /admin/promotions, /checkout                     | RetailPrice, Coupon, Promotion, CouponRedemption                          | C price conflicts, final use contention, D discount                                             | PARTIALLY IMPLEMENTED            | Effective-date changes available, need scope, cancellation and tax decisions            |
| FR-07 Wholesale onboarding     | wholesale, proofs                                            | /wholesale, /admin/wholesale                                      | WholesaleApplication, WholesaleDocument, WholesaleAccount                 | C encrypted synthetic proof, denial, approval race, D approval                                  | PARTIALLY IMPLEMENTED            | Real collection disabled pending retention, keys and eligibility                        |
| FR-08 Wholesale prices         | wholesale, pricing                                           | /admin/products, product and cart                                 | WholesalePriceTier, VariantSalesUnit                                      | U band boundaries, C tier repricing and suspension                                              | IMPLEMENTED BUT PARTIALLY TESTED | Owner price book, schedule editing and broader period tests                             |
| FR-09 RFQ                      | wholesale, quotes, checkout                                  | /wholesale/quotations, /new and /[id] below it, /admin/quotations | QuotationRequest, Quotation, QuotationItem, QuotationStatusHistory, Order | C revisions, expiry, conversion race, B offer, D replay                                         | IMPLEMENTED BUT PARTIALLY TESTED | Commercial settlement, tax and delivery rules absent, backlog load untested             |
| FR-10 Inventory                | inventory                                                    | /admin/inventory, /admin/inventory/alerts                         | InventoryLevel, InventoryTransaction, StockReservation                    | C adjustment races, balancing and precision, B stock alerts                                     | IMPLEMENTED BUT PARTIALLY TESTED | Reconcile opening counts and rehearse recovery at scale                                 |
| FR-11 Cart validation          | pricing, cart, promotions, checkout                          | /cart, /checkout                                                  | CartItem, RetailPrice, VariantSalesUnit, InventoryLevel                   | C stale preview, stock race and coupon denial                                                   | IMPLEMENTED BUT PARTIALLY TESTED | Broader price-change recovery and approved tax settings                                 |
| FR-12 Delivery                 | customers, checkout                                          | address book and checkout                                         | DeliveryZone, DeliveryPinCode, CustomerAddress                            | C unconfigured PIN, D covered checkout                                                          | PARTIALLY IMPLEMENTED            | Zone editor, schedules, cutoffs and approved fees                                       |
| FR-13 Checkout                 | checkout, tax                                                | /checkout, /orders/[id]/confirmation, /account/orders/[id]        | Order, OrderAddress, OrderItem, OrderItemTaxLine, OrderChargeTaxLine      | C authenticated server recalculation and replay, B ownership and payment states, D confirmation | IMPLEMENTED BUT PARTIALLY TESTED | Live policy absent, tax rounding and exceptions need owner review                       |
| FR-14 Payment                  | payments, payment-review | /account/orders/[id], /admin/payments/review                        | PaymentAttempt, WebhookEvent, PaymentTransaction                          | U signature, C signed raw capture replay and late capture, D scenarios                          | PARTIALLY IMPLEMENTED            | Merchant UI, provider read-back and exception recovery blocked, no merchant test        |
| FR-15 Order lifecycle          | checkout, payments, operations                               | /admin/orders, /account/orders and detail                         | Order, OrderStatusHistory                                                 | C expiry, cancellation and duplicate release, B stages                                          | PARTIALLY IMPLEMENTED            | Paid cancellation and exception resolution need policy                                  |
| FR-16 Fulfillment              | operations                                                   | /admin/orders, customer detail                                    | Shipment, ShipmentItem, ShipmentStatusHistory                             | C guarded full dispatch, B courier and tracking                                                 | PARTIALLY IMPLEMENTED            | Whole shipments only, delivery evidence and partial rules unresolved                    |
| FR-17 Invoices                 | operations, demo entry                                       | Demo order detail and staff orders                                | InvoiceSequence, Invoice, InvoiceItem, InvoiceCharge, invoice tax lines   | C duplicate issuance and totals, D download and ownership                                       | PARTIALLY IMPLEMENTED            | Legal template, seller, sequencing approval, compliant artifact and delivery            |
| FR-18 Returns and refunds      | returns, refunds                                             | customer order, /admin/returns, /admin/refunds                    | ReturnRequest, ReturnRequestItem, Refund, PaymentTransaction              | C quantity, balance, uncertain lookup and replay, B inspection, D settlement                    | PARTIALLY IMPLEMENTED            | Single line, manual failure review, disposition, notes and disbursement blocked         |
| FR-19 Catalogue administration | catalogue, price-admin                                       | /admin/products                                                   | Product, Category, ProductVariant, VariantSalesUnit                       | C publish, B staff create and stock                                                             | PARTIALLY IMPLEMENTED            | Cloud media and full attribute and variant editing                           |
| FR-20 Staff operations         | directory, operations, inventory, wholesale, quotes, returns | /admin and subroutes including /admin/customers                   | UserRole, RolePermission, User, Order, WholesaleAccount                   | C permission projection and audit, B directory and queues                                       | PARTIALLY IMPLEMENTED            | Search covers five scopes. Staff lifecycle and configuration activation remain open |
| FR-21 Audit                    | common.ts in src, reports, domain services                   | /admin/audit                                                      | AuditLog, inventory, payment and status ledgers                           | C directory, adjustment, refund and export audit, B event filter                                | IMPLEMENTED BUT PARTIALLY TESTED | Verify full action inventory, retention and off-host tamper controls                    |
| FR-22 Notifications            | notifications, operations                                    | /account/orders, /admin/notifications                             | Notification, NotificationOutbox                                          | C lease contention and retries, B staff inbox                                                   | PARTIALLY IMPLEMENTED            | External scheduling and delivery blocked by provider and consent                        |

Reports under /admin/reports cover dated order metrics and CSV, excluding settlement accounting. Support and policy routes provide navigation and unavailable states. Approved contact channels, legal publication and activating reviewed configuration remain open. Advanced campaigns, credit, pickup, marketplace, AI, POS and additional locations are OUT OF APPROVED SCOPE.

### Phase 5 · FR-14/18/20 payment exceptions

GET /api/v1/admin/payments/review and /:source/:id read WebhookEvent, PaymentAttempt and StockReservation. /admin/payments/review uses payments.read. Only orders.read adds an order reference. Status remains partial until provider reconciliation.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

FR-12/13/17/18/20/21/22 · apps/api/src/modules/configuration.ts, packages/contracts, apps/web/src/app/admin/configuration. GET /api/v1/admin/configuration (20 per page) requires configuration.draft or configuration.review. POST /preview and /drafts under this prefix require the former, POST /:id/review the latter and a distinct actor. Migration 0011 adds configuration_drafts and configuration_reviews. No activation route or settlement consumer.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

apps/api/src/modules/wholesale{,-directory}.ts, pricing.ts, notifications.ts, contracts and apps/web/src/app/admin/wholesale. GET /api/v1/admin/wholesale/{applications,accounts}[/:applicationId] maps to /admin/wholesale/{applications,accounts}?record=… (wholesale.read). POST /admin/wholesale/:id also requires wholesale.approve. GET /admin/tiers/:unitId and POST /admin/tiers use pricing.read + pricing.manage. UI /admin/wholesale/pricing/[id]. Existing application/account, proof, audit, session, outbox and wholesale tier tables. PARTIAL pending real verification rules.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

apps/api/src/modules/{catalogue,product-media,price-admin}.ts and apps/web/src/{components/gallery.tsx,app/admin/products,app/products}. GET /api/v1/admin/products, PUT /admin/products/:id/images (catalog.manage), POST /admin/products/:id/variants also requires pricing.manage. GET /admin/retail-prices/:id and /admin/products/retail/[id] UI require pricing.read + pricing.manage. Existing ProductImage, ProductVariant, attributes, units, stock and retail prices. Product cards and detail show local assets only. PARTIAL.

### Phase 5 · FR-04/12/20/21/22 · Account security

apps/api/src/modules/{identity,customers}.ts and apps/web/src/app/account/{profile,addresses}. Authenticated GET /api/v1/auth/sessions returns only dates and other active count. POST /auth/password and /auth/sessions/revoke-others require the current password. POST /addresses/:id/default checks type and owner. Existing users, user_sessions, password_resets, customer_addresses and audit logs.

### Phase 5 · FR-10/18/20 · Inventory and return queues

apps/api/src/modules/{inventory,returns}.ts, packages/contracts, apps/web/src/app/admin/{inventory/movements,returns,refunds}. GET /api/v1/admin/inventory/movements (inventory.read) uses InventoryTransaction, variants and units. GET /admin/returns (orders.read) uses requestedAt and ReturnStatusHistory. GET /admin/refunds (payments.read) uses updatedAt. PARTIAL.

### Phase 5 · FR-06/20/21 · Promotion usage

apps/api/src/modules/price-admin.ts, apps/web/src/app/admin/promotions and [id], packages/contracts. GET /api/v1/admin/promotions and /admin/promotions/:id/history require pricing.read. CouponRedemption records plus optional Order and AuditLog references. PARTIAL.


### Phase 6 · FR-06/20 · Coupon verification

Reconciled 5cac433, draft PR 1 and successful run 50082086388. Desktop and 360px coupon coverage in e2e/shop.spec.mjs exercises pricing.read history, empty results and inactive activation on /admin/promotions and /admin/promotions/[id]. Ordinary activation still needs approved settlement policy. No live transactions.


### Phase 6 · FR-20/21 · Reporting and immutable dimensions

GET /api/v1/admin/reports/activity and /admin/reports use IST intervals. reports.read gates orders, segment, SKU and category. Inventory, customer, promotion, RFQ, wholesale, return and payment metrics additionally check domain permissions. Migration 202612190012_reporting_snapshots preserves eligibility at checkout and single-category slugs. Multi-category rows are unattributed. Each report request has its own snapshot. Current statuses and inventory are not historical reconstructions.


### Phase 6 · FR-09/10/20/22 · Worker diagnostics

GET /api/v1/admin/diagnostics and /admin/diagnostics require operations.read. Financial queue counts also require payments.read. Expiry sweeps page through 50 due rows with transaction guards and isolate failures. Local timers reset on restart. No distributed health history, merchant polling, refund transfers or external sends.


### Phase 6 · FR-04/14/18/21/22 · Evidence and privilege boundaries

Signed capture evidence is deduplicated without editing event identity. Payment processing serializes provider payment IDs and checks references, currency, totals and state. Refund adapters get cancellation and a ten-second deadline. Runtime UPDATE grants narrowed on 14 tables. No proof of exactly-once external sends after ambiguous transport. Provider IDs still need update grants for initial binding. Verify them with merchant evidence before live resolution.


### Phase 6 · FR-20 · Mobile staff navigation

Replaced persistent fragment navigation with an accessible native workspace dialog. Desktop permission-filtered links are reused. Browser CI runs after integration with bundled Chromium and no retained checkout token. Android, iOS, screen reader and high zoom matrix incomplete.


### Phase 6 · FR-09–22 · Financial restore and measurements

Added npm run db:financial-drill and npm run measure. See RECOVERY_AND_PERFORMANCE.md for isolated restore, measured latency and proposed objectives. Off-host recovery, key escrow, PITR and full HTTP cutover still require infrastructure. Demo setup is separate.

## Work classification by requirement

The main matrix links implementation, data and test evidence. These notes supersede its older gap descriptions and distinguish individual subrequirements. Access to admin screens additionally follows [the endpoint inventory](COMPONENT_AND_ROUTE_INVENTORY.md). Remaining work uses B for backend, F for frontend functionality, V for UI refinement, E for external integration, O for owner input, I for infrastructure and T for tests.

| ID | Authority | Locally exercised | Remaining work |
|---|---|---|---|
| 01 | Public, owner saves | Search, category, sorting, wishlist | B/F richer facets, V grids, O licensed catalogue |
| 02 | Public, trade eligibility | Specs, unit selection, related, gallery controls | E media pipeline, V image hierarchy, T real assets |
| 03 | catalog.manage and pricing.manage | SKU creation and conversion checks | B lifecycle after sale, O unit choices, T mixed fractions |
| 04 | Self, reauthentication | Password change, session revocation, reset service, suspended and idle denial | E verification and reset delivery, F recovery, I shared throttling |
| 05 | Guest token or owner | Guest merge, duplicate-safe line operations | T tabs and long baskets, B cleanup |
| 06 | pricing.read and pricing.manage | Scheduled retail, coupon search and usage history, final-use contention | B/F schedule changes and scoped campaigns, O eligibility |
| 07 | Owner and wholesale staff | History, approval, suspension, proof denial | O retention, E/I proof custody, B processing |
| 08 | Approved account and pricing staff | Band history and period conflict | B/F safe edits, O tier policy, T future boundaries |
| 09 | Eligible owner and quotations.manage | Issue, revision, expiry, response, single conversion | F/V compare versions, O validity, T sustained expiry |
| 10 | inventory.read or inventory.adjust by operation | Alerts, ledger, hold, release, contention | O opening balances, T longer backlog, V dense tables |
| 11 | Basket owner | Repricing and stale preview | F clearer recovery, T multi-tab contention |
| 12 | PIN public, address private | Serviceability, address defaults, inactive proposal | B/F calendars and activation, O delivery rules |
| 13 | Authenticated owner | Replay, payment state, immutable segment and category | O tax, serviceability and reservation rules, T legal totals |
| 14 | Owner, signed webhook, payments.read | Capture, conflicts, review queue | B/E authenticated read-back, F merchant UX, O settlement, T sandbox |
| 15 | Owner, orders.read or manage | History, confirmation and unpaid cancel | B/F paid exceptions only after O policy |
| 16 | orders.manage plus delivery.manage | Whole-shipment guards and tracking | O evidence rules, B/F exceptions |
| 17 | orders staff issue, owner download in demo | Snapshots, sequence race and test artifact | O legal inputs, B compliant artifact, E delivery, I retention |
| 18 | Owner, order and payment rights split | Quantity caps, cumulative allocation, processing holds, failed review | O returns and disposition, B multi-line treatment, E authenticated transfers, T reconciliation |
| 19 | Catalogue and pricing staff | Publish, add SKU, specs, gallery, archive | B/F broader maintenance, E Cloudinary |
| 20 | Per-domain permissions | Staff search, directories, reports, diagnostics, proposals | B/F role lifecycle, activation, V desktop density, T queue scale |
| 21 | audit.read, reports.read | Immutable runtime history, CSV audit, evidence views | B event inventory, I retention, T privilege review |
| 22 | Self or permitted staff event | Inbox, read state, bounded retries, child-process restart | O consent, B/F preferences, E delivery, I scheduler, T ambiguous sends |

PARTIALLY IMPLEMENTED applies to workflows with usable portions. NOT IMPLEMENTED includes public recovery UI, independent staff administration and live policy activation. Real seller and policy inputs are BLOCKED BY OWNER DECISION. Delivery providers, real refunds and production proof custody are BLOCKED BY EXTERNAL CONFIGURATION and also need engineering. Demo values never discharge those requirements.


### Phase 6 · FR-04/09/14–22 · Isolated demonstration

Extended demo-smoke.mjs to check session reauthentication, profile changes, activity, diagnostics, payment queue, inactive proposal review, denial of self-review and cleanup for both staff leases. The demo writes synthetic records and consumes sample stock. Never reuse its policies for live operations.

### Phase 7 · FR-01–22 · Intake and acceptance

Restored Phase 6 evidence in b39c628 and reconciled 46 current pages and 107 handlers. BACKEND_ACCEPTANCE_MATRIX.md tracks subrequirements by local outcome.

### Phase 7 · FR-01/02 · Catalogue filters

GET /products now matches active brands, attribute/value, stock and effective retail ranges on a single offer. offer-filter.ts, shared storeFilters, Browse, Purchase and the product page preserve the selected unit. The approved category and mobile boards guided the filter choices.

### Phase 7 · FR-19/22 · Catalogue administration and inbox privacy

GET and PATCH /admin/categories plus /admin/categories UI, locked parent changes and archive guards, revision checks on PATCH /admin/products/:id. operations.ts now also masks refund references for payment-only staff.

### Phase 7 · FR-06/08 · Future price cancellation

POST /admin/price-schedules/cancel requires pricing.read and pricing.manage. Both price histories show cancelled records. Retail replacement now requires expectedId plus the expected amount. Migration 13, Prisma, grants, simulation query, price selection, shared contracts and admin forms changed together.

### Phase 7 · FR-04/20 · Identity and permanent staff

Migration 14, grants, seed, identity.ts, verification.ts and directory.ts add one-use email challenges, shared principal limits and audited GET /admin/staff. Profile reads verification state. POST /auth/verification/request is disabled without a sender. POST /auth/verification/confirm requires the matching signed-in user.

### Phase 7 · FR-12/14/20/22 · Endorsement, provider evidence and recovery

Serialize DELIVERY endorsement by PIN and reject overlapping half-open date windows on distinct codes. SUPPORT proposals already existed, now covered by validation and privilege tests. Split callback verification from transport, added permissioned read-only capture comparison and bounded notification receipt handling. Added process tests in interruption.integration.ts and lease-child.ts.
