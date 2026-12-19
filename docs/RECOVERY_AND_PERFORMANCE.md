# Local financial recovery and latency evidence

## Reproduce on the synthetic test installation

With Node 24.19.0, npm 11.17.0 and Docker Desktop on Windows, run the [setup](SETUP.md) through integration. Stop test connections. Only use the local synthetic test DB. Use PowerShell from the root.

```powershell
npm run db:financial-drill
npm run measure
```

Executed both entry points directly after npm run api with `node database/local.mjs financial-drill` and `node --import ./database/test-env.mjs database/measure.mjs`. The scripts compile first when run via npm. Do not run during integration or Playwright. A busy test database should stop the clone. No automatic cleanup. Each attempt leaves two new local databases plus a sensitive custom-format dump under ignored .local. Keep all three private. The retained dev-only db:restore-test is a separate check.

## 19 December 2026 · PASS

The test suite created the commerce graph. database/financial-drill.mjs creates a new source from shree_hardware_test, inserts one clearly marked terminal failure on a cancelled synthetic order if absent and uses pg_dump -Fc. A second new database receives pg_restore in one transaction. The local operator revokes PUBLIC access before opening connections. No application role has direct CONNECT. Never point the normal API at either copy.

First attempt restored successfully but the plan probe failed with 42501 when the migrator tried to assume the runtime role. Fixed the harness by using a local operator transaction with scoped roles, leaving role membership unchanged. Repeated after tightening grants. Latest measured backup including local file write took **949 ms**, **2,364,674 bytes** compressed. Restore excluding database creation took **1,051 ms**.

| Matched area | Restored counts |
|---|---|
| Schema | 12 finished migration names, 81 public tables including history |
| Accounts | 332 users, 131 addresses, 87 wholesale applications and 87 accounts |
| Goods | 133 products, 142 variants, 198 selling units, 281 retail and 145 wholesale prices |
| Trade | 143 requests, 178 quotations, 435 quotation history rows |
| Orders | 349 orders, 374 items, 349 address snapshots, 29 coupon redemptions |
| Stock | 142 levels, 349 reservations, 349 reservation items, 1,000 movements |
| Finance | 309 attempts, 127 transactions, 460 webhook events, 40 invoices, 49 invoice items |
| After sales | 132 returns and 132 refund records across statuses |
| Operations | 23,779 notifications, 2,177 outbox entries, 5,214 audit events, 37 proposals, 11 reviews |

All table counts and deterministic whole-table row fingerprints matched. Fingerprints are accidental-difference checks only. No unvalidated constraints or failed business probes on source or restore. Checked order lines plus delivery and taxes, order totals, attempts against orders, successful captures **INR 9,941.46**, successful refunds **INR 7,652.64**, held ceilings, active reservation sums and bounds, invoice totals, party snapshots and lines, quotation links and owner, reviewer independence and return-line order identity. Foreign keys were recreated and validated on restore. These probes do not independently recalculate every historical tax, rebuild opening inventory or recover proof keys.

A separate single-connection Prisma reader asserts shree_test and read-only mode before invoking Checkout.detail with the customer ID and Reporting.metrics for the invoice order day. No listener, staff session or HTTP recovery exercise. This tests application service reads only. No off-host transfer, PITR, key recovery or production rehearsal. Proposed objectives for owner review are at most 15 minutes of lost writes and 4 hours to restore service. Before staging, arrange encrypted off-host backups, continuous WAL archiving, separate key escrow, retention approval, restore access logs and timed recovery on a clean host. Reconcile provider events and financial holds before resuming workers or accepting orders.

## Measurements, independent from restore acceptance

database/plans.mjs adds 3,000 product and SKU rows with 300 extra category mappings only in a rolled-back transaction on the recovered copy. Under shree_test, EXPLAIN ANALYZE with buffers measured the following representative SQL shapes. These are simplified probes, excluding ORM hydration. Latest 3,133 products and 3,142 variants gave 0.653 ms active listing, 0.951 ms substring SKU, 0.305 ms customer anti-join, 0.053 ms order list and 0.504 ms outbox. Listing and SKU used sequential scans. Orders used an index and incremental sort. The outbox used a bitmap index scan. Earlier 325-order probe measured category 0.323 ms, product text 0.914, owner history 0.047, movement sort 0.214, failed-event join 0.238, applications 0.042, quotes 0.053, report aggregate 0.119, coupon groups 0.038 and empty expiry 0.020. No speculative index.

database/measure.mjs starts Nest on a random loopback port against the ordinary test fixtures, registers a synthetic test user, grants test ADMIN and removes that grant in finally. No generated scale rows here. 133 products, 333 users, 349 orders, 460 events and 23,780 messages. One warm-up then 20 HTTP reads per endpoint per concurrency, nearest-rank p50/p95 in ms including client JSON decode. Bytes cover the largest parsed data serialized back to JSON, excluding envelope and headers.

| GET under /api/v1 | Bytes | Serial | Four simultaneous |
|---|---:|---:|---:|
| products | 7758 | 66.8 / 87.9 | 71.1 / 127.5 |
| products?q=fixture | 7758 | 69.8 / 96.2 | 64.5 / 93.6 |
| admin/customers | 2872 | 34.1 / 52.7 | 35.6 / 45.3 |
| admin/order-history | 7739 | 30.6 / 43.2 | 37.3 / 41.9 |
| admin/inventory/movements | 8272 | 38.1 / 50.9 | 39.4 / 59.5 |
| admin/payments/review | 6584 | 35.2 / 67.2 | 40 / 66 |
| admin/wholesale/applications | 25 | 30.6 / 43.1 | 34.3 / 53.2 |
| admin/rfqs | 38599 | 35.4 / 52.9 | 53.9 / 75.7 |
| admin/reports/activity | 1698 | 102.2 / 112.5 | 93.4 / 107.2 |
| admin/promotions | 9857 | 35.9 / 48.4 | 36.3 / 45.1 |
| admin/notifications | 25 | 29.4 / 42.5 | 31 / 38.4 |
| admin/diagnostics | 463 | 49.3 / 61.1 | 45.6 / 91.1 |

The application and staff notification filters returned empty pages. Repeat with populated queues before capacity decisions. Profile joined catalogue hydration and the multiple aggregate reads in the activity transaction before optimizing. Test RFQs with deep revisions and cart merge with many lines. Keep the existing request-scoped session cache, disabled workspace prefetch, 10-connection limit and serialized transaction access. This sample does not measure sustained throughput, device rendering or production latency.
