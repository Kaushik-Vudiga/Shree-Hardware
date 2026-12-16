# Hardware E-commerce Platform — Database Design v1.1 (Reviewed Draft)

This folder contains the first implementation-ready database deliverable for the hardware and home-improvement e-commerce platform.

## Contents

```text
hardware_platform_database_v1_0/
├── README.md
├── DATABASE_REVIEW_REPORT.md
├── ANTIGRAVITY_VALIDATION_PROMPT.md
├── apps/
│   └── api/
│       ├── .env.example
│       ├── package.dependencies.json
│       ├── prisma7.config.ts
│       └── prisma/
│           └── schema.prisma
└── database/
    ├── post_migration_hardening.sql
    └── reference_seed.sql
```

## 1. ORM version decision

The schema targets **Prisma ORM 7.x**, the stable major line, rather than Prisma ORM 8 release candidates. Pin both `prisma` and `@prisma/client` to major version 7. Do not use an unpinned `npm install prisma` command: the package tag can move as Prisma releases new major versions.

This package targets Prisma ORM 7.10.1. Prisma 7.10+ can discover `prisma7.config.ts`; this filename is used to avoid confusion with the Prisma 8 config format. Prisma 7 requires an explicit generated-client output path and a PostgreSQL driver adapter at runtime.

## 2. Install the database dependencies

Run these commands from `apps/api` in the eventual NestJS backend project:

```bash
npm install @prisma/client@7 @prisma/adapter-pg@7 pg dotenv
npm install --save-dev prisma@7
```

The backend package should use ESM (`"type": "module"`) and a Node.js version supported by the chosen NestJS and Prisma releases.

Copy `.env.example` to `.env` and replace the local PostgreSQL credentials:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/hardware_store?schema=public"
```

Never commit `.env` or production credentials.

## 3. Prisma commands

From `apps/api`:

```bash
npx prisma format
npx prisma validate
npx prisma migrate dev --name init
npx prisma generate
```

`prisma7.config.ts` loads `DATABASE_URL` from the environment. The initial migration creates the tables, enums, foreign keys, indexes and unique constraints expressed in `schema.prisma`.

## 4. Apply PostgreSQL hardening constraints

Some production safeguards are more expressive in PostgreSQL SQL than in Prisma Schema Language. The companion file `database/post_migration_hardening.sql` contains additional `CHECK` constraints and partial unique indexes.

After the baseline `init` migration has been created:

1. Create a new migration directory under `apps/api/prisma/migrations` with a timestamp later than the `init` migration, named `<timestamp-after-init>_database_hardening`.
2. Copy the contents of `database/post_migration_hardening.sql` into that new directory as `migration.sql`.
3. Run `npx prisma migrate dev` in development.
4. Commit both migration directories. Production deployments should apply committed migrations with `npx prisma migrate deploy`.

Do not apply the hardening SQL before Prisma has created the corresponding tables.

## 5. Seed reference data

After the baseline and hardening migrations, review and run `database/reference_seed.sql` in the development database.

It seeds:

- `CUSTOMER_RETAIL`, `CUSTOMER_WHOLESALE` and `ADMIN` roles;
- a starter permission catalogue and administrator permission mapping;
- common units of measure for hardware products;
- the initial `ONLINE_FULFILLMENT` inventory location.

The seed deliberately does **not** create an administrator user or automatically assign an admin role to a public registration. Provision the first administrator through a controlled, audited operational process.

Tax categories and GST rates are not seeded with assumed rates. They must be configured and verified for the actual products and business registration before live sales.

## 6. NestJS Prisma service setup

Prisma 7 requires the PostgreSQL adapter when instantiating the client. The service should create one long-lived client instance for the NestJS application and share it through dependency injection.

Example:

```ts
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not configured');
    }

    const adapter = new PrismaPg({ connectionString });
    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
