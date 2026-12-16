# Shree Hardware — Master specification V2.0 (source transcription)

> Full original text retained. For the revised Codex execution policy and DB01 additions, follow AGENTS.md and DATABASE_SPECIFICATION.md. Chapter 14 is the historical Antigravity sequence, not a restriction on the authorized Codex build.

Product requirements • Architecture • Database • UI/UX • Security • Testing • Antigravity prompts

Version 2.0 \| 02 December 2026 \| Implementation baseline

## Read this first

This document supersedes the earlier orange/yellow handoff and admin UI v1. It consolidates the original engineering handoff with the final charcoal/gold design decisions. The reviewed database ZIP remains the executable schema source. No application has been built; runtime validation and business sign-off remain pending.

Use this document and the unchanged reviewed database ZIP in Antigravity. Visual references are optional for planning, but useful for visual fidelity. Start with Prompt 0 only; approve each gate before continuing.

## Contents

1–3 Product, requirements and workflows  
4 UI system and responsive design  
5–9 Stack, architecture, repository, database and API  
10–12 Security, testing and operations  
13–15 Roadmap, copy-ready Prompts 0–10, decisions and release gates  
Appendices: database status and companion files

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

# 4. UI/UX and visual design specification

## 4.1 Brand and tokens

Premium Dark Industrial, dark-first across storefront and admin. The written palette overrides all images. Use realistic product photography, restrained gold accents, crisp neutral surfaces and clear hierarchy. No orange/yellow branding, blue-black backgrounds, glow, decorative gradients or generic starter templates.

| **Token**                     | **Value**           | **Use**                       |
|-------------------------------|---------------------|-------------------------------|
| background                    | \#121212            | Page                          |
| surface                       | \#1E1E1E            | Cards/sidebar                 |
| surface-elevated              | \#292929            | Hover/elevated                |
| foreground                    | \#F8F7F4            | Primary text                  |
| muted                         | \#A1A1AA            | Secondary text                |
| primary                       | \#C8A96B            | Actions/selection             |
| primary-foreground            | \#121212            | Gold button text              |
| border                        | \#383838            | Decorative dividers           |
| success                       | \#16866A            | Success indicator             |
| error                         | \#F87171            | Error indicator               |
| primary-hover / pressed       | \#D5B980 / \#B4965B | Proposed variants             |
| warning / info                | \#D6A65C / \#93B4D8 | Proposed semantic tokens      |
| success-text / danger-surface | \#6EE7B7 / \#3A2020 | Proposed accessible variants  |
| control-border / focus        | \#737373 / \#C8A96B | Proposed control/focus tokens |

Inter preferred, system sans fallback; tabular numerals for prices and metrics. Desktop/mobile display 48–56/28–32 px; H1 32/24; H2 24/20; H3 20/18; H4 18/16; body 14–16; captions 12–13. Weights 400 body, 500 labels, 600 headings, 700 display. Spacing scale 4,8,12,16,20,24,32,40,48,64,80 px. Controls 44 px (mobile inputs 48); radius 8 controls, 12 cards, 16 dialogs. Lucide outline icons 16–24 px; accessible names. Square thumbnails; preserve whole product in detail gallery; real licensed product assets, not generated product claims.

## 4.2 Responsive shells and navigation

| **Width** | **Layout**                                          |
|-----------|-----------------------------------------------------|
| 320–639   | Mobile stacked, 16 px padding                       |
| 640–767   | Expanded mobile                                     |
| 768–1023  | Tablet, 24 px padding, admin icon rail              |
| 1024–1279 | Landscape tablet/compact laptop, adapt to container |
| 1280–1535 | Desktop, 32 px padding, expanded sidebar            |
| 1536+     | Expanded desktop, bounded readable content          |

Storefront shell: logo, categories, search, delivery location, wishlist, cart, account; footer with policies. Mobile bottom navigation Home / Categories / Search / Cart / Account. Account hub links profile, orders, addresses, wishlist, wholesale and quotations as eligible. Wholesale shell uses entitlement-aware navigation. Focused workflow shell for authentication, checkout, application and RFQ; hide bottom nav when it conflicts with sticky purchase bar or workflow. Admin shell: 240–256 px sidebar, 72 px collapsed rail, 72 px utility header, workspace and contextual detail panel. Mobile nav Dashboard / Products / Orders / Inventory / More; More exposes authorized modules. Admin global search must respect permissions. Bottom nav ~64 px plus safe area.

Product grids 1–2 mobile, 2–3 tablet, 3–5 desktop; categories 2–3/4/6; filters bottom sheet/drawer/sidebar. Admin tables become cards or controlled scrolling on mobile; compact table on tablet; full table desktop. KPI grids 1–2/2–3/4. Charts stacked then adaptive. Detail editor full-screen on mobile, overlay tablet, side panel desktop. Forms stack on mobile; summaries collapse when narrow. No page-level horizontal overflow; preserve keyboard access, orientation, zoom, safe areas and long values.

## 4.3 Route and screen contracts (proposed paths)

| **Route group**                         | **Required content and actions**                                                                                       |
|-----------------------------------------|------------------------------------------------------------------------------------------------------------------------|
| /                                       | Search-first header, category cards, product sections, wholesale entry, service cues                                   |
| /categories/\[slug\], /search           | Breadcrumbs, query, actual result count, brand/attribute/price/stock filters, sort, pagination, grid/list synchronized |
| /products/\[slug\]                      | Gallery, SKU, selling unit, specifications, quantity, availability, delivery check, eligible tier table, cart/wishlist |
| /cart                                   | Line quantities and units, remove/clear confirmation, stock/price warnings, authoritative totals, checkout             |
| /checkout                               | Address, serviceability, fee, payment method, review, verified payment and recovery                                    |
| /orders/\[id\]/confirmation             | Confirmed order/payment state, summary, tracking; no false success                                                     |
| /login, /register                       | One active form, explicit consent, secure verification/reset; no unapproved social login                               |
| /account, /account/profile              | Account hub, profile and security settings                                                                             |
| /account/addresses                      | Owned addresses, add/edit/delete, serviceability from backend                                                          |
| /account/wishlist                       | Saved products, empty state, remove and cart actions                                                                   |
| /account/orders, /account/orders/\[id\] | Order history, status timeline, immutable snapshots, issued invoice, eligible returns                                  |
| /wholesale                              | Approved dashboard, account status, pricing and quotation links                                                        |
| /wholesale/apply                        | Business details, secure document upload, submission and status                                                        |
| /wholesale/quotations/new               | Products/units, project/delivery details, review, submit                                                               |
| /wholesale/quotations/\[id\]            | Quote history/detail, validity, accept/reject, conversion result                                                       |
| /admin                                  | Real KPIs, sales chart, order distribution, alerts, operational queues                                                 |
| /admin/products                         | Search/filter, SKU/unit/media editor, publish/archive, category/brand management                                       |
| /admin/inventory                        | Stock and reservations, movement history, adjustment reason, conflict recovery                                         |
| /admin/orders                           | Order detail, separate payment/fulfilment status, pick/pack/delivery, eligible returns/refunds                         |
| /admin/customers                        | Customer list/detail, secure reset, status and order history                                                           |
| /admin/wholesale/accounts               | Account status and eligible pricing rules; no credit/membership tiers                                                  |
| /admin/wholesale/applications           | Review restricted documents, decision and reason, audit                                                                |
| /admin/quotations                       | RFQ queue, quote builder, revisions, validity, send and conversion status                                              |
| /admin/reports                          | Date filters, documented metrics, accessible charts, authorized export                                                 |
| /admin/notifications                    | Read/unread, operational alerts, relevant record links                                                                 |
| /admin/promotions                       | Only approved basic coupon/promotion functionality; advanced campaigns excluded pending approval                       |
| /policies, /support                     | Delivery, returns, warranty, privacy, terms and contact content                                                        |

