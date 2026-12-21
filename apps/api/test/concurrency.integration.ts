import { fork } from 'node:child_process';
import { once } from 'node:events';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { bootstrap } from '../src/app.js';
import { Database } from '../src/database.js';
import { Checkout } from '../src/modules/checkout.js';
import { Payments } from '../src/modules/payments.js';
import { Dispatch } from '../src/modules/notifications.js';
import { checkBalance } from '../src/modules/inventory.js';
import { D } from '../src/modules/pricing.js';
import type { SettlementPolicy } from '../src/modules/tax.js';
import { client } from './client.js';

function testOperatorUrl() {
  const url = process.env.MIGRATION_DATABASE_URL!.replace(
    '/shree_hardware_dev',
    '/shree_hardware_test',
  );
  assert.match(
    url,
    /^postgresql:\/\/shree_migrator:[a-f0-9]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/,
  );
  return url;
}

async function setupEnv(t: { after: (fn: () => unknown) => void }) {
  const app = await bootstrap();
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const db = app.get(Database);
  const op = new pg.Client({ connectionString: testOperatorUrl() });
  await op.connect();
  const zoneId = randomUUID();
  t.after(async () => {
    await op.query('DELETE FROM delivery_zones WHERE id=$1', [zoneId]);
    await op.end();
  });

  const pin = String(710000 + Math.floor(Math.random() * 80000));
  await op.query(
    'INSERT INTO delivery_zones(id,name,delivery_charge,updated_at) VALUES($1,$2,0.00,now())',
    [zoneId, 'InvTest-' + zoneId.slice(0, 6)],
  );
  await op.query(
    'INSERT INTO delivery_pin_codes(id,delivery_zone_id,pincode) VALUES(gen_random_uuid(),$1,$2)',
    [zoneId, pin],
  );

  const admin = client(base);
  assert.equal((await admin.register()).status, 201);
  const adminId = (await admin.call('me')).data.id;
  await op.query(
    "INSERT INTO user_roles(user_id,role_id,assigned_at) SELECT $1,id,now() FROM roles WHERE name='ADMIN'",
    [adminId],
  );

  const makeBuyer = async () => {
    const b = client(base);
    assert.equal((await b.register()).status, 201);
    const userId = (await b.call('me')).data.id;
    const addrId = (
      await b.call('addresses', {
        recipientName: 'Buyer',
        phone: '9000000011',
        addressLine1: '10 Stock Road',
        city: 'Hyderabad',
        state: 'Telangana',
        stateCode: 'TS',
        pincode: pin,
      })
    ).data.id;
    return { c: b, userId, addrId };
  };

  const makeProduct = async (stock: string, withPack = false) => {
    const slug = 'inv-' + randomUUID().slice(0, 12);
    const cat = (await admin.call('admin/categories', { name: slug, slug })).data;
    const sku = 'INV-' + randomUUID().slice(0, 10);
    const units = withPack
      ? [
          { code: 'PCS', factor: '1', price: '10.00' },
          { code: 'PACK', factor: '4', price: '38.00' },
        ]
      : [{ code: 'PCS', factor: '1', price: '10.00' }];
    const res = await admin.call('admin/products', {
      name: 'Inv Item ' + sku,
      slug,
      description: 'Synthetic concurrency fixture',
      categoryId: cat.id,
      variants: [{ sku, label: 'Std', base: 'PCS', units }],
    });
    assert.equal(res.status, 201);
    const prod = (await admin.call('products/' + slug)).data;
    const variantId = prod.variants[0].id;
    const pcsUnitId = prod.variants[0].units.find((u: { code: string }) => u.code === 'PCS').id;
    const packUnitId = withPack
      ? prod.variants[0].units.find((u: { code: string }) => u.code === 'PACK').id
      : null;
    if (stock !== '0') {
      assert.equal(
        (
          await admin.call('admin/inventory/adjustments', {
            operationId: randomUUID(),
            variantId,
            delta: stock,
            reason: 'Opening synthetic stock',
          })
        ).status,
        201,
      );
    }
    const level = await db.inventoryLevel.findFirstOrThrow({ where: { variantId } });
    return { variantId, levelId: level.id, pcsUnitId, packUnitId };
  };

  const policy: SettlementPolicy = {
    holdMinutes: 30,
    deliveryFee: () => '0.00',
    rates: () => [{ componentType: 'IGST', rate: '0.00' }],
  };

  const assertReconciled = async (variantId: string, levelId: string) => {
    const level = await db.inventoryLevel.findUniqueOrThrow({ where: { id: levelId } });
    const txns = await db.inventoryTransaction.findMany({ where: { variantId } });
    const onHandSum = txns.reduce((s, x) => s.plus(x.onHandDelta.toString()), new D(0));
    const reservedSum = txns.reduce((s, x) => s.plus(x.reservedDelta.toString()), new D(0));
    assert.equal(onHandSum.toFixed(), level.onHandQuantity.toFixed());
    assert.equal(reservedSum.toFixed(), level.reservedQuantity.toFixed());
    assert.ok(await checkBalance(db, levelId));
  };

  return { app, base, db, op, admin, makeBuyer, makeProduct, policy, assertReconciled };
}

