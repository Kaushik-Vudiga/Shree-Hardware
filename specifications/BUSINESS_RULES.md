# 1. Executive summary and fixed product decisions

Build a premium, reliable online hardware and home-improvement store for one business. The store serves retail customers and approved wholesale customers. Customers discover products, select SKU and selling units, add items to a cart, verify local delivery availability, pay through Razorpay and track fulfilment. Wholesale customers additionally receive approved quantity-tier prices and may request formal quotations.

The launch scope is deliberately focused: one seller, one online channel, one online inventory location and local delivery. The data model and module boundaries should allow future physical locations, shared inventory and POS without making those future features part of the MVP.

| **Decision area** | **Confirmed direction**                                                                                                                                                                                                        |
|-------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Business model    | A single-business, single-seller hardware and home-improvement commerce platform. The business owns the catalogue, inventory, pricing, customer relationship, payments and fulfilment. This is not a multi-vendor marketplace. |
| Initial channel   | Online-only at launch. The architecture must not assume a physical shop or POS exists.                                                                                                                                         |
| Product scope     | Tools, building and construction supplies, electrical and plumbing supplies, paints, gardening products, safety equipment and related home-improvement products.                                                               |
| Customer segments | Retail customers and approved wholesale customers. Wholesale customers apply and are approved by an administrator.                                                                                                             |
| Wholesale model   | Quantity-based price tiers at SKU/selling-unit level, plus a request-for-quotation (RFQ) workflow. Quote acceptance must be single-use and time-limited.                                                                       |
| Inventory         | Separate online inventory at launch, represented by an inventory location. Design for future multiple locations, shared stock, physical shop and POS without changing core order/inventory concepts.                           |
| Delivery          | Local delivery only in the initial release. Serviceable PIN codes/areas, fees, cut-offs and delivery windows are configurable data, not hard-coded throughout the UI.                                                          |
| Architecture      | Modular Monolith. One backend deployable with strict business-module boundaries; avoid premature microservices.                                                                                                                |
| Frontend          | Next.js, React, TypeScript and Tailwind CSS. App Router is the intended routing model.                                                                                                                                         |
| Backend           | NestJS. Do not replace it with standalone Express. NestJS may use its underlying HTTP adapter, but the application framework and module system remain NestJS.                                                                  |
| Database          | PostgreSQL with Prisma ORM. The reviewed database draft is supplied in the companion package.                                                                                                                                  |
| Authentication    | Server-managed sessions with secure, HttpOnly cookies. Enforce server-side authorization on every protected operation; never trust client-side role flags.                                                                     |
| Payments          | Razorpay integration with server-created payment orders, verified signatures/webhooks, idempotency and reconciliation.                                                                                                         |
| Media             | Cloudinary for product and other approved media. Keep private wholesale verification documents in private storage/access-controlled delivery paths.                                                                            |
| Design direction  | Premium Dark Industrial: neutral charcoal, warm white and muted gold \#C8A96B. Avoid generic templates.                                                                                                                        |
| Motion            | CSS-first purposeful motion; Motion for React only where justified. No GSAP or 3D in MVP.                                                                                                                                      |
| Quality bar       | Maintainable, secure, accessible, responsive, performant, tested, observable and deployable. Build real business workflows, not a static demo.                                                                                 |

## 1.1 Goals

- Deliver a production-minded commerce experience rather than a static catalogue demo.

- Support real retail and wholesale pricing rules with clear customer entitlement boundaries.

- Represent product variants, SKU-level inventory and selling-unit conversions correctly.

- Make stock reservation, payment handling, order state and invoice totals reliable under retries and concurrent requests.

- Provide administrators with the operational tools needed to run catalogue, inventory, wholesale and orders.

- Keep the codebase understandable and maintainable for a small engineering team.

## 1.2 Non-goals for the first release

- Multi-vendor marketplace, seller onboarding or marketplace commissions.

- Physical store POS, branch stock sharing or multi-warehouse allocation (future-compatible data model only).

- Nationwide logistics integrations; launch delivery is local and operationally configurable.

- Full ERP, accounting ledger, supplier procurement automation or complex credit management.

- AI functionality; do not implement or plan AI until separately requested.



# 2. Product requirements document (PRD)

## 2.1 Target users and value

Retail customers need an easy way to identify the right tool/material, understand the selling unit and delivery availability, and complete a trustworthy purchase. Wholesale customers need an approval process, transparent quantity pricing and a quotation workflow. Administrators need clear control over product data, pricing, stock, customers and fulfilment without bypassing auditability.

## 2.2 Functional requirements