Route count is not the image count. The tracked 25 desktop references include overlapping views; the route groups above also cover required non-mockup support pages. Confirm route inventory in Prompt 0. Settings for delivery and business configuration are necessary operational capabilities; advanced settings UI is not automatically approved.

## 4.4 Reusable components and state ownership

Primitives: Button, IconButton, Input, Textarea, Select, Checkbox, RadioGroup, Switch, Badge, Card, Tooltip, Tabs, Accordion, Progress, Spinner, Skeleton, Alert, Toast, Dialog, ConfirmationDialog, Drawer, BottomSheet, DropdownMenu, Pagination, Breadcrumbs. Composite: PageHeader, SearchBar, FilterBar/Panel, DataTable, ResponsiveDataList, DetailDrawer, FormField/Section, FileUploader, EmptyState, ErrorState, StatusTimeline, StepIndicator, DateRangeFilter, MetricCard, ChartCard, BulkActionBar, UnsavedChangesDialog.

Commerce: ProductCard/Grid/Gallery, CategoryCard, PriceDisplay, StockBadge, QuantitySelector, WholesalePricingTable, AddToCartButton, WishlistButton, CartItem/Summary, DeliveryEligibility, AddressCard/Form, PaymentMethodSelector, CheckoutSummary, OrderCard/Timeline/Summary, InvoiceDownloadAction. Wholesale: ApplicationForm, BusinessDocumentUploader, AccountStatus, QuotationProductRow, RequestForm, QuotationDetails, acceptance/rejection dialogs. Admin: ProductEditor, InventoryTable, StockAdjustmentForm, StockMovementTimeline, InventoryConflictAlert, OrderDetailPanel, CustomerDetailPanel, WholesaleApplicationReview, QuotationEditor, NotificationFeed, ReportFilterPanel.

Keep local UI state local, form state in forms, filters in URL where useful, server data in a cache with invalidation. Backend owns cart, stock, entitlement, prices, payment, permissions. Feature modules own domain components; shared UI only for reusable primitives. Use CSS custom properties and strict TypeScript. Radix/shadcn, TanStack Query/Table, React Hook Form, Zod, Recharts, Storybook and axe are candidates, not mandatory installs. Evaluate necessity and versions in Prompt 0.

## 4.5 Interaction and motion contract

Default, hover, pressed, focus, selected, loading, disabled, read-only, empty, success, warning, error, pending, conflict, unauthorized and offline states as applicable. Skeletons match content dimensions, \#1E1E1E/#292929, subtle 1500 ms pulse or static reduced-motion. Preserve existing content on background refresh. Use localized loading labels; progress percentages only if measurable. Empty cart/wishlist/orders invite shopping; empty search invites clearing filters; empty admin lists invite appropriate creation or filter reset. Network failure is not empty data. Inline field errors preserve safe inputs; critical errors persist beyond toast. Never show internal exceptions.

| **Motion token** | **Duration** | **Use**                                      |
|------------------|--------------|----------------------------------------------|
| instant          | 80 ms        | Press feedback, scale 0.98                   |
| fast             | 150 ms       | Hover/icon/tab indicator                     |
| normal           | 200 ms       | Gallery crossfade, accordion, filter changes |
| medium           | 250 ms       | Modal fade/scale                             |
| slow             | 300 ms       | Drawer/bottom sheet slide                    |
| reveal           | 400 ms       | Selective storefront reveal, 12–16 px max    |

Easing standard cubic-bezier(0.2,0,0,1); enter (0,0,0.2,1); exit (0.4,0,1,1); linear for continuous progress. Product image hover max 1.03. Toast success 3s, info 4s, warning 5s, error 6s or persistent; desktop/tablet bottom-right, mobile above sticky controls. Modal focus trap and restore, safe initial focus for destructive actions, accessible dismissal; protect unsaved changes. Nonmodal drawers do not trap focus. Reduced motion disables scaling, shimmer, decorative reveals and chart animation; content always available. CSS first, selective Motion for React; no GSAP, Three.js, Lenis, Lottie or WebGL in MVP. No artificial delays, confetti, flying cart products, scroll hijacking or animation-dependent functionality.

## 4.6 Business-safe feedback and correction register

Server confirms cart updates before persistent badge changes (proposed badge = distinct lines). Rapid quantity changes must not allow stale responses to overwrite new state. Price changes require review. Checkout validates address, delivery, stock, price and tax before payment; pending verification is not failure or success. Verify existing payment before retry; never claim no money deducted without evidence. Zero-total path separate. Order history address immutable; invoice download only when issued. Wholesale approval only after authorized transaction; quote review before submission, accept once after expiry/eligibility checks. Inventory conflict: refresh and reconcile; if stock changed 450 to 620 and +200 remains valid, commit 820 transactionally, not stale 650. Discard changes never means saved.

Illustrative tiers 1–49 bags ₹395, 50–99 ₹390, 100+ ₹382; 50 bags = ₹19,500, 51 = ₹19,890, 100 = ₹38,200. Example cart: 100 bags ₹38,200 + 10 MT ₹620,000 + 50 m ₹7,400 = ₹665,600; + ₹680 delivery = ₹666,280 before any additional applicable tax/discount. Not production prices. Never sum incompatible quantities (200 bags + 5 MT + 50 m is three lines, not 255 units). Use actual backend results and documented analytics formulas. Low-stock decrease may be good; semantic color depends on meaning. No hardcoded service area, delivery radius, ETA, approval SLA, upload limit, sample metrics or customer details. No pickup, POS, stock transfers, AI, voice search, barcode scanning, credit or membership tiers. Reviews, Buy Now, advanced campaigns and external login/messaging require approval. Secure reset rather than admin password exposure. Map statuses to schema, not image labels.

## 4.7 Accessibility, performance and acceptance

WCAG 2.2 AA target: normal text 4.5:1, large text and applicable controls 3:1; verify actual combinations. Visible focus, keyboard operation, explicit labels, screen-reader announcements, no color-only or hover-only actions, accessible chart summaries, safe modal focus, 44 px preferred targets. Test 320x568, 360x800, 390x844, 430x932, 768x1024, 1024x768, 1280x720, 1440x900, 1920x1080, 2560x1440 plus intermediate widths, zoom and orientation. LCP \<=2.5s, INP \<=200ms, CLS \<=0.1 at 75th percentile in real-user data; aim 60 FPS where practical. Optimize images, stable dimensions, code splitting, avoid admin bundles on storefront. Test rapid quantity updates, tier boundaries, failed add-to-cart, payment retries, duplicate orders/quotes, inventory conflicts, upload errors, unauthorized actions, discard, keyboard, reduced motion, mobile keyboard, long values and modal focus restoration. No feature complete without real API integration, all applicable states, responsive/accessibility checks and passing tests.

## 4.8 Visual reference registry