test(
  'concurrent mixed-unit purchases and manual adjustments never oversell and reconcile movements',
  { timeout: 60000 },
  async (t) => {
    const { app, db, admin, makeBuyer, makeProduct, policy, assertReconciled } =
      await setupEnv(t);
    const checkout = app.get(Checkout);
    const item = await makeProduct('10', true);
    const item2 = await makeProduct('5', false);

    // 6 buyers race for 1 PACK (4 base units each) against 10 on-hand.
    // Under SERIALIZABLE isolation, serialization retries may reject more than 4 in the burst,
    // but it must NEVER oversell (>2). Retrying rejected buyers fills the exact capacity of 2.
    const packBuyers = await Promise.all(Array.from({ length: 6 }, () => makeBuyer()));
    const packPreviews = await Promise.all(
      packBuyers.map(async (b) => {
        assert.equal(
          (await b.c.call('cart/items', { unitId: item.packUnitId, quantity: '1' })).status,
          201,
        );
        return checkout.preview(b.userId, b.addrId, policy);
      }),
    );
    const packResults = await Promise.allSettled(
      packBuyers.map((b, i) =>
        checkout.place(
          b.userId,
          { addressId: b.addrId, digest: packPreviews[i].digest!, submissionKey: randomUUID() },
          policy,
        ),
      ),
    );
    let packWon = packResults.filter((r) => r.status === 'fulfilled').length;
    assert.ok(packWon >= 1 && packWon <= 2, 'Expected 1..2 pack wins in burst, got ' + packWon);
    for (let i = 0; i < packBuyers.length; i++) {
      if (packResults[i].status === 'rejected') {
        const b = packBuyers[i];
        try {
          const fresh = await checkout.preview(b.userId, b.addrId, policy);
          if (fresh.digest) {
            await checkout.place(
              b.userId,
              { addressId: b.addrId, digest: fresh.digest, submissionKey: randomUUID() },
              policy,
            );
            packWon++;
          }
        } catch {
          /* Expected conflict once remaining stock < 4. */
        }
      }
    }
    assert.equal(packWon, 2);
    await assertReconciled(item.variantId, item.levelId);

    // Reuse 5 authenticated packBuyers (avoiding AuthController's 8/min per-IP register throttle).
    // 5 buyers race for 1 PCS each against 2 remaining -> never oversells (>2), exact 2 after retry.
    const pcsBuyers = packBuyers.slice(0, 5);
    const pcsPreviews = await Promise.all(
      pcsBuyers.map(async (b) => {
        await b.c.call('cart', {}, 'DELETE').catch(() => {});
        assert.equal(
          (await b.c.call('cart/items', { unitId: item.pcsUnitId, quantity: '1' })).status,
          201,
        );
        return checkout.preview(b.userId, b.addrId, policy);
      }),
    );
    const pcsResults = await Promise.allSettled(
      pcsBuyers.map((b, i) =>
        checkout.place(
          b.userId,
          { addressId: b.addrId, digest: pcsPreviews[i].digest!, submissionKey: randomUUID() },
          policy,
        ),
      ),
    );
    let pcsWon = pcsResults.filter((r) => r.status === 'fulfilled').length;
    assert.ok(pcsWon >= 1 && pcsWon <= 2, 'Expected 1..2 pcs wins in burst, got ' + pcsWon);
    for (let i = 0; i < pcsBuyers.length; i++) {
      if (pcsResults[i].status === 'rejected') {
        const b = pcsBuyers[i];
        try {
          const fresh = await checkout.preview(b.userId, b.addrId, policy);
          if (fresh.digest) {
            await checkout.place(
              b.userId,
              { addressId: b.addrId, digest: fresh.digest, submissionKey: randomUUID() },
              policy,
            );
            pcsWon++;
          }
        } catch {
          /* Expected conflict once remaining stock == 0. */
        }
      }
    }
    assert.equal(pcsWon, 2);
    const fullLevel = await db.inventoryLevel.findUniqueOrThrow({ where: { id: item.levelId } });
    assert.equal(fullLevel.onHandQuantity.toFixed(), '10');
    assert.equal(fullLevel.reservedQuantity.toFixed(), '10');

    // Negative adjustment denied when all stock is reserved; positive succeeds.
    assert.equal(
      (
        await admin.call('admin/inventory/adjustments', {
          operationId: randomUUID(),
          variantId: item.variantId,
          delta: '-1',
          reason: 'Should fail reserved bound',
        })
      ).status,
      409,
    );

    // Same operationId raced on two DIFFERENT variants -> strictly 1 succeeds (stock_adjustment_once).
    const sharedOpId = randomUUID();
    const adjRace = await Promise.all([
      admin.call('admin/inventory/adjustments', {
        operationId: sharedOpId,
        variantId: item.variantId,
        delta: '5',
        reason: 'Cross-variant key race',
      }),
      admin.call('admin/inventory/adjustments', {
        operationId: sharedOpId,
        variantId: item2.variantId,
        delta: '5',
        reason: 'Cross-variant key race',
      }),
    ]);
    assert.deepEqual(adjRace.map((r) => r.status).sort(), [201, 409]);

    // Same operationId replayed on the winning variant returns the identical movement ID.
    const winningVariant = adjRace[0].status === 201 ? item.variantId : item2.variantId;
    const replay = await admin.call('admin/inventory/adjustments', {
      operationId: sharedOpId,
      variantId: winningVariant,
      delta: '5',
      reason: 'Cross-variant key race',
    });
    assert.equal(replay.status, 201);
    assert.equal(replay.data.id, adjRace.find((r) => r.status === 201)!.data.id);

    await assertReconciled(item.variantId, item.levelId);
    await assertReconciled(item2.variantId, item2.levelId);
  },
);

