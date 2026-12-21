import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { bootstrap } from '../src/app.js';
import { Database } from '../src/database.js';
import { Policies } from '../src/policies.js';
import { Checkout } from '../src/modules/checkout.js';
import { Payments } from '../src/modules/payments.js';
import { Returns } from '../src/modules/returns.js';
import { RefundSettlement } from '../src/modules/refunds.js';
import { Invoicing } from '../src/modules/operations.js';
import { taxLines, type SettlementPolicy } from '../src/modules/tax.js';
import { allocate } from '../src/modules/promotions.js';
import { sampleAllocation } from '../src/demo-allocation.js';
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

async function setupFixture(t: { after: (fn: () => unknown) => void }) {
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

  const admin = client(base);
  const shopper = client(base);
  assert.equal((await admin.register()).status, 201);
  assert.equal((await shopper.register()).status, 201);
  const adminId = (await admin.call('me')).data.id;
  const shopperId = (await shopper.call('me')).data.id;
  await op.query(
    "INSERT INTO user_roles(user_id,role_id,assigned_at) SELECT $1,id,now() FROM roles WHERE name='ADMIN'",
    [adminId],
  );
  const adminActor = (await admin.call('me')).data;

  // Synthetic active zone/PIN in test DB only (cleaned up in t.after).
  const pin = String(810000 + Math.floor(Math.random() * 80000));
  await op.query(
    'INSERT INTO delivery_zones(id,name,delivery_charge,updated_at) VALUES($1,$2,0.00,now())',
    [zoneId, 'FinTest-' + zoneId.slice(0, 6)],
  );
  await op.query(
    'INSERT INTO delivery_pin_codes(id,delivery_zone_id,pincode) VALUES(gen_random_uuid(),$1,$2)',
    [zoneId, pin],
  );

  const addrId = (
    await shopper.call('addresses', {
      recipientName: 'Fin Buyer',
      phone: '9000000099',
      addressLine1: '42 Ledger Lane',
      city: 'Hyderabad',
      state: 'Telangana',
      stateCode: 'TS',
      pincode: pin,
    })
  ).data.id;

  const createProduct = async (price: string, stock: string) => {
    const slug = 'fin-' + randomUUID().slice(0, 12);
    const cat = (await admin.call('admin/categories', { name: slug, slug })).data;
    const sku = 'FIN-' + randomUUID().slice(0, 10);
    const created = await admin.call('admin/products', {
      name: 'Fin Item ' + sku,
      slug,
      description: 'Synthetic financial fixture',
      categoryId: cat.id,
      variants: [
        {
          sku,
          label: 'Std',
          base: 'PCS',
          units: [{ code: 'PCS', factor: '1', price }],
        },
      ],
    });
    assert.equal(created.status, 201);
    const prod = (await shopper.call('products/' + slug)).data;
    const variantId = prod.variants[0].id;
    const unit = prod.variants[0].units[0];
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
    return { slug, sku, variantId, unitId: unit.id, priceId: unit.priceId as string };
  };

  return { app, base, db, op, admin, adminId, adminActor, shopper, shopperId, addrId, pin, createProduct };
}

