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


# DB01 / DB02 infrastructure addendum (16 December 2026)
These are the later project environment decisions and proposed operational targets. Preserve the reviewed V1.1 source unchanged under source-material; copy into actual workspace and record any changes.

## Verified user environment
Windows 11 native PowerShell; WSL 3.0.5 default version 2; Docker 29.10.2 and Compose 5.8.1; hello-world passed; PostgreSQL image executable 17.12 (Debian), digest sha256:2c8b5bd9fc09bfde001dd6a6f7cd19294a20be098d555b64c945a1de8a233a49; Git 2.50.0.windows.1; Node 24.19.0; npm 11.17.0; pnpm 12.29.0; DBeaver 26.3.0 opened. No Ubuntu distribution required. No actual project DB, migration or DBeaver connection yet. Recheck tools in agent runtime; do not assume local Docker access in cloud sandbox.

## Infrastructure contract
- PostgreSQL 17, pin verified image digest or compatible patch with reason; Docker Compose Linux containers, persistent named volume, loopback 127.0.0.1:5432 (configurable if occupied), pg_isready health check, UTF-8 and UTC. Never delete existing volumes. Separate dev and test databases/credentials; staging and production managed PostgreSQL later, isolated from dev/test. Use shree_hardware_dev/test/staging/prod names. Test reset only on explicitly identified disposable test DB.
- Roles: shree_db_admin provisioning only, shree_migrator schema owner/migrations, shree_app runtime least privilege, shree_test isolated, optional shree_readonly. Ensure schema/sequence/default privileges and shadow DB strategy; no runtime DDL or superuser. Generate local secrets securely, never commit or print them. Provide .env.example placeholders, gitignore, DATABASE_URL, MIGRATION_DATABASE_URL, TEST_DATABASE_URL and explicit wiring. Prisma 7 PostgreSQL adapter and shared pool, graceful shutdown; proposed max 10 connections per API instance, connect timeout 10s, idle 30s; tune and verify. Production TLS and private/restricted network.
- Validate pinned Prisma CLI/client 7.10.1 baseline against Node and adapter; if unavailable or incompatible document evidence and smallest compatible adjustment. Merge dependency fragment, do not replace package manifest. Copy reviewed schema/config; validate, generate, create baseline migration, review SQL, apply hardening as versioned migration, seed reference data, replay clean database. Never use db push as substitute for migration history. Use migration credentials separately. No production connections.
- Backup/restore scripts with explicit destination checks; test restore to separate disposable DB. Proposed production daily backups, 30-day retention, PITR, encrypted backups, monthly restore test, RPO <=15min and RTO <=2h subject to provider/budget; no claim these targets are met. Monitor connections, query latency, locks, deadlocks, storage, backup and migration status. No Redis/Kubernetes initially.
- DBeaver connection after provisioning: localhost, configured port, shree_hardware_dev, authorized read-only or development role; download JDBC driver if needed. No AI integration. Private wholesale documents need access-controlled storage; provider pending.

## Validation register
Record command, result, evidence and PASS/FAIL/BLOCKED/NOT RUN for: DB-V01 server start; V02 persistence; V03 health; V04 dev connection; V05 test isolation; V06 runtime role; V07 CLI/client match; V08 format; V09 validate; V10 generate; V11 baseline; V12 hardening; V13 seed; V14 FK; V15 uniqueness; V16 negative stock; V17 concurrent reservation; V18 duplicate payment; V19 duplicate quote acceptance; V20 backup/restore; V21 clean replay; V22 denied runtime DDL; V23 secrets excluded; V24 no production testing. V17–19 require domain-level tests as applicable. Review all application invariants in source-material/hardware_platform_database_v1_1/DATABASE_REVIEW_REPORT.md.