| **ID** | **Capability**       | **Requirement**                                                                                                                                    |
|--------|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|
| FR-01  | Catalogue browsing   | List products by category, collection and search; support pagination, sorting, filters, availability and responsive layouts.                       |
| FR-02  | Product detail       | Show images, specifications, SKU/variant choices, unit options, stock availability, retail price, wholesale eligibility cues and related products. |
| FR-03  | SKU and units        | Support products with one default SKU or multiple variants; selling units convert to a SKU base inventory unit using validated conversion factors. |
| FR-04  | Customer identity    | Registration, login, logout, password reset, session rotation, profile and address book.                                                           |
| FR-05  | Guest cart           | Allow browsing and guest cart; merge cart safely into authenticated customer cart after login.                                                     |
| FR-06  | Retail pricing       | Effective-dated retail prices, promotions and coupons with explicit eligibility and atomic usage limits.                                           |
| FR-07  | Wholesale onboarding | Application, document upload, admin review, approval/rejection and account status tracking.                                                        |
| FR-08  | Wholesale pricing    | Quantity tiers per SKU selling unit with non-ambiguous quantity bands and effective dates.                                                         |
| FR-09  | RFQ                  | Customer requests quote; admin creates/revises quote; quote has expiry; valid quote converts to order at most once.                                |
| FR-10  | Inventory            | Per-location on-hand/reserved quantities, immutable inventory transactions, adjustments with reason and audit trail.                               |
| FR-11  | Cart validation      | Revalidate product status, price, unit conversion, promotions, tax assumptions and available stock at checkout.                                    |
| FR-12  | Local delivery       | Validate serviceable PIN code/area, configurable delivery fee, available windows/cut-offs and fulfilment eligibility.                              |
| FR-13  | Checkout             | Authenticated checkout in initial release; save immutable order address and product/price/unit/tax snapshots.                                      |
| FR-14  | Payment              | Create Razorpay payment order on server; verify return/signature and webhook; process each event idempotently.                                     |
| FR-15  | Order lifecycle      | Support pending payment, confirmed, processing, packed, out for delivery, delivered, cancelled and exception states with controlled transitions.   |
| FR-16  | Fulfilment           | Pick/pack, shipment/delivery assignment, status history and quantity reconciliation against order lines.                                           |
| FR-17  | Invoices             | Generate numbered invoices with merchandise lines and separate delivery/handling charge tax detail; reconcile totals.                              |
| FR-18  | Returns/refunds      | Request/approve/reject returns against eligible purchased quantities; refunds cannot exceed captured net amount.                                   |
| FR-19  | Admin catalogue      | Create/edit/archive products, categories, attributes, variants, media, units, specifications and publication status.                               |
| FR-20  | Admin operations     | Manage orders, inventory, quotations, wholesale applications, customer service and controlled adjustments.                                         |
| FR-21  | Auditability         | Record sensitive admin actions, state transitions, stock movements and financial events without logging secrets.                                   |
| FR-22  | Notifications        | Transactional email/in-app-ready event model for account, order, payment, quote and delivery events; provider is configurable.                     |

## 2.3 Core customer journeys

### Retail purchase

1\. Visitor searches/browses by category, filters products and opens a detail page.

2\. Visitor selects SKU/variant and selling unit, adds quantity to guest cart and may continue browsing.

3\. At login/registration, guest cart merges into the account cart using server-side validation.

4\. Customer selects an owned delivery address; backend verifies local delivery serviceability and calculates delivery charge.

5\. Backend revalidates catalogue status, stock, price, promotion and tax; checkout preview shows a line-by-line total.

6\. Customer starts Razorpay checkout; server verifies the payment result/webhook and moves order/payment/inventory through an idempotent state transition.

7\. Customer sees order status and local delivery updates; invoice and support/return actions are available when eligible.

### Wholesale onboarding and purchase

1\. Customer submits a wholesale application and required business documents.

2\. Administrator reviews the application, records decision and reason, and approves or rejects it.

3\. Approved account sees wholesale prices and quantity tiers only after backend entitlement checks.

4\. Customer may add products directly to cart or request a quotation for specific quantities.

5\. Administrator prepares a time-limited quote with prices, taxes, delivery and conditions.

6\. Customer accepts the valid quote once; conversion to order is atomic and cannot be repeated.

## 2.4 Business rules

- Product is the catalogue entity; ProductVariant is the purchasable SKU. Even a product without options must have one default SKU.

- Stock is tracked in the SKU base unit. Selling units convert into base units using validated conversion factors.

