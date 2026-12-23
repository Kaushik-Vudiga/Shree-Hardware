# Backend acceptance matrix · Phase 7

Each row counts one independently reviewable behavior under V2 MASTER_SPECIFICATION.md §3, with screen expectations from §4 and validation from §11. Suffixes are tracking IDs. Rows share the implementation, API, data and authority references immediately above each table. Evidence names identify domain suites. The limitations column distinguishes unverified behavior from exercised paths. A means only the named local behavior has evidence. No provider or live result follows from a simulation. P and N are remaining local implementation, V is validation debt. Every row has one primary classification. O and X identify the blocking owner or provider dependency. Other rows have no outstanding external dependency for the stated local scope. See OWNER_CONFIGURATION_CHECKLIST.md and TEST_REPORT.md for details.

136 rows. A = ACCEPTED — IMPLEMENTED AND TESTED (88). V = IMPLEMENTED — ADDITIONAL VALIDATION REQUIRED (9). P = PARTIALLY IMPLEMENTED (7). N = NOT IMPLEMENTED (0). O = BLOCKED BY OWNER DECISION (18). X = BLOCKED BY EXTERNAL CONFIGURATION (10). U = UI REFINEMENT ONLY (4). S = OUT OF APPROVED SCOPE (0).

## FR-01 Catalogue discovery

Modules catalogue. Screens /, /categories/[slug], /search, /account/wishlist. Data Product, Category, WishlistItem. Access Public, owner saves. Evidence B mobile, empty search, wishlist, C private save.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-01.01 | Public keyword and category lookup | A | Retain regression |
| FR-01.02 | Private saved products | A | Retain regression |
| FR-01.03 | Page boundaries and stable sort | A | Integration covers 13 tied featured products over two pages |
| FR-01.04 | Attribute filter | A | Retain regression |
| FR-01.05 | Brand filter | A | Retain regression |
| FR-01.06 | Stock filter | A | Retain regression |
| FR-01.07 | Retail price range | A | Retain regression |
| FR-01.08 | Collections | A | Featured membership and filtered reads tested with archived exclusions |
| FR-01.09 | Responsive grid | U | compare mobile and desktop to boards |

## FR-02 Product detail

Modules catalogue, pricing. Screens /products/[slug]. Data ProductVariant, VariantSalesUnit, ProductImage. Access Public, trade eligibility. Evidence B purchase, related links and save.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-02.01 | Product and unit detail | A | Retain regression |
| FR-02.02 | Specification and gallery metadata | A | Retain regression |
| FR-02.03 | Related links | V | verify archived exclusions |
| FR-02.04 | Eligibility hints | V | check suppressed suspended price hints |
| FR-02.05 | Licensed product media | X | connect authorized Cloudinary delivery after owner supplies assets |
| FR-02.06 | Gallery zoom | U | complete keyboard and motion pass |

## FR-03 SKU and units

Modules catalogue, pricing, cart, inventory. Screens /admin/products, product detail, /cart. Data ProductVariant, UnitOfMeasure, VariantSalesUnit. Access catalog.manage and pricing.manage. Evidence C publication, conversion and stock, U precision.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-03.01 | Single and multiple SKU creation | A | Retain regression |
| FR-03.02 | Base conversions and step checks | A | Retain regression |
| FR-03.03 | Mixed fractional steps | V | extend base precision matrix |
| FR-03.04 | Subsequent unit edits | P | version units without altering past lines |

## FR-04 Identity

Modules identity, customers. Screens /register, /login, /account, /account/addresses. Data User, UserSession, PasswordReset, CustomerProfile, CustomerAddress. Access Self, reauthentication. Evidence A rotation, reset replay, C foreign address, B sign-in.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-04.01 | Local registration and login | A | Retain regression |
| FR-04.02 | Logout and rotation | A | Retain regression |
| FR-04.03 | Password change and session revocation | A | Retain regression |
| FR-04.04 | Address isolation and defaults | A | Retain regression |
| FR-04.05 | Profile update | A | Retain regression |
| FR-04.06 | One-use reset service | A | Retain regression |
| FR-04.07 | Recovery messages | X | authorize sender and test protected links |
| FR-04.08 | Email verification service | A | Retain regression |
| FR-04.09 | Verified delivery | X | obtain approved mail and test delivery |
| FR-04.10 | Shared abuse controls | P | validate deployment IP controls, registration enumeration and distributed saturation |
| FR-04.11 | Shared account login limit | A | Retain regression |
| FR-04.12 | Profile hierarchy | U | refine security and address layout |