```

Adjust the import path only if the generated output location changes. Register `PrismaService` in a shared/global `PrismaModule`; do not instantiate one Prisma client per feature module.

## 7. Data-model rules

### Product and SKU

- `Product` is the catalogue item shown to customers.
- `ProductVariant` is the independently purchasable SKU.
- Inventory and pricing attach to a `ProductVariant` / `VariantSalesUnit`, not directly to the parent product.
- A product without selectable options still receives one default variant/SKU. The SQL hardening migration guarantees at most one default variant per product; the catalogue service must require a default SKU before publishing a product.

### Units and conversion

- Each SKU has a base inventory unit (`ProductVariant.baseUomId`).
- Each SKU can be sold in one or more configured selling units (`VariantSalesUnit`).
- `baseUnitsPerSellingUnit` converts the selling quantity into the base inventory quantity.
- Inventory quantities are always stored in the SKU's base unit.
- The catalogue service must validate that the base and selling units have compatible dimensions.
- Conversion factors and unit codes are copied into order and quotation snapshots so historical documents do not change if catalogue setup changes later.

### Pricing and taxes

- Retail prices and wholesale price tiers are separate records.
- Wholesale tier ranges are per SKU selling unit and are evaluated against the quantity of that SKU line, not the entire cart.
- Price validity windows must not overlap for the same selling unit/currency in a way that creates ambiguous prices.
- Tax rates are effective-dated and selected by the tax service using the merchant registration state and place-of-supply rules.
- GST rates and HSN classifications must be configured and reviewed for each relevant product before production.
- Monetary calculations must use decimal arithmetic; do not use JavaScript floating-point values for authoritative totals.

### Inventory and reservations

- `InventoryLevel` stores on-hand and reserved base quantities by location and SKU.
- Available quantity is derived as `onHandQuantity - reservedQuantity`; do not persist a third independently editable available quantity.
- Reservations are per order and fulfillment location, allowing a future order to be split across locations.
- The inventory service must update inventory levels atomically inside database transactions and create corresponding immutable inventory transaction records.
- Reservation expiry and payment confirmation must be coordinated with idempotent payment-webhook processing.

### Orders, payments and documents

- `subtotalAmount` is the pre-discount merchandise subtotal at the selling price basis recorded for the order.
- `discountAmount` is the total applied merchandise discount.
- `taxableAmount` stores the aggregate taxable base for merchandise after discounts.
- `taxAmount` stores total tax, including tax on taxable delivery/handling charges.
- `deliveryAmount` stores the delivery/handling charge before its tax.
- `grandTotal` reconciles as `taxableAmount + taxAmount + deliveryAmount`. Separate order-level charge tax lines record tax applied to delivery/handling.
- `OrderItem.lineTotal` is `taxableAmount + taxAmount` for that merchandise line.


- Checkout requires an authenticated customer in the initial release. Guest users may browse and maintain a guest cart, then merge it into their account after login.
- Orders preserve product, SKU, HSN/tax-category, unit, conversion, quantity, price, discount and tax snapshots.
- The order address is a snapshot; it does not change when the customer's saved address is edited. Invoice charge rows preserve delivery/handling taxable bases and their tax components, so the invoice can reconcile to an order total that includes delivery.
- Payment attempts, provider transactions, webhook events and refunds are separate records. Zero-total orders must bypass the gateway and use an explicit no-payment confirmation path; do not create a zero-value payment attempt.
- Webhook event processing must be idempotent.
- A quotation can have multiple versions. Only one order can be linked to a given accepted quotation.
- Quotations do not reserve inventory; stock is checked and reserved during order conversion/checkout.

## 8. Application-level invariants still required

The SQL hardening migration covers important row-level rules, but some rules span multiple tables or time ranges and must also be enforced by application services and transactional workflows:

1. A selling unit must have the same dimension as its SKU's base unit.
2. A variant attribute value must belong to an attribute defined for that variant's parent product.
3. No overlapping active retail price periods for the same sales unit/currency.
4. No overlapping active wholesale quantity tiers for the same sales unit/currency/effective period.
5. No overlapping tax-rate periods for the same tax category, supply type and component.
6. An order's `salesUnitId` must belong to its `variantId` (also enforced by composite foreign keys in the schema).
7. A stock reservation item must refer to an inventory level at the same location as its parent reservation; the inventory application service must validate this inside the reservation transaction. The SQL hardening migration permits historical expired/released reservation rows but enforces one active reservation per order/location.
8. A customer's return quantity across all requests must not exceed the quantity originally purchased and not already returned.
9. A quotation can be accepted and converted only once, and only while valid.
10. Promotion/coupon limits must be checked and consumed atomically to avoid race conditions.
11. A tax calculation must use the applicable place of supply and the correct GST component set; do not infer tax rates from product names.
12. Product/category hierarchy must not contain cycles beyond the self-parent check in SQL.
13. Inventory updates, reservations, order state changes and payment state changes must be coordinated in transactions; never hold a database transaction open while calling Razorpay or another external API.
14. An invoice must record merchandise lines and separate delivery/handling charge lines. Invoice summary taxable/tax totals must reconcile with those rows.
15. Only one active cart per customer or guest token is allowed; abandoned/expired cart history can remain.
16. Return requests must reference an order belonging to the same customer, and a wholesale account must reference an application submitted by the same user.

Use database transactions, suitable row locks/conditional updates, idempotency keys and, where needed, retry handling for concurrent operations.

See [`database/model_catalog.md`](database/model_catalog.md) for the full module-to-table catalogue.

## 9. Important notes before production

- This is the first physical schema draft for development, not a substitute for a GST/accounting review.
- Have the final tax model, HSN classifications, invoice format and financial-year numbering reviewed by a qualified accountant before production.
- Configure retention, access controls and private object storage for wholesale verification documents.
- Audit sensitive administrative actions and prevent hard deletion of financial/stock history.
- Review database backups, recovery objectives, connection pooling and monitoring before public launch.
- Use `Restrict` for historical business records; archive catalogue entities instead of deleting records referenced by transactions.

## 10. Validation status

The schema has passed a static structural review of model/relation pairing, mapped table coverage, hardening SQL table/column references, and seed reference values. The exact Prisma CLI validation and database migration still need to run in the project Node environment. See `DATABASE_REVIEW_REPORT.md`; do not treat this as migration-ready until the runtime checks pass.