- Retail and wholesale prices are separate effective-dated records. Wholesale tiers are evaluated per SKU line, not against the whole cart.

- A customer must be approved before receiving wholesale price data or accepting wholesale-only terms.

- All authoritative price, discount, tax, delivery and grand-total calculations happen on the server using decimal arithmetic.

- Checkout is authenticated in the initial release. Guest browsing/cart is supported; guest cart is merged after login.

- Order lines preserve snapshots of product/SKU description, unit, conversion, quantity, prices, discounts and tax. Order address is also a snapshot.

- Available stock is on-hand minus reserved. Do not keep a separately editable available quantity.

- Payment events may arrive more than once or out of order. Webhook handling must be authenticated, deduplicated and idempotent.

- No external API call is made while a database transaction remains open.

- Zero-total orders follow an explicit no-payment confirmation path.

- Return quantities cannot exceed purchased and not-yet-returned quantities. Refund totals cannot exceed captured amount less prior successful refunds.

- Invoice totals must reconcile merchandise lines and separate delivery/handling charge lines and tax detail.

## 2.5 Non-functional requirements

| **Quality area** | **Acceptance target / engineering direction**                                                                                                                                        |
|------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Security         | OWASP-aligned controls; secure cookies; CSRF strategy; rate limits; input validation; output encoding; secrets outside source control; least privilege; signed webhook verification. |
| Data integrity   | Use database constraints plus transactional application invariants. Inventory, coupon use, payment processing, quotation conversion and refund accounting must be concurrency-safe.  |
| Performance      | Use pagination and indexed queries; avoid N+1 queries; optimize images; cache only safe, invalidatable public reads. Set measurable budgets during Phase 0.                          |
| Accessibility    | Target WCAG 2.2 AA as the design/test baseline; keyboard navigation, visible focus, semantic structure, labels, contrast and reduced-motion support.                                 |
| Responsive UI    | Mobile-first layouts; test narrow mobile, tablet, laptop and wide desktop. Admin tables must have usable compact/mobile alternatives.                                                |
| Reliability      | Health/readiness endpoints, structured logs, error reporting, backups, restore drills, retry policies and idempotent integration handlers.                                           |
| Maintainability  | Strict module ownership, typed contracts, shared validation, documented decisions, lint/typecheck/test gates and no cross-module database shortcuts.                                 |
| Scalability      | Start with one deployable NestJS API and PostgreSQL. Keep module boundaries and async integration seams so later scaling does not require business logic rewrites.                   |
| Privacy          | Collect only required personal/business information, protect uploaded documents, establish retention/access rules and redact logs.                                                   |
| Observability    | Structured request logs, correlation IDs, payment/webhook outcomes, order lifecycle metrics, inventory exceptions and deployment health.                                             |



# 3. Roles, workflows and business rules

| **Role**                             | **Capabilities**                                                                                                                                                          |
|--------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Visitor                              | Browse public catalogue, search/filter/sort, view product details and policies, maintain a guest cart.                                                                    |
| Retail customer                      | Manage profile/addresses, merge guest cart after login, checkout, pay, view orders, track local delivery, request eligible returns.                                       |
| Wholesale applicant                  | Submit business details and required documents; view application status.                                                                                                  |
| Approved wholesale customer          | Access approved wholesale pricing, quantity tiers, request quotes, accept valid quotes and place wholesale orders.                                                        |
| Administrator                        | Manage catalogue, SKUs, pricing, inventory, wholesale approvals, quotations, orders, promotions, local delivery configuration, returns, content and operational settings. |
| Operations staff (permission-scoped) | Perform only explicitly granted fulfilment, inventory, customer support or finance actions; no implicit super-admin access.                                               |

## 3.1 Permission model

Use role-based permission assignments with resource ownership checks. Roles are groupings; permissions are the actual capabilities. For example, inventory staff may adjust stock but must not approve wholesale accounts or issue refunds unless explicitly granted. Every protected action must be authorized in the NestJS backend. Hiding a button in the frontend is only a usability measure, never a security control.

## 3.2 Order state machine

CART

-\> CHECKOUT_PENDING

-\> PAYMENT_PENDING (or NO_PAYMENT_REQUIRED)

-\> CONFIRMED

-\> PROCESSING

-\> PACKED

-\> OUT_FOR_DELIVERY

-\> DELIVERED

Exception / controlled paths:

PAYMENT_FAILED -\> retry or cancel

PAYMENT_PENDING -\> expired / cancelled

CONFIRMED / PROCESSING -\> cancellation request (policy + stock checks)

DELIVERY_EXCEPTION -\> reschedule / support resolution