test(
  'cancel vs expire vs late capture races release or commit stock strictly once',
  { timeout: 60000 },
  async (t) => {
    const { app, db, op, makeBuyer, makeProduct, policy, assertReconciled } = await setupEnv(t);
    const checkout = app.get(Checkout);
    const payments = app.get(Payments);
    const secret = randomBytes(32).toString('hex');

    const placeOne = async (skuItem: { pcsUnitId: string }) => {
      const b = await makeBuyer();
      assert.equal(
        (await b.c.call('cart/items', { unitId: skuItem.pcsUnitId, quantity: '1' })).status,
        201,
      );
      const preview = await checkout.preview(b.userId, b.addrId, policy);
      const orderId = await checkout.place(
        b.userId,
        { addressId: b.addrId, digest: preview.digest!, submissionKey: randomUUID() },
        policy,
      );
      return { buyer: b, orderId };
    };

    const item = await makeProduct('5', false);

    // Scenario A: cancel vs expire race on an overdue reservation -> strictly 1 release.
    const a = await placeOne(item);
    await op.query("UPDATE stock_reservations SET expires_at=now()-interval '5 minutes' WHERE order_id=$1", [
      a.orderId,
    ]);
    await Promise.allSettled([checkout.cancel(a.buyer.userId, a.orderId), payments.expire(a.orderId)]);
    const resA = await db.stockReservation.findFirstOrThrow({ where: { orderId: a.orderId } });
    assert.equal(resA.status, 'EXPIRED');
    assert.equal(
      await db.inventoryTransaction.count({
        where: { referenceId: resA.id, transactionType: 'RESERVATION_RELEASE' },
      }),
      1,
    );
    assert.equal(await payments.expire(a.orderId), false);
    assert.equal((await db.order.findUniqueOrThrow({ where: { id: a.orderId } })).status, 'CANCELLED');

    // Scenario B: two concurrent expire calls on the same expired order -> strictly 1 release.
    const b = await placeOne(item);
    await op.query("UPDATE stock_reservations SET expires_at=now()-interval '5 minutes' WHERE order_id=$1", [
      b.orderId,
    ]);
    const expRace = await Promise.all([payments.expire(b.orderId), payments.expire(b.orderId)]);
    assert.deepEqual(expRace.sort(), [false, true]);
    const resB = await db.stockReservation.findFirstOrThrow({ where: { orderId: b.orderId } });
    assert.equal(
      await db.inventoryTransaction.count({
        where: { referenceId: resB.id, transactionType: 'RESERVATION_RELEASE' },
      }),
      1,
    );

    // Scenario C: cancel vs signed payment capture race -> strictly one terminal outcome.
    const c = await placeOne(item);
    const po = 'order_race_' + randomUUID().slice(0, 8);
    await db.paymentAttempt.update({
      where: { idempotencyKey: c.orderId },
      data: { status: 'PENDING', providerOrderId: po },
    });
    const raw = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_race_' + randomUUID().slice(0, 8),
              order_id: po,
              amount: 1000,
              currency: 'INR',
              status: 'captured',
              captured: true,
            },
          },
        },
      }),
    );
    const sig = createHmac('sha256', secret).update(raw).digest('hex');
    await Promise.allSettled([
      checkout.cancel(c.buyer.userId, c.orderId),
      payments.receive(raw, sig, 'evt_' + randomUUID().slice(0, 8), secret),
    ]);
    const orderC = await db.order.findUniqueOrThrow({ where: { id: c.orderId } });
    const resC = await db.stockReservation.findFirstOrThrow({ where: { orderId: c.orderId } });
    const capturesC = await db.paymentTransaction.count({
      where: { paymentAttempt: { orderId: c.orderId }, transactionType: 'CAPTURE' },
    });
    const releasesC = await db.inventoryTransaction.count({
      where: { referenceId: resC.id, transactionType: 'RESERVATION_RELEASE' },
    });
    const commitsC = await db.inventoryTransaction.count({
      where: { referenceId: resC.id, transactionType: 'RESERVATION_COMMIT' },
    });
    assert.equal(releasesC + commitsC, 1);
    if (orderC.status === 'CONFIRMED') {
      assert.equal(orderC.paymentStatus, 'PAID');
      assert.equal(resC.status, 'COMMITTED');
      assert.equal(capturesC, 1);
      assert.equal(commitsC, 1);
    } else {
      assert.equal(orderC.status, 'CANCELLED');
      assert.equal(capturesC, 0);
      assert.equal(releasesC, 1);
    }

    // Scenario D: multi-SKU atomic rollback (SKU 1 has stock, SKU 2 is empty).
    const okSku = await makeProduct('3', false);
    const emptySku = await makeProduct('0', false);
    const d = await makeBuyer();
    assert.equal(
      (await d.c.call('cart/items', { unitId: okSku.pcsUnitId, quantity: '2' })).status,
      201,
    );
    // Add emptySku directly to cart item (cart/items add rejects out-of-stock) to test checkout rollback.
    const cart = await db.cart.findFirstOrThrow({ where: { userId: d.userId, status: 'ACTIVE' } });
    await db.cartItem.create({
      data: { cartId: cart.id, salesUnitId: emptySku.pcsUnitId, quantity: '1' },
    });
    await assert.rejects(() => checkout.preview(d.userId, d.addrId, policy));
    assert.equal(
      await db.inventoryTransaction.count({
        where: { variantId: okSku.variantId, transactionType: 'RESERVATION' },
      }),
      0,
    );

    await assertReconciled(item.variantId, item.levelId);
    await assertReconciled(okSku.variantId, okSku.levelId);
  },
);