test('inactive policies and misconfigured settlement settings fail closed without side effects', async (t) => {
  const { app, db, op, admin, shopper, shopperId, addrId, pin, createProduct } =
    await setupFixture(t);
  const policies = app.get(Policies);
  assert.equal(policies.settlement, undefined);
  assert.equal(policies.returns, undefined);
  assert.equal(policies.refundLookup, undefined);
  assert.equal(policies.proofKeys, undefined);

  const item = await createProduct('100.00', '10');
  assert.equal((await shopper.call('cart/items', { unitId: item.unitId, quantity: '1' })).status, 201);

  // Preview reports blocked when settlement policy is absent.
  const preview = (await shopper.call('checkout/preview', { addressId: addrId })).data;
  assert.ok(preview.blocked);
  assert.equal(preview.digest, null);

  // All payment, checkout, return, refund, and promotion-activation endpoints fail closed (503).
  assert.equal(
    (
      await shopper.call('checkout/place', {
        addressId: addrId,
        digest: '0'.repeat(64),
        submissionKey: randomUUID(),
      })
    ).status,
    503,
  );
  assert.equal((await shopper.call('payments/razorpay/order', { orderId: randomUUID() })).status, 503);
  assert.equal(
    (
      await shopper.call('payments/razorpay/callback', {
        razorpay_order_id: 'order_x',
        razorpay_payment_id: 'pay_x',
        razorpay_signature: '0'.repeat(64),
      })
    ).status,
    503,
  );
  assert.equal(
    (
      await fetch((await app.getUrl()) + '/api/v1/payments/razorpay/webhook', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
    ).status,
    503,
  );
  assert.equal(
    (
      await shopper.call('returns', {
        orderId: randomUUID(),
        itemId: randomUUID(),
        quantityBase: '1',
        reason: 'Test return',
      })
    ).status,
    503,
  );
  assert.equal((await admin.call('admin/returns/' + randomUUID() + '/refund', {})).status, 503);
  assert.equal((await admin.call('admin/refunds/' + randomUUID() + '/lookup', {})).status, 503);

  // Endorsed inactive configuration draft cannot activate live checkout.
  const reviewer = client(await app.getUrl());
  assert.equal((await reviewer.register()).status, 201);
  const reviewerId = (await reviewer.call('me')).data.id;
  await op.query(
    "INSERT INTO user_roles(user_id,role_id,assigned_at) SELECT $1,id,now() FROM roles WHERE name='ADMIN'",
    [reviewerId],
  );
  const draft = await admin.call('admin/configuration/drafts', {
    topic: 'DELIVERY',
    code: 'FIN-' + randomUUID().slice(0, 8).toUpperCase(),
    baseVersion: 0,
    validFrom: '2030-01-01',
    validUntil: '2030-12-31',
    body: {
      zone: 'Inactive',
      pin,
      fee: '10.00',
      minimum: '',
      opens: '09:00',
      closes: '18:00',
      availability: 'AVAILABLE',
    },
  });
  assert.equal(draft.status, 201);
  assert.equal(
    (
      await reviewer.call('admin/configuration/' + draft.data.id + '/review', {
        decision: 'ENDORSED',
        note: 'Synthetic inactive endorsement',
      })
    ).status,
    201,
  );
  assert.equal(policies.settlement, undefined);
  assert.ok((await shopper.call('checkout/preview', { addressId: addrId })).data.blocked);

  // Misconfigured settlement policies fail closed and leave zero orders/reservations.
  const checkout = app.get(Checkout);
  const validPolicy: SettlementPolicy = {
    holdMinutes: 30,
    deliveryFee: () => '0.00',
    rates: () => [{ componentType: 'IGST', rate: '18.00' }],
  };
  const validPreview = await checkout.preview(shopperId, addrId, validPolicy);
  assert.equal(validPreview.blocked, null);

  for (const bad of [
    { ...validPolicy, holdMinutes: 0 },
    { ...validPolicy, holdMinutes: -5 },
    { ...validPolicy, holdMinutes: 1.5 },
    { ...validPolicy, deliveryFee: () => '-1.00' },
    { ...validPolicy, deliveryFee: () => '1.234' },
    { ...validPolicy, rates: () => [{ componentType: 'IGST' as const, rate: '101.00' }] },
    {
      ...validPolicy,
      rates: () => [
        { componentType: 'IGST' as const, rate: '9.00' },
        { componentType: 'IGST' as const, rate: '9.00' },
      ],
    },
  ]) {
    await assert.rejects(async () => {
      const p = await checkout.preview(shopperId, addrId, bad);
      await checkout.place(
        shopperId,
        { addressId: addrId, digest: p.digest!, submissionKey: randomUUID() },
        bad,
      );
    });
  }
  assert.equal(await db.order.count({ where: { customerId: shopperId } }), 0);

  // taxLines rejects negative and >2dp taxable base amounts.
  assert.throws(() => taxLines('-1.00', [{ componentType: 'IGST', rate: '18.00' }]));
  assert.throws(() => taxLines('10.005', [{ componentType: 'IGST', rate: '18.00' }]));

  // allocate rejects negative/over-limit/3dp discounts.
  assert.throws(() => allocate(['10.00'], '-1.00'));
  assert.throws(() => allocate(['10.00'], '10.01'));
  assert.throws(() => allocate(['10.00'], '1.001'));
});

test('server-authoritative snapshots, price cutover immutability, and zero-total coupon order', async (t) => {
  const { app, db, admin, adminActor, shopper, shopperId, addrId, createProduct } =
    await setupFixture(t);
  const checkout = app.get(Checkout);
  const invoicing = app.get(Invoicing);
  const policy: SettlementPolicy = {
    holdMinutes: 30,
    retailCoupon: 'NET_BEFORE_TAX_CONSUME_ON_ORDER',
    deliveryFee: () => '0.00',
    rates: () => [{ componentType: 'IGST', rate: '18.00' }],
  };

  // Decimal-safe price cutover & historical snapshot immutability.
  const item = await createProduct('33.33', '20');
  assert.equal((await shopper.call('cart/items', { unitId: item.unitId, quantity: '3' })).status, 201);

  // Client cannot inject financial override fields.
  assert.equal(
    (
      await shopper.call('checkout/place', {
        addressId: addrId,
        digest: '0'.repeat(64),
        submissionKey: randomUUID(),
        grandTotal: '0.01',
      })
    ).status,
    400,
  );

  const p1 = await checkout.preview(shopperId, addrId, policy);
  assert.equal(p1.basket.subtotal, '99.99');
  assert.equal(p1.tax, '18.00');
  assert.equal(p1.total, '117.99');

  // Price cutover invalidates stale checkout digest.
  assert.equal(
    (
      await admin.call('admin/retail-prices', {
        unitId: item.unitId,
        expectedId: item.priceId,
        expected: '33.33',
        price: '50.00',
      })
    ).status,
    201,
  );
  await assert.rejects(() =>
    checkout.place(
      shopperId,
      { addressId: addrId, digest: p1.digest!, submissionKey: randomUUID() },
      policy,
    ),
  );

  // Fresh preview uses new price.
  const p2 = await checkout.preview(shopperId, addrId, policy);
  assert.equal(p2.basket.subtotal, '150.00');
  assert.equal(p2.tax, '27.00');
  assert.equal(p2.total, '177.00');
  const paidOrderId = await checkout.place(
    shopperId,
    { addressId: addrId, digest: p2.digest!, submissionKey: randomUUID() },
    policy,
  );

  // Subsequent price change does not alter historical order or tax line snapshots.
  const p2PriceId = (
    await db.retailPrice.findFirstOrThrow({
      where: { salesUnitId: item.unitId, validTo: null, cancelledAt: null },
    })
  ).id;
  assert.equal(
    (
      await admin.call('admin/retail-prices', {
        unitId: item.unitId,
        expectedId: p2PriceId,
        expected: '50.00',
        price: '75.00',
      })
    ).status,
    201,
  );
  const snapshot = await db.order.findUniqueOrThrow({
    where: { id: paidOrderId },
    include: { items: { include: { taxLines: true } } },
  });
  assert.equal(snapshot.grandTotal.toFixed(2), '177.00');
  assert.equal(snapshot.items[0].unitPrice.toFixed(2), '50.00');
  assert.equal(snapshot.items[0].taxableAmount.toFixed(2), '150.00');
  assert.equal(snapshot.items[0].taxAmount.toFixed(2), '27.00');

  // Zero-total order via synthetic 100% coupon + free delivery.
  const couponCode = 'FREE' + randomUUID().slice(0, 8).toUpperCase();
  const promo = await db.promotion.create({
    data: {
      name: 'Zero total test',
      type: 'PERCENTAGE',
      value: '100.00',
      status: 'ACTIVE',
      startsAt: new Date(Date.now() - 60000),
      endsAt: new Date(Date.now() + 86400000),
      usageLimit: 5,
      perCustomerLimit: 5,
      stackable: false,
      coupon: { create: { code: couponCode, isActive: true } },
    },
  });
  assert.ok(promo.id);
  const zItem = await createProduct('10.00', '5');
  assert.equal((await shopper.call('cart/items', { unitId: zItem.unitId, quantity: '2' })).status, 201);
  const zPreview = await checkout.preview(shopperId, addrId, policy, couponCode);
  assert.equal(zPreview.discount, '20.00');
  assert.equal(zPreview.taxable, '0.00');
  assert.equal(zPreview.tax, '0.00');
  assert.equal(zPreview.total, '0.00');

  const zKey = randomUUID();
  const [zA, zB] = await Promise.all([
    checkout.place(shopperId, { addressId: addrId, digest: zPreview.digest!, submissionKey: zKey, coupon: couponCode }, policy),
    checkout.place(shopperId, { addressId: addrId, digest: zPreview.digest!, submissionKey: zKey, coupon: couponCode }, policy),
  ]);
  assert.equal(zA, zB);

  // Reusing submissionKey with a different digest is rejected.
  await assert.rejects(() =>
    checkout.place(shopperId, { addressId: addrId, digest: 'f'.repeat(64), submissionKey: zKey, coupon: couponCode }, policy),
  );

  const zOrder = await db.order.findUniqueOrThrow({
    where: { id: zA },
    include: { paymentAttempts: true, inventoryReservations: true, couponRedemption: true },
  });
  assert.equal(zOrder.grandTotal.toFixed(2), '0.00');
  assert.equal(zOrder.status, 'CONFIRMED');
  assert.equal(zOrder.paymentStatus, 'NOT_REQUIRED');
  assert.equal(zOrder.paymentAttempts.length, 0);
  assert.equal(zOrder.inventoryReservations[0].status, 'COMMITTED');
  assert.ok(zOrder.couponRedemption);
  const zLevel = await db.inventoryLevel.findFirstOrThrow({ where: { variantId: zItem.variantId } });
  assert.equal(zLevel.onHandQuantity.toFixed(), '3');
  assert.equal(zLevel.reservedQuantity.toFixed(), '0');

  // Cannot cancel zero-total confirmed order.
  assert.equal((await shopper.call('orders/' + zA + '/cancel', {})).status, 409);

  // Zero-total invoice issuance reconciles and is idempotent.
  const inv1 = await invoicing.issue(adminActor, zA, {
    financialYear: 'FIN-TEST',
    prefix: 'ZTEST',
    seller: { name: 'Synthetic only' },
  });
  const inv2 = await invoicing.issue(adminActor, zA, {
    financialYear: 'FIN-TEST',
    prefix: 'ZTEST',
    seller: { name: 'Synthetic only' },
  });
  assert.equal(inv1, inv2);
});

test('payment webhooks: replay, wrong amount/currency/ref, concurrent capture, and read-only lookup', async (t) => {
  const { app, db, adminActor, shopper, shopperId, addrId, createProduct } = await setupFixture(t);
  const checkout = app.get(Checkout);
  const payments = app.get(Payments);
  const policy: SettlementPolicy = {
    holdMinutes: 30,
    deliveryFee: () => '0.00',
    rates: () => [{ componentType: 'IGST', rate: '0.00' }],
  };
  const secret = randomBytes(32).toString('hex');
  const sendWebhook = (eventId: string, payload: unknown, sigOverride?: string) => {
    const raw = Buffer.from(JSON.stringify(payload));
    const sig = sigOverride ?? createHmac('sha256', secret).update(raw).digest('hex');
    return payments.receive(raw, sig, eventId, secret);
  };
  const placePending = async (price: string) => {
    const item = await createProduct(price, '5');
    assert.equal((await shopper.call('cart/items', { unitId: item.unitId, quantity: '1' })).status, 201);
    const p = await checkout.preview(shopperId, addrId, policy);
    const orderId = await checkout.place(
      shopperId,
      { addressId: addrId, digest: p.digest!, submissionKey: randomUUID() },
      policy,
    );
    const providerOrderId = 'order_fin_' + randomUUID().slice(0, 8);
    const attempt = await db.paymentAttempt.update({
      where: { idempotencyKey: orderId },
      data: { status: 'PENDING', providerOrderId },
    });
    return { orderId, attemptId: attempt.id, providerOrderId };
  };

  // Mismatched amount (+1 paisa) and currency fail into review without capture.
  const m1 = await placePending('10.00');
  const badAmt = await sendWebhook('evt_' + randomUUID().slice(0, 8), {
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_' + randomUUID().slice(0, 8),
          order_id: m1.providerOrderId,
          amount: 1001,
          currency: 'INR',
          status: 'captured',
          captured: true,
        },
      },
    },
  });
  assert.equal(badAmt.status, 'FAILED');
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: m1.orderId } })).paymentStatus, 'PENDING');
  assert.equal(await db.paymentTransaction.count({ where: { paymentAttemptId: m1.attemptId } }), 0);

  const m2 = await placePending('10.00');
  const badCur = await sendWebhook('evt_' + randomUUID().slice(0, 8), {
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_' + randomUUID().slice(0, 8),
          order_id: m2.providerOrderId,
          amount: 1000,
          currency: 'USD',
          status: 'captured',
          captured: true,
        },
      },
    },
  });
  assert.equal(badCur.status, 'FAILED');
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: m2.orderId } })).paymentStatus, 'PENDING');

  // Invalid signature rejected; reused eventId with different payload rejected.
  const okOrder = await placePending('25.00');
  const payId = 'pay_' + randomUUID().slice(0, 8);
  const okEvtId = 'evt_' + randomUUID().slice(0, 8);
  const okPayload = {
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: payId,
          order_id: okOrder.providerOrderId,
          amount: 2500,
          currency: 'INR',
          status: 'captured',
          captured: true,
        },
      },
    },
  };
  await assert.rejects(() => sendWebhook(okEvtId, okPayload, '0'.repeat(64)));

  // Concurrent delivery of identical signed webhook captures exactly once.
  const [r1, r2] = await Promise.all([
    sendWebhook(okEvtId, okPayload),
    sendWebhook(okEvtId, okPayload),
  ]);
  assert.deepEqual([r1.status, r2.status].sort(), ['PROCESSED', 'PROCESSED']);
  assert.equal(
    await db.paymentTransaction.count({
      where: { paymentAttemptId: okOrder.attemptId, transactionType: 'CAPTURE' },
    }),
    1,
  );

  // Reusing same eventId with tampered body is rejected.
  await assert.rejects(() =>
    sendWebhook(okEvtId, {
      ...okPayload,
      payload: { payment: { entity: { ...okPayload.payload.payment.entity, amount: 2501 } } },
    }),
  );

  // Distinct conflicting capture event cannot overwrite an existing CAPTURED order.
  const conflictAfter = await sendWebhook('evt_' + randomUUID().slice(0, 8), {
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_other_' + randomUUID().slice(0, 6),
          order_id: okOrder.providerOrderId,
          amount: 2500,
          currency: 'INR',
          status: 'captured',
          captured: true,
        },
      },
    },
  });
  assert.equal(conflictAfter.status, 'FAILED');
  assert.equal(
    (await db.paymentAttempt.findUniqueOrThrow({ where: { id: okOrder.attemptId } })).status,
    'CAPTURED',
  );
  assert.equal(
    await db.paymentTransaction.count({
      where: { paymentAttemptId: okOrder.attemptId, transactionType: 'CAPTURE' },
    }),
    1,
  );

  // Read-only capture lookup reports MATCH/MISMATCH/UNKNOWN without mutating records.
  assert.equal(
    (
      await payments.compareCapture(adminActor, okOrder.attemptId, {
        lookup: async (refs) => ({
          id: refs.payment,
          order_id: refs.order,
          amount: 2500,
          currency: 'INR',
          status: 'captured',
          captured: true,
        }),
      })
    ).result,
    'MATCH',
  );
  assert.equal(
    (
      await payments.compareCapture(adminActor, okOrder.attemptId, {
        lookup: async (refs) => ({
          id: refs.payment,
          order_id: refs.order,
          amount: 2499,
          currency: 'INR',
          status: 'captured',
          captured: true,
        }),
      })
    ).result,
    'MISMATCH',
  );
  assert.equal(
    (
      await payments.compareCapture(adminActor, okOrder.attemptId, {
        lookup: async () => {
          throw new Error('timeout');
        },
      })
    ).result,
    'UNKNOWN',
  );
});