DELIVERED -\> eligible return request -\> inspected -\> refund pending -\> refunded

Rules:

\- Every transition has an allowed-from state, allowed-to state, actor permission and audit event.

\- Webhook events cannot move an order backwards or apply the same financial effect twice.

\- A late successful payment after stock reservation expiry must enter a safe recovery path.

## 3.3 Pricing and total calculation

The backend should return a structured price breakdown, not a single unexplained amount. At minimum: merchandise subtotal, merchandise discount, taxable merchandise base, merchandise tax, delivery/handling base, tax on delivery/handling, coupon/promotion adjustments and grand total. The exact tax treatment and order of discounts require accountant-approved rules. Every order and invoice keeps the calculation snapshot.

## 3.4 Unit and inventory example

If a SKU is stocked in pieces but sold as a box of 10, inventory remains stored in pieces. Selling 2 boxes consumes 20 base units. The catalogue service validates that the unit dimensions are compatible and that the conversion factor is positive. The order snapshot records the selected selling unit and conversion so historical orders remain understandable if the catalogue is later changed.



# 15. Open business decisions, risks and go-live checklist

## 15.1 Decisions still required

| **Decision**            | **Information required**                                                                                                                                |
|-------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------|
| Business legal identity | Legal business name, address, GSTIN and seller registration state.                                                                                      |
| GST/accounting          | HSN classification and applicable GST components/rates by product, invoice content, credit-note and financial-year numbering. Obtain accountant review. |
| Local serviceability    | Initial PIN codes/areas, delivery fee matrix, minimum order rules, cut-off times, delivery days and delivery windows.                                   |
| Returns and warranty    | Return window, excluded categories, damaged/used-product rules, warranty responsibility and refund timelines.                                           |
| Wholesale verification  | Accepted business proofs, approval criteria, minimum order quantity/value and document retention policy.                                                |
| Product data            | Initial product list, categories, SKU codes, units, dimensions, weights, images, specifications and stock opening balances.                             |
| Payment methods         | Razorpay methods enabled for the merchant account, refund operations and reconciliation owner.                                                          |
| Messaging               | Transactional email provider, sender domain and whether SMS/WhatsApp are required at launch.                                                            |
| Hosting and operations  | Node-capable API hosting, PostgreSQL hosting/region, object storage setup, monitoring/error-reporting vendor and backup retention.                      |
| Order policies          | Reservation duration (draft default: 15 minutes, configurable), cancellation windows, substitutions and partial fulfilment policy.                      |

These are intentionally listed as open decisions rather than guessed. Build configurable fields and admin settings where safe. Tax/legal decisions, actual product data and real provider credentials must be supplied by the business before launch.

## 15.2 Risk register

| **Risk**                                | **Severity** | **Mitigation**                                                                                                                                         |
|-----------------------------------------|--------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| Tax misconfiguration                    | High         | Keep tax setup non-live until business registration, HSN and rates are verified by an accountant; add effective-dated configuration and invoice tests. |
| Inventory race conditions               | High         | Atomic conditional updates/row locks, reservations, immutable movement ledger, concurrency tests and reconciliation job.                               |
| Payment webhook duplication or lateness | High         | Signature verification, webhook inbox, idempotency, replay-safe handler, reconciliation and late-success exception flow.                               |
| Schema complexity / unverified draft    | High         | Validate in clean environment before feature implementation; do not claim Prisma/database checks passed until executed.                                |
| Wholesale price leakage                 | High         | Server-side entitlement checks; never deliver hidden wholesale price data to retail responses.                                                         |
| Private document exposure               | High         | Private storage, short-lived authorized access, file checks and restrictive permissions.                                                               |
| Overbuilding before launch              | Medium       | Keep MVP bounded; suppliers/procurement and multi-location operations remain architectural seams, not launch blockers.                                 |
| Inconsistent totals                     | High         | One authoritative money/tax calculation service; decimal arithmetic; immutable order/invoice snapshots and reconciliation tests.                       |

## 15.3 Definition of done

- The feature meets its functional requirements and approved design behaviour.

- Authorization is enforced on the server and ownership boundaries are tested.

- Validation, errors, loading/empty states and responsive behaviour are implemented.

- Unit/integration/E2E tests cover normal, edge, invalid and concurrent cases where relevant.

- Logs are structured and contain no secrets or unnecessary personal information.

- Documentation and API contracts are updated.

- CI lint, typecheck, tests and build pass.

- No unresolved high-severity security or data-integrity defect remains.

- The phase acceptance gate is reviewed and explicitly accepted.
