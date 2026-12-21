import assert from 'node:assert/strict';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import type { Member } from '@shree/contracts';
import { PartialSweep } from '../src/batch.js';
import type { Database } from '../src/database.js';
import type { Checkout } from '../src/modules/checkout.js';
import { Payments } from '../src/modules/payments.js';
import { Quotes } from '../src/modules/quotes.js';
import type { SettlementPolicy } from '../src/modules/tax.js';
import { checkBalance } from '../src/modules/inventory.js';

export async function exerciseBacklog(
  db: Database,
  operator: pg.Client,
  checkout: Checkout,
  staff: Member,
  policy: SettlementPolicy,
  requestId: string,
  diagnostics: () => Promise<{ reservations: { due: number }; quotations: { due: number } }>,
) {
  const source = await db.quotationRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: { items: true },
  });
  const { customerId, addressId } = source;
  assert.ok(addressId);
  assert.equal(source.items.length, 1);
  const {
    variantId,
    salesUnitId,
    productNameSnapshot,
    skuSnapshot,
    sellingUnitCodeSnapshot,
    baseUnitsPerSellingUnitSnapshot,
  } = source.items[0];
  const svc = new Quotes(db, checkout);
  const orders: string[] = [],
    quotes: string[] = [];
  const level = await db.inventoryLevel.findFirstOrThrow({ where: { variantId } });
  const baseline = await diagnostics();
  // Build actual issued quotes and convert half to stock-backed pending orders.
  for (let i = 0; i < 102; i++) {
    const row = await db.quotationRequest.create({
      data: {
        customerId,
        addressId,
        requestNumber: 'RFQ-' + randomUUID(),
        items: {
          create: {
            variantId,
            salesUnitId,
            productNameSnapshot,
            skuSnapshot,
            sellingUnitCodeSnapshot,
            baseUnitsPerSellingUnitSnapshot,
            requestedQuantity: '1',
          },
        },
      },
    });
    const offer = await svc.issue(
      staff,
      {
        requestId: row.id,
        addressId,
        prices: [{ unitId: salesUnitId, unitPrice: '0.07' }],
        validUntil: new Date(Date.now() + 3600000),
        terms: 'Synthetic backlog',
      },
      policy,
    );
    if (i < 51) orders.push(await svc.accept(customerId, offer.id, addressId, policy));
    else quotes.push(offer.id);
  }
  await operator.query(
    "UPDATE stock_reservations SET expires_at=now()-interval '1 day'-CASE WHEN order_id=$2 THEN interval '1 hour' ELSE interval '0' END WHERE order_id=ANY($1::uuid[])",
    [orders, orders[0]],
  );
  await operator.query(
    "UPDATE quotations SET created_at=now()-interval '2 days',sent_at=now()-interval '2 days',valid_until=now()-interval '1 day'-CASE WHEN id=$2 THEN interval '1 hour' ELSE interval '0' END WHERE id=ANY($1::uuid[])",
    [quotes, quotes[0]],
  );
  let fault = true;
  // Only these test-owned rows are visible to each sweep. Inject failure on
  // the last audit write, after mutation, to exercise PostgreSQL rollback.
  const isolated = db.$extends({
    query: {
      stockReservation: {
        findMany({ args, query }) {
          args.where = { ...args.where, orderId: { in: orders } };
          return query(args);
        },
      },
      quotation: {
        findMany({ args, query }) {
          args.where = { ...args.where, id: { in: quotes } };
          return query(args);
        },
      },
      auditLog: {
        create({ args, query }) {
          if (fault && (args.data.entityId === orders[0] || args.data.entityId === quotes[0]))
            throw Error('synthetic interrupted audit');
          return query(args);
        },
      },
    },
  }) as unknown as Database;
  const exercise = async (workers: { sweep: () => Promise<number> }[]) => {
    const run = async () => {
      const results = await Promise.allSettled(workers.map((w) => w.sweep()));
      return results
        .map((result) => {
          if (result.status === 'fulfilled') return result.value;
          assert.ok(result.reason instanceof PartialSweep);
          assert.equal(result.reason.failed, 1);
          return result.reason.completed;
        })
        .reduce((a, b) => a + b, 0);
    };
    assert.equal((await run()) + (await run()), 50);
    return run;
  };
  const release = await exercise([new Payments(isolated), new Payments(isolated)]);
  const expire = await exercise([new Quotes(isolated, checkout), new Quotes(isolated, checkout)]);
  const held = await diagnostics();
  assert.equal(held.reservations.due, baseline.reservations.due + 1);
  assert.equal(held.quotations.due, baseline.quotations.due + 1);
  assert.equal(
    (
      await db.inventoryLevel.findUniqueOrThrow({ where: { id: level.id } })
    ).reservedQuantity.toFixed(),
    '1',
  );
  assert.equal(await db.quotation.count({ where: { id: quotes[0], status: 'SENT' } }), 1);
  fault = false;
  assert.equal(await release(), 1);
  assert.equal(await expire(), 1);
  assert.equal((await release()) + (await expire()), 0);
  const rows = await db.stockReservation.findMany({
    where: { orderId: { in: orders }, status: 'EXPIRED' },
  });
  assert.equal(rows.length, 51);
  const events = await db.inventoryTransaction.findMany({
    where: { transactionType: 'RESERVATION_RELEASE', referenceId: { in: rows.map((r) => r.id) } },
  });
  assert.equal(events.length, 51);
  assert.equal(new Set(events.map((r) => r.referenceId)).size, 51);
  const history = await db.quotationStatusHistory.findMany({
    where: { quotationId: { in: quotes }, newStatus: 'EXPIRED' },
  });
  assert.equal(history.length, 51);
  assert.equal(new Set(history.map((r) => r.quotationId)).size, 51);
  assert.equal(
    (
      await db.inventoryLevel.findUniqueOrThrow({ where: { id: level.id } })
    ).reservedQuantity.toFixed(),
    '0',
  );
  assert.ok(await checkBalance(db, level.id));
}