Historical tracking: 25 desktop, 8 responsive, 6 interaction boards = 39 planned references; actual image files include overlapping views. R01 homepage; R02 category; R03 product; R04 cart; R05 checkout; R06 quotation request; R07 tablet admin dashboard; R08 mobile admin products. I01 component states; I02 skeletons; I03 empty/error/success; I04 overlays; I05 commerce sequences; I06 admin/wholesale sequences. Desktop groups correspond to 4.3; Marketing & Promotions is conditional. Images are static and may contain incorrect colors, totals and scope. Do not copy those defects. The written specification governs. A file-level manifest and selected reference images should be supplied before visual implementation; no image regeneration is required.

# 5. Technology stack and engineering principles

| **Layer**      | **Target technology**                                            | **Notes**                                                                                                         |
|----------------|------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| Web app        | Next.js + React + TypeScript                                     | App Router; server rendering for public catalogue/SEO where useful; client components only for interactive areas. |
| Styling        | Tailwind CSS                                                     | Tokens and reusable components; avoid one-off styling drift.                                                      |
| Backend        | NestJS                                                           | Single API application using Nest modules; do not switch to standalone Express architecture.                      |
| Architecture   | Modular Monolith                                                 | One backend deployable; module boundaries are enforced by code ownership and imports.                             |
| Database       | PostgreSQL                                                       | Relational integrity, transactions, constraints and indexes.                                                      |
| ORM            | Prisma                                                           | Use the supplied schema draft after CLI validation; commit migrations and pin tool versions.                      |
| Authentication | Server-managed sessions                                          | Secure HttpOnly cookies; database-backed or appropriately managed session storage.                                |
| Payments       | Razorpay                                                         | Server-created orders, verified signatures/webhooks, idempotent processing.                                       |
| Media          | Cloudinary                                                       | Product image transformations; private documents require protected access patterns.                               |
| Motion         | CSS / selective Motion for React                                 | Purposeful animation; no GSAP or 3D in MVP.                                                                       |
| Frontend tests | Vitest + React Testing Library                                   | Component behaviour and business-adjacent UI tests.                                                               |
| Backend tests  | Nest testing utilities + Jest or approved compatible runner      | Unit and integration tests for services, guards and workflows.                                                    |
| E2E            | Playwright                                                       | Critical customer/admin journeys, cross-browser smoke tests.                                                      |
| Deployment     | Vercel for web; Node-capable hosting for API; managed PostgreSQL | Keep API and DB region close; use secrets manager and automated deployments.                                      |

## 5.1 Version policy

Do not write floating dependency ranges such as latest into the project plan. During Prompt 0, choose a mutually compatible stable version matrix for Node.js, package manager, Next.js, NestJS, Prisma, PostgreSQL and test tooling. Record exact versions in package manifests and the lockfile. Use the local pinned Prisma CLI for schema operations. The included database package currently labels its Prisma dependency target as 7.10.1; this is a draft target, not a guarantee that the current runtime/config combination is valid. Verify it by actually running format, validate, generate and migration commands.

## 5.2 Engineering rules