## FR-05 Guest basket

Modules cart, identity. Screens /cart, product detail, auth. Data Cart, CartItem. Access Guest token or owner. Evidence C merge on login and logout, B merge on registration.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-05.01 | Guest cart and merge | A | Retain regression |
| FR-05.02 | Owner isolation | A | Retain regression |
| FR-05.03 | Concurrent tab merge | V | exercise multiple sessions with changed units |

## FR-06 Retail and coupons

Modules price-admin, promotions, checkout. Screens /admin/products, /admin/promotions, /checkout. Data RetailPrice, Coupon, Promotion, CouponRedemption. Access pricing.read and pricing.manage. Evidence C price conflicts, final use contention, D discount.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-06.01 | Retail price history and effective schedule | A | Retain regression |
| FR-06.02 | Supersede future retail schedule | A | Retain regression |
| FR-06.03 | Atomic coupon use and limits | A | Retain regression |
| FR-06.04 | Redemption history | A | Retain regression |
| FR-06.05 | Product and category coupon allocation | O | approve eligible subtotal and residual paise rules |
| FR-06.06 | Restoration after cancellation | O | approve consumption semantics |

## FR-07 Wholesale onboarding

Modules wholesale, proofs. Screens /wholesale, /admin/wholesale. Data WholesaleApplication, WholesaleDocument, WholesaleAccount. Access Owner and wholesale staff. Evidence C encrypted synthetic proof, denial, approval race, D approval.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-07.01 | Application and status | A | Retain regression |
| FR-07.02 | Approve and reject workflow guards | V | test rejection and reapplication separately |
| FR-07.03 | Suspension and reinstatement | A | Retain regression |
| FR-07.04 | Rejection visibility | V | verify private notes and history |
| FR-07.05 | Synthetic proof binding and review | A | Retain regression |
| FR-07.06 | Real proof collection | O | approve types retention and disposal |
| FR-07.07 | Key custody | X | authorize key manager and isolated restoration |

## FR-08 Wholesale prices

Modules wholesale, pricing. Screens /admin/products, product and cart. Data WholesalePriceTier, VariantSalesUnit. Access Approved account and pricing staff. Evidence U band boundaries, C tier repricing and suspension.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-08.01 | Per-unit wholesale tiers | A | Retain regression |
| FR-08.02 | Boundary checks and period conflicts | A | Retain regression |
| FR-08.03 | Suspended account price exclusion | A | Retain regression |
| FR-08.04 | Supersede future tiers | A | Retain regression |
| FR-08.05 | Price book | O | owner supplies verified levels |

## FR-09 RFQ

Modules wholesale, quotes, checkout. Screens /wholesale/quotations, /new and /[id] below it, /admin/quotations. Data QuotationRequest, Quotation, QuotationItem, QuotationStatusHistory, Order. Access Eligible owner and quotations.manage. Evidence C revisions, expiry, conversion race, B offer, D replay.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-09.01 | Request and staff revision | A | Retain regression |
| FR-09.02 | Expiry and withdrawal guards | A | Retain regression |
| FR-09.03 | Single-use conversion | A | Retain regression |
| FR-09.04 | Address or eligibility changes | V | exercise stale acceptance after delivery changes |
| FR-09.05 | Version comparison | A | Staff and customer comparison uses saved versions; browser journey covers changed prices and terms |
| FR-09.06 | Commercial validity | O | approve validity and delivery rules |

## FR-10 Inventory

Modules inventory. Screens /admin/inventory, /admin/inventory/alerts. Data InventoryLevel, InventoryTransaction, StockReservation. Access inventory.read or inventory.adjust by operation. Evidence C adjustment races, balancing and precision, B stock alerts.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-10.01 | Online stock adjustments and reason | A | Retain regression |
| FR-10.02 | Reservation contention | A | Retain regression |
| FR-10.03 | Release and capture ledger | A | Retain regression |
| FR-10.04 | Alerts and movement filters | A | Retain regression |
| FR-10.05 | Backlog fairness | A | Two expiry services process 51 reservations and 51 quotes with injected audit failure and recovery |
| FR-10.06 | Opening counts | O | reconcile owner stock |

## FR-11 Cart validation

