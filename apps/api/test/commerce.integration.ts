import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { bootstrap } from '../src/app.js';
import { client } from './client.js';
import { Database } from '../src/database.js';
test('publish, units, retail prices, permissions, concurrent stock adjustments and guest cart merge', async (t) => {
  const app = await bootstrap();
  await app.listen(0, '127.0.0.1');
  t.after(() => app.close());
  const base = await app.getUrl(),
    admin = client(base),
    u = client(base);
  const db = app.get(Database);
  await admin.register();
  const aid = (await admin.call('me')).data.id;
  const url = process.env.MIGRATION_DATABASE_URL!.replace(
    'shree_hardware_dev',
    'shree_hardware_test',
  );
  assert.match(
    url,
    /^postgresql:\/\/shree_migrator:[a-f0-9]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/,
  );
  const operator = new pg.Client({ connectionString: url });
  await operator.connect();
  t.after(() => operator.end());
  await operator.query("insert into user_roles select $1,id,now() from roles where name='ADMIN'", [
    aid,
  ]);
  const slug = randomUUID();
  const cat = await admin.call('admin/categories', { name: 'Test', slug });
  assert.equal(cat.status, 201);
  const sku = randomUUID();
  const pcs = { code: 'PCS', factor: '1', price: '0.10' };
  const item = {
    name: 'Fixture',
    slug,
    description: 'Test only',
    categoryId: cat.data.id,
    variants: [
      {
        sku,
        label: 'Test',
        base: 'PCS',
        units: [pcs, { code: 'BOX', factor: '10', price: '10.99' }],
        specs: [{ name: 'Size', value: 'S' }],
      },
    ],
  };
  const endpoint = 'admin/products';
  assert.equal((await u.call(endpoint, item)).status, 401);
  assert.equal(
    (await admin.call(endpoint, { ...item, variants: [{ ...item.variants[0], base: 'KG' }] }))
      .status,
    409,
  );
  assert.equal((await admin.call(endpoint, item)).status, 201);
  assert.equal((await admin.call(endpoint, { ...item, slug: randomUUID() })).status, 409);
  const found = (await u.call('products?q=' + sku)).data;
  assert.equal(found.count, 1);
  const v = found.items[0].variants[0];
  assert.equal(v.units[0].available, false);
  const variantId = v.id,
    unitId = v.units[0].id;
  const move = (delta: string, operationId = randomUUID()) =>
    admin.call('admin/inventory/adjustments', {
      operationId,
      variantId,
      delta,
      reason: 'Test only',
    });
  const key = randomUUID();
  assert.equal((await move('20', key)).status, 201);
  await move('20', key);
  const races = await Promise.all([move('-15'), move('-15')]);
  assert.deepEqual(races.map((r) => r.status).sort(), [201, 409]);
  assert.equal(
    (await db.inventoryLevel.findFirstOrThrow({ where: { variantId } })).onHandQuantity.toFixed(),
    '5',
  );
  await move('16');
  assert.equal(await db.inventoryTransaction.count({ where: { variantId } }), 3);
  const add = (quantity: string, unit = unitId) => u.call('cart/items', { unitId: unit, quantity });
  assert.equal((await add('3')).data.subtotal, '0.30');
  assert.equal((await add('2', v.units[1].id)).status, 409);
  assert.equal((await add('1', v.units[1].id)).data.subtotal, '11.29');
  assert.equal((await u.register()).status, 201);
  assert.equal((await u.call('admin/inventory')).status, 403);
  assert.equal((await u.call('cart')).data.subtotal, '11.29');
  await u.call('auth/logout', {});
  assert.equal((await u.call('cart')).data.lines.length, 0);
  await add('2');
  const { email, password } = u.details;
  await u.call('auth/login', { email, password });
  assert.equal((await u.call('cart')).data.subtotal, '11.49');
  const details = {
    recipientName: 'Fixture',
    phone: '0000000000',
    addressLine1: 'Test',
    city: 'Test',
    state: 'Test',
    stateCode: 'XX',
    pincode: '999999',
  };
  const address = await u.call('addresses', details);
  assert.equal(address.status, 201);
  assert.equal((await admin.call('addresses/' + address.data.id, details, 'PATCH')).status, 404);
  assert.equal((await admin.call('addresses/' + address.data.id, {}, 'DELETE')).status, 404);
  assert.equal((await u.call('delivery/999999')).data.status, 'UNCONFIGURED');
  const application = {
    businessName: 'Fixture',
    businessType: 'OTHER',
    addressId: address.data.id,
  };
  assert.equal((await admin.call('wholesale', application)).status, 404);
  const pending = await u.call('wholesale', application);
  assert.equal(pending.status, 201);
  const endpointReview = 'admin/wholesale/' + pending.data.id,
    decision = { decision: 'APPROVED', reason: 'Test only' };
  assert.equal((await u.call(endpointReview, decision)).status, 403);
  const bands = [
    { minimum: '4', price: '0.09' },
    { minimum: '5', price: '0.08' },
  ];
  assert.equal(
    (await admin.call('admin/tiers', { unitId, bands: [bands[1], bands[0]] })).status,
    409,
  );
  assert.equal((await admin.call('admin/tiers', { unitId, bands })).status, 201);
  const readTiers = async () => (await u.call('products/' + slug)).data.variants[0].units[0].tiers;
  assert.deepEqual(await readTiers(), []);
  const rfq = { lines: [{ unitId, quantity: '5' }], notes: 'Test RFQ' };
  assert.equal((await u.call('rfqs', rfq)).status, 403);
  const reviews = await Promise.all([
    admin.call(endpointReview, decision),
    admin.call(endpointReview, decision),
  ]);
  assert.deepEqual(reviews.map((x) => x.status).sort(), [201, 409]);
  assert.equal((await u.call('me')).status, 401);
  await u.call('auth/login', { email, password });
  assert.equal((await readTiers()).length, 2);
  assert.equal((await u.call('cart')).data.subtotal, '11.39');
  assert.equal((await u.call('rfqs', rfq)).status, 201);
  assert.equal((await u.call('rfqs')).data[0].items[0].skuSnapshot, sku);
  assert.equal(
    (await admin.call(endpointReview, { ...decision, decision: 'SUSPENDED' })).status,
    201,
  );
  await u.call('auth/login', { email, password });
  assert.deepEqual(await readTiers(), []);
  assert.equal((await u.call('rfqs')).status, 403);
  await admin.call(endpoint + '/' + found.items[0].id, { archive: true }, 'PATCH');
  assert.equal((await u.call('cart')).data.subtotal, null);
  assert.equal((await u.call('products/' + slug)).status, 404);
});