test('partial refunds, over-refund denial, duplicate staging, held ambiguity, and refund-ref collision', async (t) => {
  const { app, db, op, adminActor, shopper, shopperId, addrId, createProduct } =
    await setupFixture(t);
  const checkout = app.get(Checkout);
  const payments = app.get(Payments);
  const returns = app.get(Returns);
  const settlement = app.get(RefundSettlement);
  const policy: SettlementPolicy = {
    holdMinutes: 30,
    deliveryFee: () => '0.00',
    rates: () => [{ componentType: 'IGST', rate: '0.00' }],
  };
  const secret = randomBytes(32).toString('hex');

  // 3 units for ₹10.00 total? Use 3 × ₹3.34 = ₹10.02 or 1 unit priced ₹10.00 across 3 base?
  // Simplest: 3 PCS @ 3.34 -> 10.02, return 1 PCS each time (3.34 + 3.34 + 3.34 = 10.02)
  // AND test fractional cumulative rounding with synthetic return policy override!
  const item = await createProduct('3.34', '10');
  assert.equal((await shopper.call('cart/items', { unitId: item.unitId, quantity: '3' })).status, 201);
  const preview = await checkout.preview(shopperId, addrId, policy);
  assert.equal(preview.total, '10.02');
  const orderId = await checkout.place(
    shopperId,
    { addressId: addrId, digest: preview.digest!, submissionKey: randomUUID() },
    policy,
  );
  const po = 'order_ref_' + randomUUID().slice(0, 8);
  const pp = 'pay_ref_' + randomUUID().slice(0, 8);
  const attempt = await db.paymentAttempt.update({
    where: { idempotencyKey: orderId },
    data: { status: 'PENDING', providerOrderId: po },
  });
  const raw = Buffer.from(
    JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: pp,
            order_id: po,
            amount: 1002,
            currency: 'INR',
            status: 'captured',
            captured: true,
          },
        },
      },
    }),
  );
  assert.equal(
    (
      await payments.receive(
        raw,
        createHmac('sha256', secret).update(raw).digest('hex'),
        'evt_' + randomUUID().slice(0, 8),
        secret,
      )
    ).status,
    'PROCESSED',
  );
  // Advance order to DELIVERED with a delivered shipment for return eligibility.
  const orderItem = await db.orderItem.findFirstOrThrow({ where: { orderId } });
  const loc = await db.inventoryLocation.findFirstOrThrow({ where: { code: 'ONLINE_FULFILLMENT' } });
  await op.query(
    "UPDATE orders SET status='DELIVERED', fulfillment_status='DELIVERED' WHERE id=$1",
    [orderId],
  );
  await db.shipment.create({
    data: {
      orderId,
      inventoryLocationId: loc.id,
      status: 'DELIVERED',
      deliveredAt: new Date(),
      items: { create: { orderItemId: orderItem.id, quantityBase: '3' } },
      statusHistory: { create: { newStatus: 'DELIVERED' } },
    },
  });

  const retPolicy = { eligible: () => true, refundable: sampleAllocation };
  const makeInspectedReturn = async (qtyBase: string) => {
    const id = await returns.request(
      shopperId,
      { orderId, itemId: orderItem.id, quantityBase: qtyBase, reason: 'Synthetic partial' },
      retPolicy,
    );
    await returns.advance(adminActor, id, 'APPROVED', 'Approved');
    await returns.advance(adminActor, id, 'RECEIVED', 'Received');
    await returns.advance(adminActor, id, 'INSPECTED', 'Inspected', {
      condition: 'DEFECTIVE',
      note: 'Verified synthetic defect',
    });
    return id;
  };

  const r1 = await makeInspectedReturn('1');
  const r2 = await makeInspectedReturn('1');
  const r3 = await makeInspectedReturn('1');

  // 4th return exceeds ordered base quantity.
  await assert.rejects(() =>
    returns.request(
      shopperId,
      { orderId, itemId: orderItem.id, quantityBase: '1', reason: 'Over return' },
      retPolicy,
    ),
  );

  // Over-refund and zero-refund policies roll back cleanly.
  await assert.rejects(() =>
    returns.stageRefund(adminActor, r1, { eligible: () => true, refundable: () => '10.03' }),
  );
  await assert.rejects(() =>
    returns.stageRefund(adminActor, r1, { eligible: () => true, refundable: () => '0.00' }),
  );
  assert.equal(await db.refund.count({ where: { paymentAttemptId: attempt.id } }), 0);

  // Concurrent duplicate staging yields one refund ID.
  const [ref1a, ref1b] = await Promise.all([
    returns.stageRefund(adminActor, r1, retPolicy),
    returns.stageRefund(adminActor, r1, retPolicy),
  ]);
  assert.equal(ref1a, ref1b);

  // Ambiguous timeout during initiation holds refund in PROCESSING; never re-initiates.
  let initCalls = 0;
  await assert.rejects(() =>
    settlement.run(adminActor, ref1a, {
      initiate: async () => {
        initCalls++;
        throw new Error('ambiguous timeout');
      },
      lookup: async () => assert.fail('unexpected lookup'),
    }),
  );
  assert.equal(initCalls, 1);
  assert.equal((await db.refund.findUniqueOrThrow({ where: { id: ref1a } })).status, 'PROCESSING');

  // Wrong payment ref / amount in lookup keeps refund held in PROCESSING.
  await assert.rejects(() =>
    settlement.lookupOnly(adminActor, ref1a, {
      lookup: async (input) => ({
        ...input,
        amount: '3.35',
        reference: 'rfnd_bad_' + ref1a.slice(0, 6),
        status: 'SUCCEEDED',
      }),
    }),
  );
  assert.equal((await db.refund.findUniqueOrThrow({ where: { id: ref1a } })).status, 'PROCESSING');

  // Concurrent matching resolution writes exactly one REFUND ledger entry.
  const sharedRef1 = 'rfnd_1_' + randomUUID().slice(0, 8);
  const res1 = await Promise.all([
    settlement.run(adminActor, ref1a, {
      initiate: async () => assert.fail('must never re-initiate PROCESSING refund'),
      lookup: async (input) => ({ ...input, reference: sharedRef1, status: 'SUCCEEDED' }),
    }),
    settlement.run(adminActor, ref1a, {
      initiate: async () => assert.fail('must never re-initiate PROCESSING refund'),
      lookup: async (input) => ({ ...input, reference: sharedRef1, status: 'SUCCEEDED' }),
    }),
  ]);
  assert.deepEqual(res1.sort(), ['SUCCEEDED', 'SUCCEEDED']);
  const afterR1 = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  assert.equal(afterR1.paymentStatus, 'PARTIALLY_REFUNDED');
  assert.equal(afterR1.status, 'PARTIALLY_RETURNED');

  // Reusing refund 1's providerRefundId on refund 2 fails cleanly and holds refund 2 in PROCESSING.
  const ref2 = await returns.stageRefund(adminActor, r2, retPolicy);
  await assert.rejects(() =>
    settlement.run(adminActor, ref2, {
      initiate: async (input) => ({ ...input, reference: sharedRef1, status: 'SUCCEEDED' }),
      lookup: async (input) => ({ ...input, reference: sharedRef1, status: 'SUCCEEDED' }),
    }),
  );
  assert.equal((await db.refund.findUniqueOrThrow({ where: { id: ref2 } })).status, 'PROCESSING');
  assert.equal(
    await db.paymentTransaction.count({
      where: { paymentAttemptId: attempt.id, transactionType: 'REFUND' },
    }),
    1,
  );

  // Resolve ref2 and ref3 with unique refs -> full exact reconciliation, zero auto-restock.
  assert.equal(
    await settlement.lookupOnly(adminActor, ref2, {
      lookup: async (input) => ({
        ...input,
        reference: 'rfnd_2_' + randomUUID().slice(0, 8),
        status: 'SUCCEEDED',
      }),
    }),
    'SUCCEEDED',
  );
  const ref3 = await returns.stageRefund(adminActor, r3, retPolicy);
  assert.equal(
    await settlement.run(adminActor, ref3, {
      initiate: async (input) => ({
        ...input,
        reference: 'rfnd_3_' + randomUUID().slice(0, 8),
        status: 'SUCCEEDED',
      }),
      lookup: async () => assert.fail('unused'),
    }),
    'SUCCEEDED',
  );

  const finalOrder = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  assert.equal(finalOrder.paymentStatus, 'REFUNDED');
  assert.equal(finalOrder.status, 'RETURNED');
  const refundRows = await db.paymentTransaction.findMany({
    where: { paymentAttemptId: attempt.id, transactionType: 'REFUND' },
  });
  assert.equal(refundRows.length, 3);
  const totalRefunded = refundRows.reduce((s, r) => s + Math.round(Number(r.amount) * 100), 0);
  assert.equal(totalRefunded, 1002);
  const stockAfter = await db.inventoryLevel.findFirstOrThrow({ where: { variantId: item.variantId } });
  assert.equal(stockAfter.onHandQuantity.toFixed(), '7');
});
