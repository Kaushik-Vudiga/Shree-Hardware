# Database Review Report — v1.1

**Review scope:** Prisma schema, PostgreSQL hardening SQL, reference seed SQL, and project setup notes.  
**Review type:** Static structural and design review.  
**Result:** Corrections applied; CLI validation and live migration remain pending.

## 1. Static checks completed

- 75 Prisma models and 37 enums detected.
- All model relation fields checked by the static reviewer point to existing models and fields.
- All relation `references` tuples checked by the static reviewer are backed by a primary key, unique field, or compound unique declaration.
- All 75 Prisma models map to distinct PostgreSQL table names.
- All tables referenced by the hardening SQL exist in the Prisma schema.
- All columns referenced by hardening `CHECK` constraints exist in the corresponding Prisma-mapped tables.
- The reference seed uses valid enum values for the configured unit dimensions and initial online inventory location.

These checks are useful preflight checks, not a substitute for Prisma's schema parser or PostgreSQL execution.

## 2. Corrections applied in v1.1

### 2.1 Invoice delivery/handling charge detail — corrected

The original invoice schema recorded merchandise lines and their tax lines, but did not record delivery/handling charge lines. That made it difficult to audit how invoice totals reconciled when delivery charges were taxed.

Added:
- `InvoiceCharge`
- `InvoiceChargeTaxLine`

Invoice totals must include merchandise and charge taxable bases and their respective tax amounts. The hardening SQL now checks non-negative invoice charge amounts and tax lines.

### 2.2 Reservation history and retries — corrected

The original unique constraint on `(order_id, location_id)` prevented a new reservation record after an earlier reservation for that same order/location had expired or been released.

Changed to:
- Retain all reservation history.
- Enforce at most one `ACTIVE` reservation per `(order_id, location_id)` through a PostgreSQL partial unique index.

### 2.3 Multiple active carts — corrected

The original schema allowed one customer to create multiple active carts. The guest token was globally unique, which also made reuse across abandoned guest-cart history unnecessarily restrictive.

Changed to:
- Add partial unique indexes enforcing one active cart per authenticated user.
- Add partial unique indexes enforcing one active cart per guest token.
- Keep guest token hashes indexed but not globally unique across inactive historical carts.

### 2.4 Ownership-safe foreign keys — corrected

The original schema separately referenced the user and wholesale application, without guaranteeing that both belonged to the same person. Similarly, a return request separately referenced an order and customer without guaranteeing ownership alignment.

Added compound unique targets and PostgreSQL composite foreign keys to guarantee:
- A wholesale account references an application submitted by the same user.
- A return request references an order belonging to that same customer.

## 3. Important application-level invariants still required

These rules cross rows or need workflow-level coordination and must be enforced by NestJS application services and transactions:

1. A selling unit and its SKU base unit must use compatible measurement dimensions.
2. A variant attribute value must belong to an attribute defined for its parent product.
3. Each published product must have one default active SKU and each sellable SKU must have one default active selling unit.
4. Retail price validity periods must not overlap ambiguously for the same selling unit/currency.
5. Wholesale quantity tiers must not overlap ambiguously across quantity ranges and effective dates.
6. Tax rates must not overlap ambiguously; the GST engine must select the right components based on seller registration and place of supply.
7. Stock reservation items must refer to inventory levels in the same location as the reservation.
8. Reservation quantity totals must reconcile exactly with `InventoryLevel.reservedQuantity`.
9. Inventory updates, reservation creation/release/commit and order state transitions must be transaction-safe.
10. Payment webhooks must be authenticated and idempotently processed; payment success after reservation expiry must reacquire stock or enter refund exception handling.
11. Zero-total orders must follow a no-payment confirmation path; do not create a zero-value `PaymentAttempt` because payment attempts require a positive amount.
12. Coupon/promotion usage limits must be checked and consumed atomically.
13. Quotation acceptance/conversion must happen only once and only before expiry.
14. Return quantities across all requests must not exceed the originally purchased and not-yet-returned quantity.
15. Refund totals must not exceed the captured amount less prior successful refunds.
16. Shipment quantities must not exceed the order-item quantities and must use the shipment's fulfillment location.
17. Category hierarchy must be checked for cycles beyond the self-parent database check.
18. Invoice numbering must be generated transactionally and uniquely by the configured financial-year sequence.
19. GST rates and HSN classifications must be verified by a qualified accountant before production use.
20. Audit logs must redact credentials, session tokens, payment secrets and unnecessary personal data.

## 4. Prisma version and config

The dependency fragment targets Prisma ORM 7.10.1. Prisma's official release-status page identifies Prisma ORM 8 as a release candidate and instructs Prisma 7 projects to remain explicitly pinned to the Prisma 7 CLI. Use the local project CLI or invoke `npx prisma@7`, not an unpinned latest CLI. See the official release status: https://www.prisma.io/docs/orm/release-status.

The Prisma 7.10+ config file in this package is named `prisma7.config.ts` to distinguish it from the Prisma 8 config format. Prisma's docs say the 7.10+ CLI discovers this filename.

## 5. Runtime validation still pending

This environment did not complete an npm registry install or execute Prisma CLI, so no claim is made that `prisma validate`, client generation, migrations, or SQL execution have passed.

Run these from `apps/api` in the real project:

```bash
npm install @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1 pg dotenv
npm install --save-dev prisma@7.10.1 @types/pg

# Ensure DATABASE_URL exists in apps/api/.env first.
npx prisma@7.10.1 format --schema prisma/schema.prisma
npx prisma@7.10.1 validate --schema prisma/schema.prisma
npx prisma@7.10.1 generate --schema prisma/schema.prisma
```

Only after Prisma validation succeeds and a local PostgreSQL database is configured:

```bash
npx prisma@7.10.1 migrate dev --name init
```

Then apply `database/post_migration_hardening.sql` as the next committed migration. Do not point `migrate dev` at a production database, and do not accept any request to reset a database that contains data without a separate backup and explicit approval.

## 6. Overall assessment

**Logical design:** Suitable as a strong development baseline after the v1.1 corrections.  
**Static structural review:** Passed the checks listed above.  
**Prisma parser validation:** Pending.  
**PostgreSQL migration execution:** Pending.  
**Production readiness:** Not yet; requires live tests, security review, GST/accounting review, and operational workflows.