Modules pricing, cart, promotions, checkout. Screens /cart, /checkout. Data CartItem, RetailPrice, VariantSalesUnit, InventoryLevel. Access Basket owner. Evidence C stale preview, stock race and coupon denial.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-11.01 | Checkout stock and price revalidation | A | Retain regression |
| FR-11.02 | Conversion and coupon calculation | A | Retain regression |
| FR-11.03 | Multi-line stale preview | V | combine unit stock and price changes |
| FR-11.04 | Tax assumptions | O | obtain inclusive and rounding decisions |

## FR-12 Delivery

Modules customers, checkout. Screens address book and checkout. Data DeliveryZone, DeliveryPinCode, CustomerAddress. Access PIN public, address private. Evidence C unconfigured PIN, D covered checkout.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-12.01 | PIN and address validation | A | Retain regression |
| FR-12.02 | Inactive delivery draft | A | Retain regression |
| FR-12.03 | Delivery overlap detection | A | Retain regression |
| FR-12.04 | Serviceability | O | approve areas fees windows cutoffs and exclusions |

## FR-13 Checkout

Modules checkout, tax. Screens /checkout, /orders/[id]/confirmation, /account/orders/[id]. Data Order, OrderAddress, OrderItem, OrderItemTaxLine, OrderChargeTaxLine. Access Authenticated owner. Evidence C authenticated server recalculation and replay, B ownership and payment states, D confirmation.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-13.01 | Owner-only submission and replay | A | Retain regression |
| FR-13.02 | Immutable address product price and tax facts | A | Retain regression |
| FR-13.03 | Segment snapshot | A | Retain regression |
| FR-13.04 | Settlement activation | O | obtain approved tax hold and invoice policies |

## FR-14 Payment

Modules payments, payment-review. Screens /account/orders/[id], /admin/payments/review. Data PaymentAttempt, WebhookEvent, PaymentTransaction. Access Owner, signed webhook, payments.read. Evidence U signature, C signed raw capture replay and late capture, D scenarios.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-14.01 | Signed webhook deduplication | A | Retain regression |
| FR-14.02 | Conflicting references and late events | A | Retain regression |
| FR-14.03 | Review-only queue | A | Retain regression |
| FR-14.04 | Browser callback | A | Retain regression |
| FR-14.05 | Read-only capture comparison with an injected adapter | A | Retain regression |
| FR-14.06 | Authenticated provider lookup | X | connect authorized sandbox and verify transport and evidence |
| FR-14.07 | Merchant order creation | X | validate against approved sandbox credentials |
| FR-14.08 | Live settlement | X | merchant and owner approval required |

## FR-15 Order lifecycle

Modules checkout, payments, operations. Screens /admin/orders, /account/orders and detail. Data Order, OrderStatusHistory. Access Owner, orders.read or manage. Evidence C expiry, cancellation and duplicate release, B stages.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-15.01 | Order history and confirmation | A | Retain regression |
| FR-15.02 | Unpaid cancellation and expiry | A | Retain regression |
| FR-15.03 | Controlled paid transitions | A | Retain regression |
| FR-15.04 | Paid cancellation | O | approve refund and accounting policy |
| FR-15.05 | Fulfillment exception handling | P | define guarded handling and audit without payment override |

## FR-16 Fulfillment

Modules operations. Screens /admin/orders, customer detail. Data Shipment, ShipmentItem, ShipmentStatusHistory. Access orders.manage plus delivery.manage. Evidence C guarded full dispatch, B courier and tracking.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-16.01 | Whole shipment and delivery history | A | Retain regression |
| FR-16.02 | Quantity reconciliation | A | Retain regression |
| FR-16.03 | Delivery evidence | O | approve custody requirements |
| FR-16.04 | Partial shipment | O | require approval and line reconciliation before adding |

## FR-17 Invoices

Modules operations, demo entry. Screens Demo order detail and staff orders. Data InvoiceSequence, Invoice, InvoiceItem, InvoiceCharge, invoice tax lines. Access orders staff issue, owner download in demo. Evidence C duplicate issuance and totals, D download and ownership.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-17.01 | Invoice sequence and duplicate protection | A | Retain regression |
| FR-17.02 | Separate delivery tax snapshots | A | Retain regression |
| FR-17.03 | Synthetic invoice access | A | Retain regression |
| FR-17.04 | Legal identity and numbering | O | accountant signoff required |
| FR-17.05 | Compliant invoice generation | P | wire approved rendering and delivery with immutable snapshots |