test(
  'multi-process outbox exclusion, stale-worker fencing, retry exhaustion, and diagnostics visibility',
  { timeout: 60000 },
  async (t) => {
    const app = await bootstrap();
    t.after(() => app.close());
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const db = app.get(Database);
    const op = new pg.Client({ connectionString: testOperatorUrl() });
    await op.connect();
    t.after(() => op.end());

    const opsUser = client(base);
    assert.equal((await opsUser.register()).status, 201);
    const opsUserId = (await opsUser.call('me')).data.id;
    const opsRole = randomUUID();
    await op.query('INSERT INTO roles(id,name) VALUES($1,$2)', [
      opsRole,
      'OPS_S3_' + opsRole.slice(0, 8),
    ]);
    await op.query(
      "INSERT INTO role_permissions(role_id,permission_id) SELECT $1,id FROM permissions WHERE key='operations.read'",
      [opsRole],
    );
    await op.query('INSERT INTO user_roles(user_id,role_id,assigned_at) VALUES($1,$2,now())', [
      opsUserId,
      opsRole,
    ]);

    const diagBefore = (await opsUser.call('admin/diagnostics')).data;
    assert.equal(diagBefore.outbox.external, false);

    const makeJob = async (attemptCount = 0) => {
      const eventType = 'test.slice3';
      const notice = await db.notification.create({
        data: {
          userId: opsUserId,
          channel: 'IN_APP',
          templateKey: eventType,
          body: 'Synthetic worker test',
        },
      });
      const key = eventType + '.' + notice.id;
      await db.notificationOutbox.create({
        data: {
          idempotencyKey: key,
          eventType,
          aggregateId: notice.id,
          aggregateType: 'test',
          payload: { noticeId: notice.id },
          attemptCount,
        },
      });
      return key;
    };

    const spawnWorker = (mode: string, key: string) =>
      fork(new URL('./worker-child.js', import.meta.url), [mode, key], {
        execArgv: [],
        env: {
          NODE_ENV: 'test',
          TEST_DATABASE_URL: process.env.TEST_DATABASE_URL,
          SystemRoot: process.env.SystemRoot,
          PATH: process.env.PATH,
        },
        timeout: 25000,
      });

    const runToExit = async (mode: string, key: string) => {
      const child = spawnWorker(mode, key);
      const messages: { state: string; calls: number; outcome: string }[] = [];
      child.on('message', (m) => messages.push(m as { state: string; calls: number; outcome: string }));
      const [code] = await once(child, 'exit');
      assert.equal(code, 0);
      return messages.at(-1)!;
    };

    // 1. Two separate OS processes race for the same job -> strictly 1 sends & processes.
    const raceKey = await makeJob();
    const [w1, w2] = await Promise.all([runToExit('accept', raceKey), runToExit('accept', raceKey)]);
    assert.equal(w1.calls + w2.calls, 1);
    assert.deepEqual([w1.outcome, w2.outcome].sort(), ['PROCESSED', 'SKIPPED']);

    // 2. Stale-worker fencing: Worker A stalls on attempt 1, lease expires, Worker C completes attempt 2,
    //    then Worker A unblocks and is fenced ('SKIPPED') without overwriting Worker C's state.
    const staleKey = await makeJob();
    const workerA = spawnWorker('hold', staleKey);
    const [claimed] = (await once(workerA, 'message')) as [{ state: string; key: string }];
    assert.equal(claimed.state, 'claimed');

    // Before lease expiry, another worker must skip.
    const early = await runToExit('accept', staleKey);
    assert.equal(early.outcome, 'SKIPPED');
    assert.equal(early.calls, 0);

    // Expire lease in DB (no reset), Worker C takes attempt 2 and commits PROCESSED.
    await db.notificationOutbox.update({
      where: { idempotencyKey: staleKey },
      data: { availableAt: new Date(0) },
    });
    const workerC = await runToExit('accept', staleKey);
    assert.equal(workerC.outcome, 'PROCESSED');
    assert.equal(workerC.calls, 1);

    // Unblock stale Worker A -> must return SKIPPED and leave attemptCount=2, PROCESSED intact.
    workerA.send('finish');
    const [staleDone] = (await once(workerA, 'message')) as [{ state: string; outcome: string }];
    await once(workerA, 'exit');
    assert.equal(staleDone.outcome, 'SKIPPED');
    const staleFinal = await db.notificationOutbox.findUniqueOrThrow({
      where: { idempotencyKey: staleKey },
    });
    assert.equal(staleFinal.status, 'PROCESSED');
    assert.equal(staleFinal.attemptCount, 2);

    // 3. Stale worker on attempt 5 cannot overwrite FAILED after lease expiry (never sends 6th time).
    const fifthKey = await makeJob(4);
    const worker5 = spawnWorker('hold', fifthKey);
    const [claimed5] = (await once(worker5, 'message')) as [{ state: string }];
    assert.equal(claimed5.state, 'claimed');
    await db.notificationOutbox.update({
      where: { idempotencyKey: fifthKey },
      data: { availableAt: new Date(0) },
    });
    const exhauster = await runToExit('accept', fifthKey);
    assert.equal(exhauster.outcome, 'FAILED');
    assert.equal(exhauster.calls, 0);
    worker5.send('finish');
    const [stale5Done] = (await once(worker5, 'message')) as [{ state: string; outcome: string }];
    await once(worker5, 'exit');
    assert.equal(stale5Done.outcome, 'SKIPPED');
    const fifthFinal = await db.notificationOutbox.findUniqueOrThrow({
      where: { idempotencyKey: fifthKey },
    });
    assert.equal(fifthFinal.status, 'FAILED');
    assert.equal(fifthFinal.attemptCount, 5);

    // 4. Permanent rejection immediately terminates on attempt 1.
    const permKey = await makeJob();
    const permRes = await runToExit('permanent', permKey);
    assert.equal(permRes.outcome, 'FAILED');
    assert.equal(permRes.calls, 1);
    const permRetry = await runToExit('accept', permKey);
    assert.equal(permRetry.outcome, 'SKIPPED');
    assert.equal(permRetry.calls, 0);

    // 5. Temporary failures apply bounded exponential backoff and halt at attempt 5.
    const retryKey = await makeJob();
    const dispatch = new Dispatch(db);
    for (let i = 1; i <= 5; i++) {
      await db.notificationOutbox.update({
        where: { idempotencyKey: retryKey },
        data: { availableAt: new Date(0) },
      });
      const out = await dispatch.deliver(retryKey, {
        send: async (input) => ({ key: input.key, status: 'TEMPORARY' }),
      });
      assert.equal(out, i < 5 ? 'PENDING' : 'FAILED');
    }
    await db.notificationOutbox.update({
      where: { idempotencyKey: retryKey },
      data: { availableAt: new Date(0) },
    });
    assert.equal(
      await dispatch.deliver(retryKey, { send: async () => assert.fail('must never send 6th time') }),
      'SKIPPED',
    );

    // 6. Diagnostics accurately report the 3 newly exhausted jobs (fifthKey, permKey, retryKey).
    const diagAfter = (await opsUser.call('admin/diagnostics')).data;
    assert.equal(diagAfter.outbox.external, false);
    assert.equal(diagAfter.outbox.exhausted, diagBefore.outbox.exhausted + 3);
  },
);
