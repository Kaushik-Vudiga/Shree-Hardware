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