- Use strict TypeScript; avoid \`any\` except for tightly isolated adapters with justification.

- Controllers handle transport concerns; application services orchestrate use cases; domain rules live in the owning module.

- DTOs and shared contracts are explicit and validated. Do not expose Prisma models directly to frontend consumers.

- Do not create circular module dependencies. Use events/application interfaces for cross-module orchestration.

- Use decimal-safe money handling and explicit rounding rules.

- Prefer archive/deactivate for referenced catalogue/business records; preserve financial and stock history.

- Write tests alongside each feature; no phase is complete on code alone.

# 6. Modular Monolith architecture

A Modular Monolith is the best launch architecture here: a single deployable NestJS API with independently owned business modules and one PostgreSQL database. It avoids the operational burden of microservices while preserving boundaries that make later extraction possible if a real scaling or organizational need appears.

Browser / Mobile Web

\|

v

Next.js Web App

\|

\| HTTPS / JSON /api/v1

v

NestJS API (one deployable Modular Monolith)

\|

+-- Identity & Access

+-- Customers / Wholesale

+-- Catalogue / Pricing / Tax

+-- Inventory / Cart / Checkout

+-- Orders / Payments / Quotations

+-- Fulfilment / Returns / Notifications

+-- Audit / Content / Admin

\|

v

Prisma Data Access Layer

\|

v

PostgreSQL

External adapters:

Razorpay \| Cloudinary \| Email provider \| Monitoring/Error reporting

## 6.1 Module dependency rules

- Each module owns its tables and domain rules. Other modules may use its exported application service or contract; they must not reach into its internal repository.

- Avoid direct Prisma queries across module boundaries. Cross-module use cases should call an explicit service interface or publish an internal domain/application event.

- Keep payment provider calls inside the Payments adapter/service; keep tax logic in Tax; keep stock mutations in Inventory.

- Checkout orchestrates use cases but must not duplicate price, tax, inventory or payment rules.

- Keep integration/provider code at module edges, not embedded in controllers or frontend components.

- Use explicit transaction boundaries for operations that update more than one module-owned aggregate.

## 6.2 Suggested module structure

apps/api/src/

main.ts

app.module.ts

common/

auth/ guards/ decorators/ filters/ interceptors/

validation/ pagination/ money/ errors/

infrastructure/

database/ prisma/ config/ logging/ health/

storage/ payments/ messaging/

modules/

identity/

customers/

wholesale/

catalogue/

pricing/

promotions/

tax/

inventory/

cart/

checkout/

orders/

payments/

quotations/

fulfilment/

returns/

suppliers/

notifications/

audit/

content/

# 7. Repository and folder structure

hardware-commerce/

apps/

web/

src/

app/

(storefront)/

(account)/

admin/

api/ \# only if Next route handlers are needed as BFF

components/

features/

hooks/

lib/

styles/

public/

tests/

api/

src/

common/

infrastructure/

modules/

test/

prisma/

schema.prisma

migrations/

seed/

packages/

contracts/

config/

ui/

database/

reference/

operations/

docs/

product/

architecture/

adr/

api/

security/

runbooks/

release/

.github/

workflows/

.env.example

package.json

lockfile

README.md

Folder ownership notes

- apps/web/features groups UI by business capability; do not place all store logic in one giant component.

- apps/api/src/modules is the only location for business modules. Common contains technical cross-cutting infrastructure, not a dumping ground for business rules.

- packages/contracts contains DTO-facing types and schemas that may be consumed by both apps; it must not import NestJS or Prisma runtime internals.

- packages/ui contains accessible reusable UI primitives and tokens, not page-specific business workflows.

- docs/adr records important decisions such as session strategy, price calculation, stock reservation and payment recovery.

- database stores reference SQL and operational scripts; committed Prisma migrations remain with apps/api/prisma/migrations.

# 8. Database design handoff and integrity rules

The companion database folder contains the reviewed draft: Prisma schema, config/dependency notes, PostgreSQL hardening SQL, reference seed, model catalogue, review report and a validation prompt. The ZIP from the earlier review is also retained as a separate artifact in the package. The draft was statically inspected; it is not yet proven against the Prisma parser or a live PostgreSQL database.

| **DATABASE STATUS 75 Prisma models and 37 enums were detected in the static review. Relation/model/table references and hardening SQL references were checked. These checks are not a substitute for \`prisma validate\`, client generation or actual migration execution.** |
|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## 8.1 Main data areas

| **Domain**        | **Representative entities / responsibility**                                                                                        |
|-------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| Identity          | User, role, permission, role-permission mapping, session, password-reset token.                                                     |
| Customer          | Customer profile, saved address, contact preferences.                                                                               |
| Wholesale         | Wholesale application, uploaded verification document, approved account and status history.                                         |
| Catalogue         | Category, product, product attribute, attribute value, product variant/SKU, media, specification, unit of measure and selling unit. |
| Pricing           | Retail price, wholesale tier, promotion, coupon and usage records.                                                                  |
| Tax               | Tax category, HSN/SAC reference, effective-dated tax rate and component lines.                                                      |
| Inventory         | Inventory location, inventory level, reservation, reservation item and immutable inventory transaction.                             |
| Cart / order      | Cart, cart item, order, order item, order address snapshot, price/tax snapshot and order history.                                   |
| Payments          | Payment order/attempt, provider event/webhook record, capture, refund and reconciliation status.                                    |
| Quotations        | RFQ, quote, quote version/line, acceptance and conversion references.                                                               |
| Fulfilment        | Shipment/delivery task, shipment item, fulfilment status history and delivery evidence.                                             |
| Returns / invoice | Return request/item, invoice, invoice line, invoice tax line, invoice charge and charge tax line.                                   |
| Operations        | Supplier reference, notification template/log, audit log and storefront content.                                                    |

## 8.2 Key relationships and domain concepts

- Product 1-to-many ProductVariant (SKU); each variant can expose multiple selling units.

- ProductVariant 1-to-many inventory levels across inventory locations; initial release has one ONLINE_FULFILLMENT location.

- Retail price and wholesale price tiers attach to SKU selling units, not only to parent Product.

- Cart belongs to a customer or guest token; active-cart uniqueness is enforced with PostgreSQL partial unique indexes.

- Order belongs to a customer and includes immutable line and address snapshots.

- Order can have payment attempts/events, inventory reservations, fulfilment records, invoices and return requests.

- Quotation belongs to a customer and contains quote lines; acceptance/conversion is one-time and expiry-limited.

- Wholesale account must reference the application submitted by the same user; return request must reference an order belonging to the same customer.

## 8.3 Required application invariants

- Base and selling unit dimensions must be compatible; conversion factor must be positive.

- Variant attribute values must belong to attributes enabled for the parent product.

- Published product must have one default active SKU; sellable SKU must have one default active selling unit.

- Retail price periods and wholesale quantity tiers must not overlap ambiguously.

- Tax rate periods must not overlap ambiguously; tax selection must use seller registration and place-of-supply rules.

- Reservation items must refer to inventory levels in the same location; reservation quantity must reconcile with reserved stock.

- Reservation, release, commit, payment state and order state changes must be transaction-safe.

- Webhook events must be authenticated and idempotent; late success after reservation expiry must be safely handled.

- Zero-total orders must not create a zero-value payment attempt.

- Coupon limits, quote acceptance, return quantities, shipment quantities, refund totals and invoice numbering must be concurrency-safe.

- Category hierarchy cycle detection must be enforced beyond a simple self-parent check.

- Audit events must redact credentials, session tokens, payment secrets and unnecessary personal data.

## 8.4 Money, stock and historical data

Use database Decimal types and a dedicated money abstraction; do not use JavaScript floating-point arithmetic for authoritative totals. Define currency precision and rounding at a single documented point. The inventory transaction ledger is append-oriented; corrections use compensating transactions rather than deleting history. Orders and invoices must remain readable after catalogue prices, unit names or customer addresses change.

## 8.5 Database validation procedure

From apps/api (after creating a disposable local PostgreSQL database):

1\. Install the exact dependencies selected in the approved version matrix.

2\. Set DATABASE_URL in a local ignored .env file.

3\. Run the pinned local Prisma CLI:

prisma format

prisma validate

prisma generate

4\. Create the baseline migration on a disposable empty DB.

5\. Add the hardening SQL as a subsequent committed migration.

6\. Replay all migrations against a second empty DB.

7\. Run seed and integration tests.

8\. Record exact command output and tool versions in DATABASE_REVIEW_REPORT.md.

Do not run destructive reset commands against a database with user data.

Do not claim CLI or SQL migration success until these steps actually pass.

The reviewed README describes Prisma 7.10.1 as its current draft target and uses a Prisma 7 config filename. Antigravity must verify the real CLI/config behaviour using the selected pinned toolchain. If a filename or API is rejected, inspect official docs and adapt deliberately; document why. Do not blindly follow old snippets.

# 9. API standards and module contracts

| **Standard**             | **Implementation rule**                                                                                                                                  |
|--------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|
| Base path and versioning | Expose \`/api/v1\` for browser-facing and integration endpoints. Keep route names resource-oriented and stable.                                          |
| JSON contract            | Use consistent JSON response envelopes for success and errors; define a typed shared contract package. Never leak ORM models directly.                   |
| Validation               | Validate DTOs at the NestJS boundary. Validate identifiers, enums, decimal values, pagination limits, units, ownership and state transition permissions. |
| Pagination               | Use bounded page/limit or cursor pagination; define stable ordering and return pagination metadata.                                                      |
| Errors                   | Use a consistent error code, safe message, field details where appropriate and request/correlation ID. Do not expose stack traces or SQL.                |
| Authorization            | Enforce permissions in backend guards/policies and service ownership checks. Admin UI hiding is not authorization.                                       |
| Idempotency              | Use idempotency keys for checkout/payment-sensitive writes and dedupe webhook events by provider event/payment identifiers.                              |
| Transactions             | Use short database transactions for state changes. Never hold an open transaction while calling Razorpay, Cloudinary or email providers.                 |
| OpenAPI                  | Generate and maintain an OpenAPI document from NestJS DTOs/controllers; use it to review frontend-backend contracts.                                     |
| File handling            | Authorize upload intents and access; validate file type/size; keep private verification docs private; store provider IDs, not public secrets.            |

## 9.1 Example API surface (illustrative)

GET /api/v1/categories

GET /api/v1/products

GET /api/v1/products/:slug

POST /api/v1/auth/register

POST /api/v1/auth/login

POST /api/v1/auth/logout

GET /api/v1/me

POST /api/v1/wholesale/applications

GET /api/v1/wholesale/application

POST /api/v1/quotes

GET /api/v1/quotes/:quoteId

POST /api/v1/quotes/:quoteId/accept

GET /api/v1/cart

POST /api/v1/cart/items

PATCH /api/v1/cart/items/:itemId

POST /api/v1/checkout/preview

POST /api/v1/orders

GET /api/v1/orders/:orderId

POST /api/v1/payments/razorpay/order

POST /api/v1/payments/razorpay/webhook

POST /api/v1/returns

GET /api/v1/admin/orders

POST /api/v1/admin/inventory/adjustments

The final route map must be generated from the actual module design and OpenAPI document. Treat this list as an example contract outline, not a frozen implementation.

# 10. Security, privacy and payments

## 10.1 Authentication and sessions

- Store password hashes only; never store raw passwords or password-reset tokens.

- Use secure, HttpOnly cookies, a deliberate SameSite policy, TLS in production and session rotation after authentication/privilege changes.

- Protect cookie-authenticated state changes against CSRF; strictly configure CORS to known origins.

- Set session expiry, idle timeout and revocation semantics; revoke sessions on password reset and suspicious account events.

- Rate-limit login, registration, reset and other abuse-prone endpoints; return safe generic errors.

## 10.2 Authorization and data privacy

- Backend guards and service-level checks enforce role permissions and resource ownership.

- Wholesale documents are private; use access-controlled upload/download flows and least-privilege access.

- Validate file type, extension, MIME type and size; scan or quarantine where the hosting workflow supports it.

- Keep secrets in a host secret manager; rotate provider keys and never expose secret keys to the browser.

- Redact passwords, session cookies, payment signatures, provider secrets and unnecessary personal data from logs.

- Define retention, deletion and support access policies for customer data and uploaded verification documents.

## 10.3 Razorpay payment safety

- Create payment orders from the backend using the authoritative calculated amount and currency.

- Verify provider signatures on the server and verify webhook signatures using the configured webhook secret.

- Persist webhook events before applying side effects; deduplicate and process idempotently.

- Never trust only the browser callback as proof of payment.

- Never call Razorpay from inside a database transaction.

- Build explicit paths for failed, duplicate, delayed and out-of-order events and reconciliation.

- Use sandbox credentials and test accounts during development; live credentials only at approved production launch.

# 11. Testing and quality strategy

| **Layer**         | **What to test**                                                                                                         | **Release gate**                                                                      |
|-------------------|--------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|
| Static quality    | TypeScript, lint, formatting, dependency audit and secret scan.                                                          | No unexplained warnings/errors in CI.                                                 |
| Unit tests        | Price calculations, unit conversion, tax component selection, permissions, state machines and eligibility.               | Business rules tested at boundaries and invalid cases.                                |
| Integration tests | NestJS modules + PostgreSQL: transactions, constraints, indexes, repositories and migrations.                            | Real disposable PostgreSQL; no SQLite substitution for PostgreSQL-specific behaviour. |
| Concurrency tests | Stock reservation, coupon redemption, quote acceptance, order submit, webhook replay and refunds.                        | Prove no double consumption/oversell/over-refund under parallel requests.             |
| Frontend tests    | Forms, filters, cart interactions, session states, accessible UI components and error states.                            | Keyboard and screen-reader semantics checked for critical flows.                      |
| E2E tests         | Retail purchase, guest-cart merge, wholesale application/approval, quote conversion, local delivery and admin workflows. | Critical paths pass in a production-like test environment.                            |
| Payments          | Razorpay sandbox signature/webhook success/failure/retry/late event cases.                                               | No live payments during test phase.                                                   |
| Accessibility     | Keyboard, focus order, labels, contrast, reduced motion and error announcements.                                         | Target WCAG 2.2 AA for core user journeys.                                            |
| Performance       | Core Web Vitals, image loading, API latency, database query plans and large catalogue pagination.                        | Set budgets in Phase 0 and measure before launch.                                     |
| Operations        | Backup/restore, migrations, deploy rollback, health/readiness and alerts.                                                | Restore drill and rollback procedure documented.                                      |

## 11.1 Minimum critical E2E suite

- Retail: product search → product detail → guest cart → login/cart merge → checkout preview → Razorpay sandbox payment → delivered order timeline.

- Wholesale: apply → admin approve → wholesale tier price appears → RFQ → quote → accept once → order.

- Stock: two users attempt to buy the last available quantity concurrently; only valid quantity may be committed.

- Payment: duplicate webhook and delayed webhook must not double-confirm, double-capture or oversell.

- Refund: repeated refund action cannot exceed the refundable balance.

- Access: retail user cannot access wholesale price endpoints, admin routes or another user's order/address.

# 12. Environments, deployment and operations

## 12.1 Environments

| **Environment** | **Purpose**                                                 | **Rules**                                                                                               |
|-----------------|-------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|
| Local           | Developer machine; local PostgreSQL and provider sandboxes. | Use .env ignored by Git; seed synthetic data only.                                                      |
| CI/test         | Automated tests, migration replay and builds.               | Ephemeral DB; no production secrets; deterministic test fixtures.                                       |
| Staging         | Production-like user acceptance and Razorpay sandbox.       | Separate database, storage and provider credentials; restrict staff access.                             |
| Production      | Live customer traffic and payments.                         | Managed secrets, backups, alerts, least-privilege DB credentials, migration approval and rollback plan. |

## 12.2 Deployment model

- Deploy Next.js web on Vercel if it fits the selected hosting/runtime needs.

- Deploy NestJS API to a Node-capable host with predictable runtime, health checks and controlled releases.

- Use managed PostgreSQL in a region close to the API; configure connection pooling and backups.

- Run migrations as an explicit release step before or as part of controlled deployment; never rely on application startup to run arbitrary migrations.

- Use separate environment variables/secrets for web, API, database, Razorpay, Cloudinary, email and monitoring.

- Add readiness/liveness checks, structured logs, request IDs, error reporting and alerts for payment/inventory exceptions.

## 12.3 Backup and recovery

Set recovery point and recovery time objectives in Phase 0 based on the business's acceptable loss/downtime. Enable automated PostgreSQL backups and point-in-time recovery if supported by the chosen provider. Perform a restore drill before launch and periodically thereafter. Store file/media recovery expectations separately from database backup policy.

## 12.4 Launch checklist

- Production domain, TLS, CORS, cookies and trusted origins verified.

- Production secrets stored in secret manager; no secrets in Git, logs or frontend bundle.

- Database migrations replayed and reviewed; backup and restore tested.

- Razorpay live merchant configuration and webhook secret verified in a controlled process.

- GST, HSN, invoice numbering, seller identity and applicable tax rules reviewed by accountant.

- Serviceable PIN codes, delivery fees, cut-offs and operations owner configured.

- Return/warranty/shipping/privacy/terms pages reviewed and published.

- Wholesale eligibility, document policy and admin permissions reviewed.

- Accessibility, performance, security and E2E release gates pass.

- Monitoring, alert contacts, support workflow and rollback plan ready.

# 13. Phased implementation roadmap

| **Phase**                                   | **Scope**                                                                                                                                                                                           | **Exit / acceptance gate**                                                                                                                |
|---------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| 0\. Product and engineering baseline        | Confirm repository ownership, exact stable runtime/package versions, package manager, coding conventions, environments, secrets model, UX tokens and measurable performance budgets.                | Approved architecture/ADR set, populated env examples, CI skeleton plan, risk/decision register. No feature coding before handoff review. |
| 1\. Monorepo foundation                     | Create workspace; Next.js app; NestJS app; shared contracts/config/UI packages; formatting, linting, typechecking, testing and CI.                                                                  | Clean install/build/lint/typecheck/test; health route; local dev guide; no placeholder business logic.                                    |
| 2\. Database validation and foundation      | Validate reviewed Prisma schema in clean Node/PostgreSQL environment, correct actual CLI errors, generate migration baseline and hardening migration, configure Prisma service and seed references. | Prisma validate/generate/migrate pass on disposable local DB; migration replay documented; schema review notes updated.                   |
| 3\. Identity and access                     | Session lifecycle, registration/login/logout, password reset flow, permission catalogue, admin provisioning and authorization tests.                                                                | Security tests pass; cookies/session rotation/rate limits verified; first admin provisioned securely.                                     |
| 4\. Catalogue and admin CRUD                | Categories, attributes, products, SKU variants, units/conversions, media upload, product publish validation, storefront category/detail pages.                                                      | Admin can create and publish a complete test product; customer can find and inspect it.                                                   |
| 5\. Pricing, tax and inventory              | Retail price lists, wholesale tier model, promotions, tax calculation contract, inventory levels, transactions and reservations.                                                                    | Pricing and stock concurrency tests pass; GST configuration remains disabled for live trading until reviewed.                             |
| 6\. Customer and wholesale workflows        | Customer profile/address; wholesale applications/docs/approval; customer-specific wholesale entitlement and tier display; RFQ/quote workflow.                                                       | Approved wholesale account sees eligible pricing; application and quote audit trail works.                                                |
| 7\. Cart, delivery and checkout preparation | Cart merge, server-side cart revalidation, serviceability, delivery fee/window and checkout preview.                                                                                                | Cart and checkout preview match authoritative backend calculations; no stock is committed prematurely.                                    |
| 8\. Payments and order lifecycle            | Create Razorpay order; verify payment; webhook inbox/idempotency; reservation conversion; order state machine; zero-total path; invoice generation.                                                 | Sandbox payments and webhook replay tests pass; late payment/expired reservation exception path tested.                                   |
| 9\. Fulfilment, returns and notifications   | Pick/pack/local delivery status, delivery evidence, returns eligibility, refund controls and transactional notifications.                                                                           | Fulfilment and returns cannot over-ship/over-return/refund; operational events auditable.                                                 |
| 10\. Admin operations and reporting         | Role-scoped dashboard, stock/order/quote/customer views, operational filters, audit screens and safe CSV exports.                                                                                   | Admin workflows tested with least-privilege roles; no unrestricted data export.                                                           |
| 11\. Production readiness and launch        | Security review, accessibility/performance passes, backups/restore, monitoring, legal/tax/policy sign-off, deployment, smoke test and rollback.                                                     | Go-live checklist signed; production secrets configured; verified backup and rollback; support runbook available.                         |

Development should be sequential: complete the phase, run its tests, review changed files and accept the gate before moving forward. If a phase discovers a foundational problem, fix it before building dependent features.

# 14. Antigravity usage guide and prompt pack

## 14.1 How to work with Antigravity

1\. Start by opening the handoff DOCX and companion database package in the project workspace so the agent can inspect the source of truth.

2\. Send Prompt 0 only. It must produce an understanding, validation report, stable version matrix and Phase 1 plan without coding.

3\. Review the plan. Correct misunderstandings before approving implementation.

4\. Send one phase prompt at a time. After each phase, inspect the diff and run the reported commands yourself or ask the agent to show real command output.

5\. Keep this handoff and the updated ADRs/database report in the repository. When implementation changes a decision, record it in the docs rather than silently drifting.

6\. Do not let an agent replace NestJS with Express, convert the modular monolith into microservices, introduce unrelated features, or invent business/tax rules.

## 14.2 Prompt sequence

### PROMPT 0 — READ THE HANDOFF AND PLAN ONLY

You are the senior engineer responsible for implementing the Hardware E-commerce Platform described in the accompanying Project Handoff DOCX and database package.

FIRST ACTION: read the entire handoff and inspect every file in the database package. Do not start implementation yet.

Project decisions that are fixed:  
- Single-business, single-seller hardware/home-improvement e-commerce platform; not a marketplace.  
- Online-only initial launch; separate online inventory location. Future multi-location/POS support is an architectural extension only.  
- Retail and approved wholesale customers. Wholesale uses quantity-based SKU selling-unit tiers and RFQs/quotes.  
- Local delivery only at launch.  
- Frontend: Next.js + React + TypeScript + Tailwind.  
- Backend: NestJS. Do not replace it with Express.  
- Architecture: Modular Monolith.  
- Database: PostgreSQL + Prisma.  
- Authentication: server-managed sessions with secure HttpOnly cookies.  
- Payments: Razorpay.  
- Product media: Cloudinary.  
- Design: premium industrial-minimal style using charcoal surfaces, muted gold \#C8A96B and warm white \#F8F7F4.  
- No generic starter-template look; no AI features in the product scope.

Tasks for this planning-only step:  
1. Summarize your understanding of the product and the fixed decisions.  
2. Inspect the supplied Prisma schema, SQL hardening migration, seed script and review report. List exact technical risks and validations still required. Do not state that CLI validation or migration succeeded unless you actually ran it.  
3. Propose the monorepo structure and the exact module ownership/dependency rules.  
4. Propose a compatible stable version matrix for Node, package manager, Next.js, NestJS, Prisma, PostgreSQL and test tooling. Prefer mutually compatible stable releases; pin exact versions in manifests and lockfile. Explain any conflict before changing the intended stack.  
5. Identify the minimum environment variables and local services required.  
6. Produce a phase-by-phase implementation plan with acceptance gates and test strategy.  
7. List unresolved business decisions, but continue with documented configurable assumptions wherever safe. Do not block the entire project for non-critical unknowns.  
8. Return a concise architecture decision record and an execution plan for Phase 1.

Do not create application files or edit the database schema in this step. Do not install packages. Do not silently change fixed decisions. Wait for the user's approval before starting Prompt 1. Do not modify any files, install dependencies, run migrations or connect to databases. Reconcile chapter 4, route inventory, scope decisions and the reviewed ZIP; report missing inputs. Planning output only.

### PROMPT 1 — CREATE THE MONOREPO FOUNDATION

Implement only Phase 1 of the handoff: the repository and engineering foundation.

Before editing, inspect the existing repository and preserve any valid user work. Create a maintainable monorepo with:  
- apps/web: Next.js App Router, React, TypeScript and Tailwind.  
- apps/api: NestJS application.  
- packages/contracts: shared API types/schemas that do not import server implementation.  
- packages/config: shared TypeScript/lint/format configuration.  
- packages/ui: reusable accessible design-system primitives where sharing is justified.  
- docs: ADRs, setup guides, architecture notes and runbooks.  
- database: migration/documentation assets supplied in the handoff.

Use the package manager selected and approved in Prompt 0. Pin exact dependency versions and commit the lockfile. Use environment examples, never real secrets. Set strict TypeScript and lint rules. Add scripts for dev, build, lint, typecheck and test. Add CI to run install, lint, typecheck, tests and production builds.

Build only a minimal health endpoint and a minimal web shell that proves routing and styling work. Do not build product features yet. The visual shell should establish tokens for charcoal (#121212), surface (#1E1E1E), elevated (#292929), muted gold (#C8A96B), warm white (#F8F7F4), and the complete chapter 4 tokens.

Do not add unnecessary dependencies, a second backend framework, microservices, AI features or a generic storefront template. Run every command and report actual results. Fix failures rather than hiding them. Finish with a repository tree, setup instructions, environment variable inventory and a clear Phase 1 acceptance report.

### PROMPT 2 — VALIDATE AND INTEGRATE THE DATABASE

Implement Phase 2. Treat the supplied hardware_platform_database_v1_1 package as a reviewed draft, not as a proven migration.

1\. Inspect schema.prisma, prisma7.config.ts, package dependency notes, hardening SQL, reference seed and review report.  
2. Run Prisma format/validate/client generation using the pinned local Prisma CLI and the exact supported configuration format. Use a disposable local PostgreSQL database for migrations.  
3. Record every parser/config/runtime issue. Fix the schema only when the error is understood; document each change in a migration note and update the review report.  
4. Create and test the baseline migration, then apply the PostgreSQL hardening SQL as a subsequent committed migration. Confirm a fresh database can replay all migrations.  
5. Create one shared Prisma service/provider for NestJS dependency injection. Do not instantiate a Prisma client in each feature module.  
6. Add a safe reference-data seed. Do not seed speculative GST rates, HSN mappings, customer records, production secrets or an admin password.  
7. Add database health/readiness checks and tests for essential constraints.

Preserve the modular monolith and PostgreSQL/Prisma decisions. Do not redesign the schema casually or delete historical fields for convenience. Do not reset any database containing valuable data without backup and explicit user approval. Report exact commands and their actual exit status; clearly separate static review from executed CLI/database validation.

### PROMPT 3 — BACKEND FOUNDATION, IDENTITY AND ACCESS

Implement the backend foundation and Identity & Access module only.

Create NestJS modules using clear boundaries, DTO validation, controllers, application services, repository/data access and module-owned Prisma operations. Add a shared configuration module with schema validation and fail-fast startup for missing required environment variables.

Implement:  
- User registration and login.  
- Password hashing using a suitable modern password-hashing library.  
- Server-managed session creation, rotation, expiry and revocation.  
- Secure HttpOnly, Secure-in-production, SameSite-configured cookies.  
- Logout and password reset token flow with hashed, single-use, expiring tokens.  
- Login/reset rate limiting and generic responses that do not disclose account existence.  
- Roles and permissions seeded from the reviewed catalogue.  
- A controlled, auditable first-admin provisioning procedure; public registration must never self-assign admin.  
- Backend guards/policies and ownership checks.

Document CSRF protection for cookie-authenticated state-changing requests, CORS allowlist, security headers, request validation and safe error format. Add tests for unauthenticated access, session rotation, revoked/expired session, role escalation, ownership boundaries, password reset replay and rate limits. Do not build catalogue/cart/order features in this phase.

### PROMPT 4 — CATALOGUE, SKU, UNITS AND PRODUCT ADMIN

Implement the Catalogue module and the first usable storefront catalogue surfaces.

Support category hierarchy, products, attributes, attribute values, variants/SKUs, media, specifications, base inventory unit and one or more selling units with conversion factors. A product with no options must still have one default SKU. A SKU's inventory is stored in one base unit; selling units convert to that base unit.

Rules:  
- Validate measurement dimension compatibility between base and selling units.  
- Variant attributes must belong to the product's defined attribute set.  
- A published product must have one active default SKU; a sellable SKU must have one active default selling unit.  
- SKU, unit, product status and images must be snapshotted into order/quote lines later.  
- Archive records referenced by history; do not hard-delete transactional entities.  
- Use Cloudinary upload intents/signing on the server; validate media type/size and authorization.

Build admin CRUD with permission checks and a storefront category listing/search/filter/detail experience. Use pagination, accessible controls, optimized image delivery and loading/error/empty states. Add integration tests for publishing rules, duplicate SKU, invalid unit conversions, unauthorized edits, filters and pagination. Do not add price or checkout logic beyond a clearly marked display placeholder until Prompt 5.

### PROMPT 5 — PRICING, PROMOTIONS, TAX AND INVENTORY

Implement Pricing & Promotions, Tax foundation and Inventory modules.

Pricing:  
- Effective-dated retail prices by SKU selling unit and currency.  
- Wholesale tiers by SKU selling unit with quantity bands and effective dates.  
- Price calculation must be server-authoritative and must not reveal wholesale pricing to unapproved customers.  
- Validate non-overlapping/ unambiguous price periods and quantity tiers.  
- Promotion/coupon eligibility and limits must be consumed atomically.

Tax:  
- Separate tax category, HSN/SAC references, effective-dated rates and place-of-supply calculation.  
- Never infer GST rate from product name or hard-code a guessed rate.  
- Keep live tax configuration disabled until the actual seller registration and product classifications are reviewed by a qualified accountant.  
- Use decimal arithmetic for all authoritative money calculations.

Inventory:  
- Inventory location, on-hand, reserved and immutable stock transaction ledger.  
- Available stock is derived as on-hand minus reserved.  
- Implement adjustment with reason and permission, reservation, release, commit and reconciliation.  
- Use short transactions, conditional updates/locking and concurrency-safe invariants.  
- Do not call external APIs inside database transactions.

Add unit/integration/concurrency tests for prices, tier boundaries, coupon races, stock races, reservation expiry and quantity conversion. Provide admin inventory/pricing tools with audit history. Do not make assumptions about real GST rates.

### PROMPT 6 — CUSTOMER, WHOLESALE AND QUOTATIONS

Implement customer profile/address management, wholesale onboarding and quotations.

Customer:  
- Profile and address book with validation.  
- Address ownership checks; order addresses will later be immutable snapshots.

Wholesale:  
- Application form and private business-document upload.  
- Pending/approved/rejected/suspended states with reason and audit history.  
- Approval controlled by explicit admin permission.  
- An approved account must be linked to the same applicant/user as the approved application.  
- Wholesale-only data and prices must not leak to retail users.

Quotations:  
- Customer RFQ with line items, requested quantities/units and notes.  
- Admin quote creation/revision, expiry, item prices, taxes, delivery charges and conditions.  
- Acceptance only by the quote owner, only before expiry, and only once.  
- Quote-to-order conversion must be atomic and idempotent.

Add tests for document privacy, applicant/account ownership, role/permission checks, wholesale tier visibility, quote expiry, duplicate acceptance and concurrent conversion. Exclude credit facilities and membership tiers from MVP.

### PROMPT 7 — CART, LOCAL DELIVERY AND CHECKOUT PREVIEW

Implement Cart, local-delivery serviceability and checkout preview; do not capture payment yet.

Cart:  
- One active cart per customer and one active cart per guest token.  
- Guest cart merge after login must handle duplicate SKUs/units safely and revalidate quantities.  
- Revalidate active product/SKU, unit conversion, server-side price, promotion and stock.  
- Never trust totals or discounts sent by the browser.

Local delivery:  
- Configurable serviceable PIN codes/areas, fees, cut-off times and delivery windows.  
- Return an explicit unserviceable response.  
- Keep local delivery logic behind a module/service so future fulfilment options do not spread conditionals throughout checkout.

Checkout:  
- Authenticated checkout for initial release.  
- Validate selected address belongs to the customer.  
- Produce an authoritative checkout preview with line snapshots, discount, taxable base, tax, delivery charge and grand total.  
- Reserve stock only as part of the carefully defined checkout/order workflow; do not hold stock indefinitely.  
- Draft reservation expiry is configurable (15 minutes initially proposed, not a permanent hard-coded rule).

Add tests for cart merge, stale price, invalid unit, stock unavailable, serviceability, delivery fee calculation, address ownership and concurrent checkout preview. Clearly distinguish preview from a committed order.

### PROMPT 8 — RAZORPAY, WEBHOOKS, ORDERS AND INVOICES

Implement Payments and Orders with Razorpay sandbox credentials only.

Critical design:  
1. Server calculates final amount and creates the Razorpay order; never accept a browser-supplied authoritative amount.  
2. Persist local payment/order state before redirect/checkout handoff.  
3. Verify provider signature on the server.  
4. Implement a webhook inbox with signature verification, event deduplication and idempotent processing.  
5. Do not hold a PostgreSQL transaction open while calling Razorpay.  
6. Coordinate order state and inventory reservations transactionally.  
7. Handle late payment success after reservation expiry safely: reacquire stock or enter an explicit manual/refund exception path. Never silently oversell.  
8. Support zero-total orders without creating a zero-amount payment attempt.  
9. Implement reconciliation and safe retry handling.

Order state transitions must be explicit and tested. Store immutable product/SKU/unit/quantity/price/discount/tax/address snapshots. Monetary amounts use Decimal. Invoice numbering must be transactional and unique by configured financial-year sequence. Invoice lines must represent merchandise and separate delivery/handling charge lines and tax detail, with reconciled totals.

Test sandbox success/failure/cancel, invalid signature, duplicate/out-of-order webhook, webhook replay, timeout, late success, double submit, zero-total order, invoice reconciliation and reservation release. Do not use live keys or claim production payment readiness.

### PROMPT 9 — FULFILMENT, RETURNS, NOTIFICATIONS AND OPERATIONS

Implement Fulfilment, Returns and Notifications for the initial local-delivery workflow.

Fulfilment:  
- Pick/pack workflow, delivery task assignment, delivery status history and delivery completion evidence where policy requires it.  
- A shipment/delivery quantity cannot exceed its order-item quantity and must use the associated fulfilment location.  
- Keep status changes permission-controlled and audited.

Returns/refunds:  
- Define configurable return eligibility based on the published policy.  
- A customer may not return more than the purchased quantity less prior accepted returns.  
- Refunds may not exceed captured funds less prior successful refunds.  
- Separate return approval, inspection outcome, refund initiation and refund success.  
- Use idempotent provider operations and record failures/reconciliation state.

Notifications:  
- Event-driven templates for account, application, quote, order, payment and delivery events.  
- Provider adapter interface; select provider through environment/configuration.  
- Retry with backoff and record delivery outcomes. Do not block core order completion on email provider downtime.

Add tests for over-fulfilment, over-return, over-refund, permission failures, notification retry and idempotent refund/webhook processing. Keep suppliers/procurement minimal and do not implement complex ERP functionality in the launch release.

### PROMPT 10 — STOREFRONT POLISH, ADMIN DASHBOARD AND PRODUCTION READINESS

Complete the user experience and launch-readiness work after the business modules pass their acceptance gates.

Storefront:  
- Build cohesive home, category, search results, product detail, cart, checkout, account, wholesale application, quote, order history, order tracking, policy and support surfaces.  
- Implement responsive navigation, search, filters, clear price/unit presentation, stock/delivery cues, accessible forms, skeletons, empty/error/success states.  
- Use premium industrial-minimal design tokens; avoid visual clutter and excessive motion.  
- Motion should communicate hierarchy, transitions and feedback; respect reduced-motion preferences. Do not add 3D without a specific user-value justification.

Admin:  
- Dashboard with role-scoped metrics and operational queues.  
- Catalogue, SKU, pricing, stock, wholesale applications, quotes, orders, fulfilment, returns, content and audit views.  
- Search/filter/pagination, safe exports and confirmation for destructive/high-risk actions.  
- No hidden admin-only capability may be reachable without backend authorization.

Release readiness:  
- Run full lint, typecheck, unit, integration, e2e, build, accessibility and security checks.  
- Test payment webhooks, stock and coupon concurrency, restore from backup, health checks, logging, alerts and rollback.  
- Configure production secrets only in the host's secret manager.  
- Verify legal pages, GST/HSN configuration, delivery areas/fees, return policy, invoice requirements and customer support contact.  
- Produce deployment runbook, rollback plan, incident checklist, backup/restore evidence and known-issues list.

Do not claim production-ready unless the real checks have run and the launch checklist is signed off.

## 14.3 Global instructions for every Antigravity task

- Preserve the fixed business and stack decisions in this document.

- NestJS remains the backend framework; no standalone Express rewrite.

- Keep the Modular Monolith; do not split services for the MVP.

- Do not add AI functionality, marketplace behaviour or unrelated scope.

- Never invent GST rates, HSN mappings, legal policy, product facts or credentials.

- Never state a command passed unless it was executed; include command and outcome.

- Do not reset or destroy non-disposable databases without backup and explicit authorization.

- At phase end report changed files, tests, failures, outstanding risks and exact next step.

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

# Appendix A. Database validation status

The included database v1.1 draft contains 75 Prisma models and 37 enums according to the static review report. The static checks covered relation/model references, unique target coverage, mapped table-name uniqueness, hardening SQL table/column references and seed enum values. The schema was corrected to include invoice delivery/handling charge details, partial unique indexes for active reservations and carts, and ownership-safe composite foreign keys.

Still pending: Prisma parser/CLI validation, client generation, actual baseline migration, hardening migration execution, migration replay on a fresh database, integration tests, PostgreSQL concurrency tests and review of the final database runtime setup.

The database review report records 20 important application-level invariants. Antigravity must treat these as requirements to enforce in application services and tests; a database schema alone will not enforce every cross-row/workflow rule.

# Appendix B. Companion package files

- hardware_platform_database_v1_1/apps/api/prisma/schema.prisma — reviewed Prisma schema draft.

- hardware_platform_database_v1_1/apps/api/prisma7.config.ts — draft Prisma config; verify with the pinned local CLI.

- hardware_platform_database_v1_1/apps/api/.env.example — placeholder local database configuration.

- hardware_platform_database_v1_1/database/post_migration_hardening.sql — PostgreSQL checks/indexes to apply after the baseline migration.

- hardware_platform_database_v1_1/database/reference_seed.sql — roles, permissions, units and initial online location; no speculative tax data or admin credentials.

- hardware_platform_database_v1_1/database/model_catalog.md — model catalogue.

- hardware_platform_database_v1_1/DATABASE_REVIEW_REPORT.md — static review, corrections and pending validation.

- hardware_platform_database_v1_1/README.md — draft setup and model notes.

- Prompts 0–10 are embedded in chapter 14 of this document.

- START_HERE.txt — package starting instructions.

# Appendix C. Source reconciliation and implementation gates

Sources: Hardware_Ecommerce_Platform_Project_Handoff_v1_0.docx (1 November 2026), reviewed database package v1.1, and the project’s final V2 UI specification and three consistency reviews. The earlier handoff explicitly selects NestJS, Razorpay, Cloudinary and server-managed sessions; these are retained rather than reopening them as unspecified. Merchant-enabled payment methods, hosting, service area, tax and policies remain open. Basic promotions and returns were present in the original PRD; advanced campaigns remain conditional.

Priority: approved business decisions, this consolidated specification, reviewed database package for physical schema, then visual references. Conflicts between requirements and schema must be reported, not silently resolved. Do not replace the schema or add unapproved functionality. Prompt 0 is read-only. Exact version compatibility and all runtime checks remain unverified.

Before launch: owner approves legal identity, GST/HSN and invoice rules, delivery zones/fees, returns/warranty, wholesale verification and document retention, payment methods, notification channels and operational policies. No live trading with guessed values.

Companion ZIP is supplied unchanged separately. The document does not embed all image assets; the written UI requirements are sufficient for planning. Historical visual count is not independently audited.