## FR-18 Returns and refunds

Modules returns, refunds. Screens customer order, /admin/returns, /admin/refunds. Data ReturnRequest, ReturnRequestItem, Refund, PaymentTransaction. Access Owner, order and payment rights split. Evidence C quantity, balance, uncertain lookup and replay, B inspection, D settlement.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-18.01 | Return quantity and capture limits | A | Retain regression |
| FR-18.02 | Inspection and status history | A | Retain regression |
| FR-18.03 | Cumulative refund allocation | A | Retain regression |
| FR-18.04 | Uncertain result held and reconciled | A | Retain regression |
| FR-18.05 | Failed result never auto-resubmitted | A | Retain regression |
| FR-18.06 | Multi-line claim handling | P | reconcile aggregate allocation and rounding |
| FR-18.07 | Disposition and credit notes | O | obtain policy on restocking zero claims delivery and warranty |
| FR-18.08 | Merchant refunds | X | implement authenticated initiation and lookup after authorization |

## FR-19 Catalogue administration

Modules catalogue, price-admin. Screens /admin/products. Data Product, Category, ProductVariant, VariantSalesUnit. Access Catalogue and pricing staff. Evidence C publish, B staff create and stock.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-19.01 | Product publication and archival | A | Retain regression |
| FR-19.02 | SKU addition and gallery replacement | A | Retain regression |
| FR-19.03 | Category creation | A | Retain regression |
| FR-19.04 | Category lifecycle | A | Retain regression |
| FR-19.05 | Product stale edit protection | A | Retain regression |
| FR-19.06 | Brand administration | A | Active brand assignment uses product revision checks; inactive brands rejected |
| FR-19.07 | Editing assigned specifications | P | version SKU attributes with audit |
| FR-19.08 | HSN assignment | O | require approved classification and tax mapping |

## FR-20 Staff operations

Modules directory, operations, inventory, wholesale, quotes, returns. Screens /admin and subroutes including /admin/customers. Data UserRole, RolePermission, User, Order, WholesaleAccount. Access Per-domain permissions. Evidence C permission projection and audit, B directory and queues.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-20.01 | Directory permissions and order queue | A | Retain regression |
| FR-20.02 | Wholesale administration | A | Retain regression |
| FR-20.03 | Inactive configuration versions and independent review | A | Retain regression |
| FR-20.04 | Scoped sales and activity reports | A | Retain regression |
| FR-20.05 | Worker diagnostics | A | Retain regression |
| FR-20.06 | Staff visibility | A | Retain regression |
| FR-20.07 | Access changes | O | define allowed actors separation of duties and last admin rule |
| FR-20.08 | Policy and support drafts | A | Retain regression |
| FR-20.09 | Publication | O | owner supplies legal terms and support contacts |
| FR-20.10 | Staff dashboard | U | improve density and keyboard interaction |

## FR-21 Audit

Modules common.ts in src, reports, domain services. Screens /admin/audit. Data AuditLog, inventory, payment and status ledgers. Access audit.read, reports.read. Evidence C directory, adjustment, refund and export audit, B event filter.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-21.01 | Inventory and financial audit events | A | Retain regression |
| FR-21.02 | Restricted history and export | A | Retain regression |
| FR-21.03 | Sensitive action inventory | V | compare each write and evidence read against the audit log |
| FR-21.04 | Tamper-resistant retention | X | arrange protected off-host log storage |

## FR-22 Notifications

Modules notifications, operations. Screens /account/orders, /admin/notifications. Data Notification, NotificationOutbox. Access Self or permitted staff event. Evidence C lease contention and retries, B staff inbox.

| ID | Behavior | Status | Missing work or next check |
|---|---|---|---|
| FR-22.01 | In-app customer messages | A | Retain regression |
| FR-22.02 | Scoped staff inbox | A | Retain regression |
| FR-22.03 | Retry ceiling and leased interruption | A | Retain regression |
| FR-22.04 | Distributed retry behavior | A | Retain regression |
| FR-22.05 | Adapter receipt matching and permanent rejection | A | Retain regression |
| FR-22.06 | Versioned delivery evidence | P | record provider acceptance separately from delivery |
| FR-22.07 | Preferences | O | approve consent categories and mandatory notices |
| FR-22.08 | Outbound adapter | X | choose sender credentials and prove idempotency |
