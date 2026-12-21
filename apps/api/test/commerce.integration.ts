import { paymentLabel } from '@shree/contracts';
import sharp from 'sharp';
import { Dispatch } from '../src/modules/notifications.js';
import { allocate } from '../src/modules/promotions.js';
import { Quotes } from '../src/modules/quotes.js';
import { Invoicing } from '../src/modules/operations.js';
import { Policies } from '../src/policies.js';
import { RefundSettlement } from '../src/modules/refunds.js';
import { Returns } from '../src/modules/returns.js';
import { Checkout } from '../src/modules/checkout.js';
import { exerciseBacklog } from './backlog.js';
import { Payments } from '../src/modules/payments.js';
import { checkBalance } from '../src/modules/inventory.js';
import { createHmac, randomBytes } from 'node:crypto';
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
  assert.equal(
    (await admin.call('demo/orders/' + randomUUID() + '/payment', { scenario: 'success' })).status,
    404,
  );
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
  await t.test('category cycles, concurrent reparent, visibility and revision checks', async () => {
    const root = 'admin/categories';
    const make = async () => {
      const x = randomUUID();
      return (await admin.call(root, { name: x, slug: x })).data;
    };
    const a = await make(),
      b = await make();
    const change = (row: typeof a, parentId: string | null, isActive = true) =>
      admin.call(
        root + '/' + row.id,
        { revision: row.updatedAt, name: row.name, parentId, isActive },
        'PATCH',
      );
    assert.equal((await u.call(root)).status, 401);
    assert.equal((await change(a, a.id)).status, 409);
    const results = await Promise.all([change(a, b.id), change(b, a.id)]);
    assert.deepEqual(results.map((x) => x.status).sort(), [200, 409]);
    const child = results.find((x) => x.status === 200)!.data;
    const parent = child.id === a.id ? b : a;
    assert.equal((await change(parent, null, false)).status, 409);
    const off = await change(child, null, false);
    assert.equal(off.status, 200);
    assert.equal((await change(child, null, true)).status, 409);
    assert.equal((await admin.call(root + '?q=' + child.name)).data.items[0].isActive, false);
    assert.equal((await change(off.data, null, true)).status, 200);
  });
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
  assert.equal(
    (
      await admin.call(
        'admin/categories/' + cat.data.id,
        { name: 'Test', parentId: null, isActive: false, revision: cat.data.updatedAt },
        'PATCH',
      )
    ).status,
    409,
  );
  assert.equal(found.count, 1);
  const savePath = 'wishlist/' + found.items[0].id;
  assert.equal((await u.call(savePath, {})).status, 401);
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
  await t.test(
    'one offer satisfies stock, specification and effective price together',
    async () => {
      const path = 'products?category=' + slug + '&q=' + sku + '&attribute=size&value=s';
      const get = (suffix: string) => u.call(path + suffix);
      const brand = randomUUID();
      const created = await operator.query(
        'insert into brands(id,name,slug,updated_at) values(gen_random_uuid(),$1,$1,now()) returning id',
        [brand],
      );
      const target = found.items[0];
      const change = (brand: string | null) =>
        admin.call(
          endpoint + '/' + target.id,
          {
            name: target.name,
            description: target.description,
            revision: target.revision,
            isFeatured: true,
            brand,
          },
          'PATCH',
        );
      assert.equal((await u.call('admin/brands')).status, 401);
      assert.deepEqual((await admin.call('admin/brands?q=' + brand)).data, [{ name: brand }]);
      await operator.query('update brands set is_active=false where id=$1', [created.rows[0].id]);
      assert.equal((await change(brand)).status, 404);
      assert.deepEqual((await admin.call('admin/brands?q=' + brand)).data, []);
      await operator.query('update brands set is_active=true where id=$1', [created.rows[0].id]);
      assert.equal((await change(brand)).status, 200);
      assert.equal((await change(null)).status, 409);
      const unit = (await get('&minPrice=0.10&maxPrice=0.10&stock=available&brand=' + brand)).data;
      assert.equal(unit.count, 1);
      assert.equal(unit.items[0].matchedUnit, unitId);
      assert.equal(unit.items[0].brand, brand);
      const featured = (
        await get('&collection=featured&stock=available&minPrice=0.10&maxPrice=0.10&brand=' + brand)
      ).data;
      assert.equal(featured.count, 1);
      assert.equal(featured.items[0].matchedUnit, unitId);
      assert.equal((await get('&collection=featured&stock=available&minPrice=1')).data.count, 0);
      assert.equal((await get('&minPrice=1&stock=available')).data.count, 0);
      assert.equal((await get('&brand=other')).data.count, 0);
      assert.equal(
        (await get('&minPrice=1&stock=unavailable')).data.items[0].matchedUnit,
        v.units[1].id,
      );
      assert.equal((await get('&sort=price-desc')).data.items[0].matchedUnit, v.units[1].id);
      assert.equal((await get('&sort=price-asc')).data.items[0].matchedUnit, unitId);
      const second = (await get('&page=2')).data;
      assert.equal(second.count, 1);
      assert.deepEqual(second.items, []);
      assert.equal((await u.call('products?attribute=Size')).status, 400);
      for (const bad of [
        '&minPrice=0.001',
        '&maxPrice=5&minPrice=9',
        '&stock=invalid',
        '&maxPrice=1&minPrice=w',
        '&page=5001',
      ])
        assert.equal((await get(bad)).status, 400);
    },
  );
  await t.test(
    'featured collection preserves stable tied pages and hides archived products',
    async () => {
      const label = 'Collection ' + randomUUID();
      const path =
        'products?category=' +
        slug +
        '&collection=featured&sort=name&q=' +
        encodeURIComponent(label);
      const records: { id: string; revision: string }[] = [];
      for (let n = 0; n < 13; n++) {
        const key = randomUUID();
        const row = await admin.call(endpoint, {
          ...item,
          name: label,
          slug: key,
          variants: [{ ...item.variants[0], sku: key, units: [pcs] }],
        });
        assert.equal(row.status, 201);
        const entry = (await admin.call(endpoint + '?q=' + key)).data.items[0];
        assert.equal(entry.isFeatured, false);
        const edit = {
          name: label,
          description: 'Test',
          isFeatured: true,
          revision: entry.revision,
        };
        assert.equal((await admin.call(endpoint + '/' + entry.id, edit, 'PATCH')).status, 200);
        records.push({
          id: entry.id,
          revision: (
            await db.product.findUniqueOrThrow({ where: { id: entry.id } })
          ).updatedAt.toISOString(),
        });
      }
      const expected = records.map((x) => x.id).sort();
      for (const suffix of ['', '&stock=unavailable&minPrice=0.10']) {
        const first = (await u.call(path + suffix)).data,
          last = (await u.call(path + suffix + '&page=2')).data;
        assert.equal(first.count, 13);
        assert.equal(last.items.length, 1);
        assert.deepEqual(
          [...first.items, ...last.items].map((x) => x.id),
          expected,
        );
      }
      assert.equal((await u.call('products?collection=made-up')).status, 400);
      for (const row of records)
        assert.equal(
          (
            await admin.call(
              endpoint + '/' + row.id,
              { archive: true, revision: row.revision },
              'PATCH',
            )
          ).status,
          200,
        );
      assert.equal((await u.call(path + '&stock=unavailable')).data.count, 0);
      assert.equal((await u.call(path)).data.count, 0);
    },
  );
  await move('16');
  assert.equal(await db.inventoryTransaction.count({ where: { variantId } }), 3);
  await t.test('available stock alerts, authorization and threshold precision', async () => {
    const limit = 'admin/inventory/' + variantId + '/reorder';
    const report = () => admin.call('admin/inventory/alerts');
    assert.equal((await u.call(limit, { level: '21' })).status, 401);
    assert.equal((await u.call('admin/inventory/alerts')).status, 401);
    assert.equal((await admin.call(limit, { level: '0.5' })).status, 409);
    const start = (await report()).data;
    assert.equal((await admin.call(limit, { level: '21' })).status, 201);
    assert.equal((await report()).data.low, start.low + 1);
    await move('-21');
    assert.equal((await report()).data.out, start.out + 1);
    await move('21');
    await admin.call(limit, { level: '0' });
    assert.equal((await report()).data.low, start.low);
  });
  const add = (quantity: string, unit = unitId) => u.call('cart/items', { unitId: unit, quantity });
  assert.equal((await add('3')).data.subtotal, '0.30');
  assert.equal((await add('2', v.units[1].id)).status, 409);
  assert.equal((await add('1', v.units[1].id)).data.subtotal, '11.29');
  assert.equal((await u.register()).status, 201);
  assert.equal((await u.call('admin/inventory')).status, 403);
  assert.equal((await u.call('admin/inventory/alerts')).status, 403);
  assert.equal(
    (await u.call('admin/inventory/' + variantId + '/reorder', { level: '1' })).status,
    403,
  );
  await t.test('private wishlist, idempotency and account boundaries', async () => {
    assert.equal((await u.call(savePath, { userId: aid })).status, 400);
    const saves = await Promise.all([u.call(savePath, {}), u.call(savePath, {})]);
    assert(saves.every((s) => s.status === 201));
    assert.equal((await u.call('wishlist')).data.count, 1);
    assert.equal((await admin.call('wishlist')).data.count, 0);
    await admin.call(savePath, {}, 'DELETE');
    assert.equal((await u.call('products/' + slug)).data.saved, true);
    await u.call(savePath, {}, 'DELETE');
    assert.equal((await u.call('wishlist')).data.count, 0);
  });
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
  await t.test('stock movement filters and authorization', async () => {
    const path = 'admin/inventory/movements?q=' + sku;
    assert.equal((await u.call(path)).status, 403);
    const rows = (await admin.call(path + '&type=MANUAL_ADJUSTMENT')).data.items;
    assert.ok(rows.length);
    assert.equal(rows[0].variant.sku, sku);
    assert.ok(rows[0].reason);
    assert.ok(rows[0].referenceId);
    assert.equal('performedByUserId' in rows[0], false);
    assert.equal(
      (await admin.call('admin/inventory/movements?q=' + rows[0].referenceId)).data.items[0].id,
      rows[0].id,
    );
    assert.deepEqual((await admin.call(path + '&to=2001-01-01')).data.items, []);
    assert.equal((await admin.call(path + '&page=0')).status, 400);
  });

  await t.test('independent shipping and billing defaults are owner-only and atomic', async () => {
    const second = (await u.call('addresses', { ...details, recipientName: 'Second' })).data;
    const path = (key: string) => 'addresses/' + key + '/default';
    assert.equal((await u.call('addresses', { ...details, stateCode: '!' })).status, 400);
    assert.equal((await admin.call(path(second.id), { kind: 'shipping' })).status, 404);
    assert.equal((await u.call(path(second.id), { kind: 'both' })).status, 400);
    const pair = await Promise.all(
      [second.id, address.data.id].map((key) => u.call(path(key), { kind: 'shipping' })),
    );
    assert.deepEqual(
      pair.map((x) => x.status),
      [201, 201],
    );
    const [first, other] = (await u.call('addresses')).data;
    assert.equal(first.isDefaultShipping, true);
    assert.equal(other.isDefaultShipping, false);
    assert.equal((await u.call(path(other.id), { kind: 'billing' })).status, 201);
    const rows = (await u.call('addresses')).data;
    assert.equal(rows[0].id, first.id);
    assert.equal(rows[1].isDefaultBilling, true);
    assert.equal((await u.call('addresses/' + second.id, {}, 'DELETE')).status, 200);
  });
  assert.equal((await admin.call('addresses/' + address.data.id, details, 'PATCH')).status, 404);
  assert.equal((await admin.call('addresses/' + address.data.id, {}, 'DELETE')).status, 404);
  assert.equal((await u.call('delivery/999999')).data.status, 'UNCONFIGURED');
  const target = (await u.call('me')).data.id;
  const directory = 'admin/customers';
  await t.test('directory filters, deny staff targets, least privilege and audit', async () => {
    const reviewer = client(base);
    await reviewer.register();
    const rid = (await reviewer.call('me')).data.id;
    const role = randomUUID();
    const path = directory + '/' + target;
    const staff = 'admin/staff?account=';
    assert.equal((await u.call(staff + aid)).status, 403);
    assert.deepEqual((await admin.call(staff + target)).data.items, []);
    const access = (await admin.call(staff + aid)).data.items[0];
    assert.equal(access.id, aid);
    assert.deepEqual(Object.keys(access).sort(), [
      'firstName',
      'id',
      'permissions',
      'roles',
      'status',
    ]);
    assert.ok(access.permissions.includes('staff.read'));
    assert.equal(access.roles[0].name, 'ADMIN');
    assert.ok(await db.auditLog.count({ where: { entityId: aid, action: 'staff.view' } }));
    assert.equal((await u.call(directory)).status, 403);
    assert.equal((await u.call(path)).status, 403);
    assert.equal((await admin.call(directory + '/' + aid)).status, 404);
    assert.equal((await admin.call(directory + '?page=0')).status, 400);
    assert.equal((await admin.call(directory + '?email=private')).status, 400);
    const query = directory + '?account=' + target;
    const results = (await admin.call(query + '&status=ACTIVE')).data;
    assert.equal(results.more, false);
    assert.equal(results.items.length, 1);
    assert.deepEqual(Object.keys(results.items[0]).sort(), [
      'createdAt',
      'customerProfile',
      'id',
      'status',
    ]);
    assert.deepEqual(Object.keys(results.items[0].customerProfile), ['firstName']);
    assert.deepEqual((await admin.call(query + '&status=SUSPENDED')).data.items, []);
    assert.deepEqual((await admin.call(query + '&page=2')).data.items, []);
    await operator.query("insert into roles(id,name,description) values($1,$2,'Synthetic only')", [
      role,
      'DIR_' + role,
    ]);
    await operator.query(
      "insert into role_permissions select $1,id from permissions where key='customers.manage'",
      [role],
    );
    await operator.query('insert into user_roles select $1,$2,now()', [rid, role]);
    const record = (await reviewer.call(path)).data;
    assert.deepEqual(Object.keys(record).sort(), [
      'createdAt',
      'customerProfile',
      'id',
      'status',
      'verified',
    ]);
    assert.equal(
      await db.auditLog.count({
        where: { action: 'customer.view', actorUserId: rid, entityId: target },
      }),
      1,
    );
    await operator.query(
      "insert into role_permissions select $1,id from permissions where key='orders.read'",
      [role],
    );
    const expanded = (await reviewer.call(path)).data;
    assert.deepEqual(expanded.orders, []);
    assert.equal('wholesaleAccount' in expanded, false);
  });
  const application = {
    businessName: 'Fixture-' + randomUUID(),
    businessType: 'OTHER',
    addressId: address.data.id,
  };
  assert.equal((await admin.call('wholesale', application)).status, 404);
  const pending = await u.call('wholesale', application);
  assert.equal(pending.status, 201);
  const endpointReview = 'admin/wholesale/' + pending.data.id,
    decision = { decision: 'APPROVED', reason: 'Test only' };
  assert.equal((await u.call(endpointReview, decision)).status, 403);
  await t.test('encrypted proof, review gate, privilege, tamper and duplicate denial', async () => {
    const path = 'wholesale/' + pending.data.id + '/proof';
    const png = await sharp({
      create: { width: 10, height: 10, channels: 3, background: '#121212' },
    })
      .png()
      .toBuffer();
    const body = { content: png.toString('base64'), consent: true };
    assert.equal((await u.call(path, body)).status, 503);
    const key = randomBytes(32);
    app.get(Policies).proofKeys = { active: 'test', keys: new Map([['test', key]]) };
    app.get(Policies).proofMaxBytes = 65536;
    assert.equal((await admin.call(path, body)).status, 404);
    assert.equal((await u.call(path, { ...body, consent: false })).status, 400);
    assert.equal(
      (await u.call(path, { ...body, content: randomBytes(48).toString('base64') })).status,
      400,
    );
    const uploaded = await u.call(path, body);
    assert.equal(uploaded.status, 201);
    assert.equal((await u.call(path, body)).status, 409);
    const proof = await db.wholesaleDocument.findUniqueOrThrow({ where: { id: uploaded.data.id } });
    assert(!Buffer.from(proof.sealedContent!).includes(png));
    const route = 'admin/proofs/' + proof.id;
    assert.equal((await u.call(route, {})).status, 403);
    assert.equal((await admin.call(endpointReview, decision)).status, 409);
    app.get(Policies).proofKeys = { active: 'test', keys: new Map([['test', randomBytes(32)]]) };
    assert.equal((await admin.call(route, {})).status, 409);
    app.get(Policies).proofKeys = { active: 'test', keys: new Map([['test', key]]) };
    app.get(Policies).proofMaxBytes = 65536;
    const restrictedUser = client(base);
    await restrictedUser.register();
    const restrictedId = (await restrictedUser.call('me')).data.id;
    const role = randomUUID();
    await operator.query("insert into roles(id,name,description) values($1,$2,'Synthetic only')", [
      role,
      'PROOF_' + role.slice(0, 8),
    ]);
    await operator.query(
      "insert into role_permissions select $1,id from permissions where key in ('wholesale.read','wholesale.approve')",
      [role],
    );
    await operator.query('insert into user_roles select $1,$2,now()', [restrictedId, role]);
    assert.equal((await restrictedUser.call(route, {})).status, 403);
    const queue = 'admin/wholesale/applications';
    assert.equal((await u.call(queue)).status, 403);
    assert.equal((await admin.call(queue + '?page=0')).status, 400);
    const found = (await restrictedUser.call(queue + '?q=' + application.businessName)).data;
    assert.equal(found.items.length, 1);
    assert.equal(found.items[0].id, pending.data.id);
    assert.equal('documents' in found.items[0], false);
    const detail = (await restrictedUser.call(queue + '/' + pending.data.id)).data;
    assert.deepEqual(detail.documents, []);
    assert.deepEqual(Object.keys(detail.applicant), ['status']);
    assert.equal('history' in detail, false);
    assert.equal('contactPerson' in detail, false);
    assert.equal((await restrictedUser.call(endpointReview, decision)).status, 403);
    const file = await fetch(base + '/api/v1/' + route, {
      method: 'POST',
      headers: {
        cookie: admin.cookie(),
        origin: 'http://127.0.0.1:3000',
        'x-shree': '1',
        'content-type': 'application/json',
      },
      body: '{}',
    });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('cache-control'), 'no-store');
    assert.match(file.headers.get('content-disposition')!, /^attachment/);
    assert.equal((await sharp(Buffer.from(await file.arrayBuffer())).metadata()).width, 10);
  });
  await t.test(
    'retail periods, conflicts, coupon authorization, edit fencing and policy gate',
    async () => {
      const route = 'admin/retail-prices';
      const latest = async () => (await admin.call(route + '/' + unitId)).data.items[0].id;
      const price = { unitId, expectedId: await latest(), expected: '0.10', price: '0.11' };
      assert.equal((await u.call(route, price)).status, 403);
      assert.equal((await admin.call(route, { ...price, price: '0.001' })).status, 400);
      const pair = await Promise.all([admin.call(route, price), admin.call(route, price)]);
      assert.deepEqual(pair.map((x) => x.status).sort(), [201, 409]);
      assert.equal((await u.call('products/' + slug)).data.variants[0].units[0].price, '0.11');
      assert.equal(
        (
          await admin.call(route, {
            unitId,
            expectedId: await latest(),
            expected: '0.11',
            price: '0.10',
          })
        ).status,
        201,
      );
      assert.equal((await admin.call(route, price)).status, 409);
      const schedule = {
        ...price,
        expectedId: await latest(),
        effectiveAt: new Date(Date.now() + 86400000).toISOString(),
      };
      assert.equal((await admin.call(route, schedule)).status, 201);
      assert.equal((await admin.call(route, price)).status, 409);
      assert.equal((await u.call('products/' + slug)).data.variants[0].units[0].price, '0.10');
      const cancellation = 'admin/price-schedules/cancel';
      const body = { kind: 'RETAIL', unitId, expected: await latest() };
      assert.equal((await u.call(cancellation, body)).status, 403);
      assert.equal(
        (await admin.call(cancellation, { ...body, expected: schedule.expectedId })).status,
        409,
      );
      const cancel = () => admin.call(cancellation, body);
      assert.deepEqual(
        (await Promise.all([cancel(), cancel()])).map((x) => x.status).sort(),
        [201, 409],
      );
      const priceHistory = (await admin.call(route + '/' + unitId)).data.items;
      assert.ok(priceHistory[0].cancelledAt);
      assert.equal(priceHistory[1].validTo, null);
      await assert.rejects(
        db.retailPrice.update({ where: { id: body.expected }, data: { cancelledAt: null } }),
      );
      await assert.rejects(
        db.retailPrice.update({
          where: { id: schedule.expectedId },
          data: { cancelledAt: new Date(0) },
        }),
      );
      await assert.rejects(
        db.retailPrice.create({ data: { salesUnitId: unitId, unitPrice: '0.33' } }),
      );
      assert.equal((await admin.call(route, { ...schedule, price: '0.12' })).status, 201);
      assert.equal((await cancel()).status, 409);
      assert.equal((await u.call('products/' + slug)).data.variants[0].units[0].price, '0.10');
      const path = 'admin/promotions';
      const draft = {
        code: randomUUID(),
        name: 'Sample',
        type: 'PERCENTAGE',
        value: '2.50',
        startsAt: new Date(Date.now() - 3600000).toISOString(),
        endsAt: new Date(Date.now() + 86400000).toISOString(),
        minimumOrderAmount: null,
        maximumDiscount: '50.00',
        usageLimit: 5,
        perCustomerLimit: 2,
      };
      assert.equal((await u.call(path, draft)).status, 403);
      assert.equal((await admin.call(path, { ...draft, value: '100.01' })).status, 400);
      assert.equal((await admin.call(path, { ...draft, perCustomerLimit: 6 })).status, 400);
      const created = await admin.call(path, draft);
      assert.equal(created.status, 201);
      const row = created.data;
      const where = path + '/' + row.id;
      const history = where + '/history';
      assert.equal((await u.call(history)).status, 403);
      assert.equal(
        (await admin.call(path + '?q=' + draft.code + '&status=DRAFT')).data.rows[0].id,
        row.id,
      );
      assert.deepEqual(
        (await admin.call(path + '?q=' + draft.code + '&status=ACTIVE')).data.rows,
        [],
      );
      assert.equal((await admin.call(path + '?status=bad')).status, 400);
      const activity = (await admin.call(history)).data;
      assert.deepEqual(activity.items, []);
      assert.equal(activity.changes[0].action, 'coupon.create');

      const change = (revision: string, status = 'ACTIVE') =>
        admin.call(where + '/status', { revision, status });
      assert.equal((await change(row.updatedAt)).status, 503);
      const edit = { revision: row.updatedAt, draft: { ...draft, value: '3.25' } };
      const updated = await admin.call(where, edit, 'PATCH');
      assert.equal(updated.status, 200);
      assert.equal((await admin.call(where, edit, 'PATCH')).status, 409);
      const policies = app.get(Policies);
      policies.settlement = {
        holdMinutes: 10,
        retailCoupon: 'NET_BEFORE_TAX_CONSUME_ON_ORDER',
        deliveryFee: () => null,
        rates: () => null,
      };
      try {
        const active = await change(updated.data.updatedAt);
        assert.equal(active.data.status, 'ACTIVE');
        assert.equal(
          (await admin.call(where, { ...edit, revision: active.data.updatedAt }, 'PATCH')).status,
          409,
        );
        assert.equal((await change(active.data.updatedAt, 'PAUSED')).data.status, 'PAUSED');
        assert.equal((await admin.call(path + '?page=0')).status, 400);
        assert.equal((await admin.call(path)).data.rows[0].id, row.id);
      } finally {
        policies.settlement = undefined;
      }
    },
  );
  const bands = [
    { minimum: '4', price: '0.09' },
    { minimum: '5', price: '0.08' },
  ];
  assert.equal(
    (await admin.call('admin/tiers', { unitId, bands: [bands[1], bands[0]] })).status,
    409,
  );
  assert.equal((await admin.call('admin/tiers', { unitId, bands })).status, 201);
  await t.test('tier history, stale writers and future conflicts', async () => {
    const route = 'admin/tiers/' + unitId;
    assert.equal((await u.call(route)).status, 403);
    const current = async () => (await admin.call(route)).data.items;
    const expected = (await current())[0].id;
    assert.equal(
      (await admin.call('admin/tiers', { unitId, bands, expected, bad: true })).status,
      400,
    );
    const replace = () => admin.call('admin/tiers', { unitId, bands, expected });
    assert.deepEqual(
      (await Promise.all([replace(), replace()])).map((x) => x.status).sort(),
      [201, 409],
    );
    const items = await current();
    assert.equal(items.length, 4);
    assert.equal(items[2].validTo, items[0].validFrom);
    assert.equal(items[0].maximumQuantity, items[1].minimumQuantity);
    const scheduled = {
      unitId,
      bands,
      expected: items[0].id,
      effectiveAt: new Date(Date.now() + 86400000).toISOString(),
    };
    assert.equal((await admin.call('admin/tiers', scheduled)).status, 201);
    assert.equal(
      (await admin.call('admin/tiers', { ...scheduled, expected: (await current())[0].id })).status,
      409,
    );
    const head = (await current())[0];
    const cancel = () =>
      admin.call('admin/price-schedules/cancel', { unitId, kind: 'WHOLESALE', expected: head.id });
    const attempts = await Promise.all([cancel(), cancel()]);
    assert.deepEqual(attempts.map((x) => x.status).sort(), [201, 409]);
    assert.equal(attempts.find((x) => x.status === 201)!.data.cancelled, 2);
    const reset = await current();
    assert.equal(reset[0].id, items[0].id);
    assert.equal(reset[0].validTo, null);
    assert.equal(reset[1].validTo, null);
    assert.ok(reset[4].cancelledAt && reset[5].cancelledAt);
    assert.equal((await admin.call('admin/tiers', scheduled)).status, 201);
    assert.equal((await cancel()).status, 409);
  });
  const readTiers = async () => (await u.call('products/' + slug)).data.variants[0].units[0].tiers;
  assert.deepEqual(await readTiers(), []);
  const rfq = { addressId: address.data.id, lines: [{ unitId, quantity: '5' }], notes: 'Test RFQ' };
  assert.equal((await u.call('rfqs', rfq)).status, 403);
  const proofId = (await u.call('wholesale')).data.documents[0].id;
  const reviews = await Promise.all([
    admin.call(endpointReview, decision),
    admin.call(endpointReview, decision),
  ]);
  assert.deepEqual((await admin.call(directory + '/' + target)).data.wholesaleAccount, {
    status: 'ACTIVE',
  });
  assert.equal((await admin.call('admin/proofs/' + proofId, {})).status, 404);
  assert.deepEqual(reviews.map((x) => x.status).sort(), [201, 409]);
  assert.equal((await u.call('me')).status, 401);
  await u.call('auth/login', { email, password });
  assert.equal((await readTiers()).length, 2);
  assert.equal((await u.call('cart')).data.subtotal, '11.39');
  assert.equal((await u.call('rfqs', rfq)).status, 201);
  assert.equal((await u.call('rfqs')).data[0].items[0].skuSnapshot, sku);
  await t.test('staff revision, owner, expiry, concurrent single-use conversion', async (t) => {
    const zone = randomUUID();
    await operator.query(
      "insert into delivery_zones(id,name,delivery_charge,updated_at) values($1,'Synthetic quote',1.11,now())",
      [zone],
    );
    t.after(async () => {
      await operator.query('delete from delivery_zones where id=$1', [zone]);
    });
    await operator.query(
      "insert into delivery_pin_codes(id,delivery_zone_id,pincode) values(gen_random_uuid(),$1,'999999')",
      [zone],
    );
    const policy = {
      holdMinutes: 15,
      deliveryFee: () => '1.11',
      rates: () => [{ componentType: 'CESS' as const, rate: '1.00' }],
    };
    const user = (await u.call('me')).data,
      staff = (await admin.call('me')).data;
    const svc = app.get(Quotes);
    const input = {
      requestId: (await u.call('rfqs')).data[0].id,
      addressId: address.data.id,
      prices: [{ unitId, unitPrice: '0.07' }],
      validUntil: new Date(Date.now() + 60000),
      terms: 'Synthetic fixture',
    };
    assert.throws(() => svc.issue(user, input, policy));
    await assert.rejects(svc.issue(staff, { ...input, validUntil: new Date(0) }, policy));
    assert.equal((await u.call('admin/quotes/preview', input)).status, 403);
    assert.equal((await admin.call('admin/quotes/preview', input)).status, 503);
    app.get(Policies).settlement = policy;
    const preview = await admin.call('admin/quotes/preview', input);
    assert.equal(preview.status, 201);
    const draft = { ...input, digest: preview.data.digest };
    assert.equal((await admin.call('admin/quotes', { ...draft, terms: 'Edited' })).status, 409);
    const prior = (await admin.call('admin/quotes', draft)).data;
    assert.equal((await admin.call('admin/quotes', draft)).status, 409);
    assert.equal((await admin.call('quotes/' + prior.id + '/decline', {})).status, 404);
    assert.equal((await u.call('rfqs/' + input.requestId)).data.quotations[0].id, prior.id);
    assert.equal((await admin.call('admin/quotes/' + prior.id + '/withdraw', {})).status, 201);
    const revised = await svc.issue(staff, { ...input, terms: 'Revised test terms' }, policy);
    assert.equal(revised.version, 2);
    await assert.rejects(svc.accept(user.id, prior.id, input.addressId, policy));
    await assert.rejects(svc.accept(staff.id, revised.id, input.addressId, policy));
    const accept = () => svc.accept(user.id, revised.id, input.addressId, policy);
    const [first, replay] = await Promise.all([accept(), accept()]);
    assert.equal(first, replay);
    assert.equal(
      (await u.call('quotes/' + revised.id + '/accept', { addressId: input.addressId })).data,
      first,
    );
    assert.equal((await u.call('admin/rfqs?page=1')).status, 403);
    assert.equal((await admin.call('admin/rfqs?page=0')).status, 400);
    assert.equal(
      (await admin.call('admin/rfqs?status=CLOSED&q=' + sku)).data[0].id,
      input.requestId,
    );
    assert.equal((await u.call('rfqs?q=' + sku + '&page=2')).data.items.length, 0);
    const due = await u.call('rfqs', rfq);
    const expiring = await svc.issue(staff, { ...input, requestId: due.data.id }, policy);
    await operator.query(
      "update quotations set created_at=now()-interval '2 days',sent_at=now()-interval '2 days',valid_until=now()-interval '1 day' where id=$1",
      [expiring.id],
    );
    await assert.rejects(svc.accept(user.id, expiring.id, input.addressId, policy));
    await Promise.all([svc.sweep(), svc.sweep()]);
    const expired = (await u.call('rfqs/' + due.data.id)).data;
    assert.equal(expired.status, 'UNDER_REVIEW');
    assert.equal(expired.quotations[0].status, 'EXPIRED');
    assert.equal(
      await db.quotationStatusHistory.count({
        where: { quotationId: expiring.id, newStatus: 'EXPIRED' },
      }),
      1,
    );
    assert.equal(
      await db.notificationOutbox.count({
        where: { aggregateId: expiring.id, eventType: 'quote.expired' },
      }),
      1,
    );
    const another = await u.call('rfqs', rfq);
    const declined = await svc.issue(staff, { ...input, requestId: another.data.id }, policy);
    assert.equal((await u.call('quotes/' + declined.id + '/decline', {})).status, 201);
    await assert.rejects(svc.accept(user.id, declined.id, input.addressId, policy));
    assert.equal(
      await db.order.count({
        where: { quotationId: revised.id, customerSegmentSnapshot: 'WHOLESALE' },
      }),
      1,
    );
    assert.equal(
      (
        await db.inventoryLevel.findFirstOrThrow({ where: { variantId } })
      ).reservedQuantity.toFixed(),
      '5',
    );
    await operator.query('update stock_reservations set expires_at=$2 where order_id=$1', [
      first,
      new Date(0),
    ]);
    assert(await app.get(Payments).expire(first));
    await t.test(
      'two expiry workers pass a failing row and drain 51 reservations and 51 offers once',
      async () => {
        assert.equal((await move('51')).status, 201);
        await exerciseBacklog(
          db,
          operator,
          app.get(Checkout),
          staff,
          policy,
          input.requestId,
          async () => (await admin.call('admin/diagnostics')).data,
        );
        assert.equal((await move('-51')).status, 201);
      },
    );
  });
  await t.test(
    'account review history, concurrent suspension and fenced reinstatement',
    async () => {
      const queue = 'admin/wholesale/accounts';
      const detail = async () => (await admin.call(queue + '/' + pending.data.id)).data;
      const active = await detail();
      assert.equal(
        active.history.some((x: { action: string }) => x.action === 'wholesale.APPROVED'),
        true,
      );
      assert.ok(active.applicant.quotationRequests.length);
      const suspend = (expected: string) =>
        admin.call(endpointReview, { ...decision, decision: 'SUSPENDED', expected });
      const first = active.account.updatedAt;
      assert.deepEqual(
        (await Promise.all([suspend(first), suspend(first)])).map((x) => x.status).sort(),
        [201, 409],
      );
      const suspended = (
        await admin.call(queue + '?status=SUSPENDED&q=' + application.businessName)
      ).data.items[0];
      assert.equal(suspended.id, pending.data.id);
      const resume = { ...decision, decision: 'REINSTATED', expected: suspended.account.updatedAt };
      assert.equal((await admin.call(endpointReview, resume)).status, 201);
      assert.equal((await admin.call(endpointReview, resume)).status, 409);
      assert.equal((await suspend(first)).status, 409);
      const restored = await detail();
      assert.match(restored.reviewNotes, /REINSTATED/);
      assert.equal((await suspend(restored.account.updatedAt)).status, 201);
    },
  );
  await u.call('auth/login', { email, password });
  assert.deepEqual(await readTiers(), []);
  assert.equal((await u.call('rfqs')).status, 403);
  await t.test(
    'preview, final stock race, submit replay, signed webhook dedupe, expiry and late success',
    async (t) => {
      const checkout = app.get(Checkout),
        payments = app.get(Payments);
      const uid = (await u.call('me')).data.id;
      const addressId = address.data.id;
      assert.equal((await admin.call('checkout/preview', { addressId })).status, 404);
      assert.equal((await u.call('checkout/preview', { addressId })).data.total, null);
      const zone = randomUUID();
      await operator.query(
        "insert into delivery_zones(id,name,delivery_charge,updated_at) values($1,'Synthetic only',1.11,now())",
        [zone],
      );
      t.after(async () => {
        await operator.query('delete from delivery_zones where id=$1', [zone]);
      });
      await operator.query(
        "insert into delivery_pin_codes(id,delivery_zone_id,pincode) values(gen_random_uuid(),$1,'999999')",
        [zone],
      );
      const policy = {
        holdMinutes: 15,
        deliveryFee: () => '1.11',
        rates: () => [{ componentType: 'CESS' as const, rate: '1.00' }],
      };
      const other = (await admin.call('addresses', details)).data.id;
      assert.equal((await admin.call('cart/items', { unitId, quantity: '15' })).status, 201);
      const before = await checkout.preview(uid, addressId, policy);
      // 0.50 + 10.99 + 1.11 + per-line tax 0.01 + 0.11 + 0.01
      assert.equal(before.tax, '0.13');
      assert.equal(before.total, '12.73');
      const first = { addressId, digest: before.digest!, submissionKey: randomUUID() };
      const second = {
        addressId: other,
        digest: (await checkout.preview(aid, other, policy)).digest!,
        submissionKey: randomUUID(),
      };
      await assert.rejects(checkout.place(uid, { ...first, digest: 'stale' }, policy));
      const balance = () => db.inventoryLevel.findFirstOrThrow({ where: { variantId } });
      assert.equal((await balance()).reservedQuantity.toFixed(), '0');
      const race = await Promise.allSettled([
        checkout.place(uid, first, policy),
        checkout.place(aid, second, policy),
      ]);
      assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1);
      const buyer = race[0].status === 'fulfilled' ? u : admin;
      const user = buyer === u ? uid : aid,
        own = buyer === u ? first : second;
      const orderId = await checkout.place(user, own, policy);
      await t.test('order search and customer isolation', async () => {
        const number = (await buyer.call('orders/' + orderId)).data.orderNumber;
        const search = 'order-history?q=' + number + '&status=PENDING_PAYMENT';
        assert.equal((await buyer.call(search)).data.items[0].id, orderId);
        assert.equal((await (buyer === u ? admin : u).call(search)).data.items.length, 0);
        assert.equal((await u.call('admin/' + search)).status, 403);
        assert.equal((await admin.call('admin/' + search)).data.items[0].id, orderId);
        assert.equal((await admin.call('admin/' + search + '&page=2')).data.items.length, 0);
        assert.equal((await admin.call('admin/order-history?status=BAD')).status, 400);
      });
      assert.equal((await balance()).reservedQuantity.toFixed(), '15');
      assert(await checkBalance(db, (await balance()).id));
      assert.equal((await (buyer === u ? admin : u).call('orders/' + orderId)).status, 404);
      const secret = randomBytes(32).toString('hex');
      async function eventFor(key: string, overrides: Record<string, unknown> = {}) {
        const providerOrderId = randomUUID();
        const attempt = await db.paymentAttempt.update({
          where: { idempotencyKey: key },
          data: { providerOrderId, status: 'PENDING' },
        });
        const payload = Buffer.from(
          JSON.stringify({
            event: 'payment.captured',
            payload: {
              payment: {
                entity: {
                  id: randomUUID(),
                  order_id: providerOrderId,
                  amount: attempt.amount.mul(100).toNumber(),
                  currency: 'INR',
                  status: 'captured',
                  captured: true,
                  ...overrides,
                },
              },
            },
          }),
        );
        const signature = createHmac('sha256', secret).update(payload).digest('hex');
        await assert.rejects(payments.receive(payload, 'invalid', randomUUID(), secret));
        return (key: string) => payments.receive(payload, signature, key, secret);
      }
      const capture = await eventFor(orderId);
      await t.test('callback signature and ownership cannot confer capture', async () => {
        const before = await db.paymentAttempt.findUniqueOrThrow({
          where: { idempotencyKey: orderId },
        });
        const customer = (await buyer.call('me')).data.id;
        const payment = randomUUID();
        const input = {
          razorpay_order_id: before.providerOrderId!,
          razorpay_payment_id: payment,
          razorpay_signature: createHmac('sha256', secret)
            .update(before.providerOrderId + '|' + payment)
            .digest('hex'),
        };
        assert.equal((await buyer.call('payments/razorpay/callback', input)).status, 503);
        await assert.rejects(payments.checkCallback(randomUUID(), input, secret));
        await assert.rejects(
          payments.checkCallback(customer, { ...input, razorpay_order_id: randomUUID() }, secret),
        );
        await assert.rejects(
          payments.checkCallback(customer, { ...input, razorpay_payment_id: randomUUID() }, secret),
          /Invalid signature/,
        );
        for (let i = 0; i < 2; i++)
          assert.deepEqual(await payments.checkCallback(customer, input, secret), {
            status: 'VERIFICATION_PENDING',
          });
        assert.deepEqual(
          await db.paymentAttempt.findUniqueOrThrow({ where: { id: before.id } }),
          before,
        );
        assert.equal((await balance()).reservedQuantity.toFixed(), '15');
      });
      const event = randomUUID();
      await Promise.all([capture(event), capture(event), capture(randomUUID())]);
      assert.equal((await balance()).onHandQuantity.toFixed(), '6');
      assert.equal((await balance()).reservedQuantity.toFixed(), '0');
      assert.equal(
        await db.paymentTransaction.count({ where: { paymentAttempt: { orderId } } }),
        1,
      );
      assert.equal((await buyer.call('orders/' + orderId)).data.paymentStatus, 'PAID');
      await t.test('payment read-back binds references without settlement writes', async () => {
        const actor = (await admin.call('me')).data;
        const before = await db.paymentAttempt.findUniqueOrThrow({
          where: { idempotencyKey: orderId },
        });
        const data = {
          order_id: before.providerOrderId,
          id: before.providerPaymentId,
          currency: 'INR',
          amount: before.amount.mul(100).toNumber(),
          status: 'captured',
          captured: true,
        };
        const check = (input: unknown) =>
          payments.compareCapture(actor, before.id, { lookup: async () => input });
        await assert.rejects(payments.compareCapture(actor, before.id), /disabled/);
        await assert.rejects(
          payments.compareCapture({ ...actor, permissions: [] }, before.id, {
            lookup: async () => data,
          }),
        );
        assert.equal((await check(data)).result, 'MATCH');
        for (const bad of [
          { amount: data.amount + 1 },
          { currency: 'USD' },
          { id: randomUUID() },
          { order_id: randomUUID() },
        ])
          assert.equal((await check({ ...data, ...bad })).result, 'MISMATCH');
        assert.equal((await check({})).result, 'UNKNOWN');
        const failed = await payments.compareCapture(actor, before.id, {
          lookup: async () => {
            throw Error('sensitive transport error');
          },
        });
        assert.deepEqual(failed, { result: 'UNKNOWN' });
        assert.deepEqual(
          await db.paymentAttempt.findUniqueOrThrow({ where: { id: before.id } }),
          before,
        );
        assert.equal(
          await db.auditLog.count({
            where: { entityId: before.id, action: 'payment.lookup.MATCH' },
          }),
          1,
        );
      });
      await t.test('invoice issuance, guarded fulfillment and in-app updates', async (t) => {
        const staff = (await admin.call('me')).data;
        const issue = () =>
          app.get(Invoicing).issue(staff, orderId, {
            financialYear: 'SYNTHETIC',
            prefix: 'TEST',
            seller: { name: 'Test only' },
          });
        const [a, b] = await Promise.all([issue(), issue()]);
        assert.equal(a, b);
        const inv = await db.invoice.findUniqueOrThrow({
          where: { id: a },
          include: { charges: { include: { taxLines: true } } },
        });
        assert.equal(inv.charges[0].taxLines.length, 1);
        assert(inv.grandTotal.eq(inv.taxAmount.add(inv.taxableAmount)));
        const advance = (to: string) =>
          admin.call('admin/orders/' + orderId, { to, assignment: 'Test courier' });
        assert.equal((await u.call('admin/orders/' + orderId, { to: 'PROCESSING' })).status, 403);
        assert.equal((await advance('PACKED')).status, 409);
        const runs = await Promise.all([advance('PROCESSING'), advance('PROCESSING')]);
        assert.deepEqual(runs.map((r) => r.status).sort(), [201, 409]);
        for (const stage of ['PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'])
          assert.equal((await advance(stage)).status, 201);
        assert.equal(await db.shipment.count({ where: { orderId } }), 1);
        const alerts = (await buyer.call('notifications')).data as {
          id: string;
          subject: string;
        }[];

        const number = (await buyer.call('orders/' + orderId)).data.orderNumber;
        assert.equal(alerts.filter((a) => a.subject === number).length, 6);
        assert.equal((await u.call('admin/notifications')).status, 403);
        const events = (await admin.call('admin/notifications?view=UNREAD')).data.items.filter(
          (v: { subject: string }) => v.subject === number,
        );
        assert.equal(events.length, 1);
        assert.equal((await u.call('notifications/' + events[0].id + '/read', {})).data.count, 0);
        assert.equal(
          (await admin.call('notifications/' + events[0].id + '/read', {})).data.count,
          1,
        );
        assert.equal(
          (await admin.call('admin/notifications?view=READ')).data.items[0].id,
          events[0].id,
        );
        const read = 'notifications/' + alerts[0].id + '/read';
        assert.equal((await (buyer === u ? admin : u).call(read, {})).data.count, 0);
        assert.equal((await buyer.call(read, {})).data.count, 1);
        assert.equal((await buyer.call(read, {})).data.count, 0);
        await t.test('delivery leases, backoff and provider replay', async () => {
          const queue = app.get(Dispatch),
            key = 'payment.captured.' + orderId;
          let calls = 0;
          const adapter = {
            send: async (input: { key: string }) => {
              assert.equal(input.key, key);
              if (++calls === 1) throw Error('sensitive provider detail');
              return { key, status: 'ACCEPTED' as const };
            },
          };
          const run = () => queue.deliver(key, adapter);
          assert.deepEqual((await Promise.all([run(), run()])).sort(), ['PENDING', 'SKIPPED']);
          assert.equal(await run(), 'SKIPPED');
          const job = await db.notificationOutbox.update({
            where: { idempotencyKey: key },
            data: { availableAt: new Date(0) },
          });
          assert.equal(job.lastError, 'Delivery unavailable');
          assert.equal(await run(), 'PROCESSED');
          assert.equal(await run(), 'SKIPPED');
          assert.equal(calls, 2);
          const stale = 'order.create.' + orderId;
          await db.notificationOutbox.update({
            where: { idempotencyKey: stale },
            data: { status: 'PROCESSING', attemptCount: 5, availableAt: new Date(0) },
          });
          const retry = () =>
            queue.deliver(stale, {
              send: async () => {
                calls++;
                return { key: stale, status: 'ACCEPTED' as const };
              },
            });
          assert.deepEqual((await Promise.all([retry(), retry()])).sort(), ['FAILED', 'SKIPPED']);
          const rejectedKey = 'order.DELIVERED.' + orderId;
          assert.equal(
            await queue.deliver(rejectedKey, {
              send: async () => ({ key: rejectedKey, status: 'PERMANENT' }),
            }),
            'FAILED',
          );
          assert.equal(await queue.deliver(rejectedKey, adapter), 'SKIPPED');
          const endpoint = 'admin/diagnostics';
          assert.equal((await u.call(endpoint)).status, 403);
          const health = (await admin.call(endpoint)).data;
          assert.equal(health.reservations.enabled, false);
          assert.equal(health.quotations.lastSuccess, null);
          assert.ok(health.outbox.exhausted >= 1);
          assert.equal(health.outbox.external, false);
          assert.equal(health.financial.polling, false);
          assert.doesNotMatch(
            JSON.stringify(health),
            /idempotencyKey|noticeId|payload|lastError|userId/,
          );
          assert.equal(calls, 2);
        });
        assert.equal((await buyer.call('orders/' + orderId)).data.status, 'DELIVERED');
        assert.equal((await u.call('admin/reports')).status, 403);
        await t.test('restricted IST reporting, bounded ranges and safe CSV audit', async () => {
          const report = await admin.call('admin/reports');
          assert.equal(report.status, 200);
          assert.equal(report.data.days.length, 30);
          const endpoint = 'admin/reports/activity';
          assert.equal((await u.call(endpoint)).status, 403);
          assert.equal((await admin.call(endpoint + '?from=2020-01-01&to=2021-12-01')).status, 400);
          const empty = (await admin.call(endpoint + '?from=2024-02-29&to=2024-02-29')).data;
          assert.deepEqual(empty.orders, []);
          assert.equal(empty.payments.captured, '0.00');
          const detail = (await admin.call(endpoint)).data;
          const expected = await db.paymentTransaction.aggregate({
            where: {
              transactionType: 'CAPTURE',
              status: 'SUCCESS',
              createdAt: {
                gte: new Date(detail.from + 'T00:00:00+05:30'),
                lt: new Date(Date.parse(detail.to + 'T00:00:00+05:30') + 86400000),
              },
              paymentAttempt: {
                currencyCode: 'INR',
                order: { currencyCode: 'INR', salesChannel: 'ONLINE' },
              },
            },
            _sum: { amount: true },
          });
          assert.equal(detail.payments.captured, expected._sum.amount!.toFixed(2));
          const snapshot = await db.order.findUniqueOrThrow({
            where: { id: orderId },
            include: { items: true },
          });
          assert.equal(snapshot.customerSegmentSnapshot, 'RETAIL');
          await assert.rejects(
            operator.query("update orders set customer_segment_snapshot='WHOLESALE' where id=$1", [
              orderId,
            ]),
          );
          assert.equal(snapshot.items[0].categorySlugSnapshot, slug);
          assert.ok(detail.inventory.movements > 0 && detail.customers > 0);
          assert.equal(
            detail.segments.reduce((n: number, x: { count: number }) => n + x.count, 0),
            report.data.orders,
          );
          assert.equal(empty.placed, '0.00');
          assert.ok(detail.categories.length > 0);
          await assert.rejects(
            db.order.update({
              where: { id: orderId },
              data: { customerSegmentSnapshot: 'WHOLESALE' },
            }),
          );
          assert.equal(
            detail.orders.reduce((n: number, r: { count: number }) => n + r.count, 0),
            report.data.orders,
          );
          assert.ok(detail.top.length > 0 && detail.top.length <= 10);
          assert.equal(JSON.stringify(detail).includes('userId'), false);

          assert(report.data.count >= 1);
          assert.equal(
            (await admin.call('admin/reports?from=2024-02-29&to=2024-02-29')).data.gross,
            '0.00',
          );
          assert.equal((await admin.call('admin/reports?from=2023-02-29')).status, 400);
          assert.equal(
            (await admin.call('admin/reports?from=2024-01-01&to=2026-01-01')).status,
            400,
          );
          assert.equal((await u.call('admin/audit')).status, 403);
          assert.equal((await u.call('admin/reports.csv')).status, 403);
          const csv = await fetch(base + '/api/v1/admin/reports.csv', {
            headers: { cookie: admin.cookie() },
          });
          assert.equal(csv.status, 200);
          assert.match(csv.headers.get('content-disposition')!, /attachment/);
          const rows = (await csv.text()).trim().split('\r\n');
          assert.equal(rows.length, 31);
          for (const row of rows.slice(1))
            assert.match(row, /^\d{4}-\d{2}-\d{2},\d+,\d+,\d+,\d+\.\d{2}$/);
          const entries = (await admin.call('admin/audit?action=reports.export')).data;
          assert.equal(entries[0].actorUserId, staff.id);
          assert(!('beforeData' in entries[0]));
        });
        await t.test(
          'competing claims, inspection, line and capture caps and refund replay',
          async (t) => {
            const returns = app.get(Returns);
            const line = await db.orderItem.findFirstOrThrow({
              where: { orderId },
              orderBy: { quantityBase: 'desc' },
            });
            const policy = {
              eligible: () => true,
              refundable: ({ returnedBase }: { returnedBase: string }) =>
                line.lineTotal.times(returnedBase).div(line.quantityBase).toFixed(2),
            };
            const claim = {
              orderId,
              itemId: line.id,
              quantityBase: line.quantityBase.toFixed(),
              reason: 'Test case',
            };
            await assert.rejects(returns.request(user === uid ? aid : uid, claim, policy));
            await assert.rejects(
              returns.request(user, claim, { ...policy, eligible: () => false }),
            );
            for (const quantityBase of ['0', '0.1', '999'])
              await assert.rejects(returns.request(user, { ...claim, quantityBase }, policy));
            const request = () => returns.request(user, claim, policy);
            assert.equal((await buyer.call('returns', claim)).status, 503);
            app.get(Policies).returns = policy;
            const denied = (await buyer.call('returns', claim)).data;
            assert.ok(denied);
            assert.equal(
              (await (buyer === u ? admin : u).call('orders/' + orderId + '/returns')).data.rows
                .length,
              0,
            );
            assert.equal((await u.call('admin/returns')).status, 403);
            assert.equal((await u.call('admin/returns/' + denied + '/refund', {})).status, 403);
            await returns.advance(staff, denied, 'REJECTED', 'Test rejection');
            const ref = (await db.returnRequest.findUniqueOrThrow({ where: { id: denied } }))
              .requestNumber;
            const filter = 'admin/returns?q=' + ref;
            assert.equal((await admin.call(filter + '&from=2031-01-01&to=2030-01-01')).status, 400);
            assert.deepEqual((await admin.call(filter + '&to=2001-01-01')).data.rows, []);
            assert.ok((await admin.call(filter)).data.rows[0].history.length);

            assert.equal((await admin.call(filter + '&status=REJECTED')).data.rows[0].id, denied);
            assert.deepEqual((await admin.call(filter + '&page=2')).data.rows, []);
            assert.deepEqual((await admin.call(filter + '&status=REQUESTED')).data.rows, []);
            assert.equal((await admin.call(filter + '&status=bogus')).status, 400);
            assert.equal((await admin.call('admin/returns?q=%25')).status, 400);
            await t.test(
              'definitive refund failure requires review and never auto-reissues',
              async () => {
                const failedClaim = await returns.request(
                  user,
                  { ...claim, quantityBase: '1' },
                  policy,
                );
                await returns.advance(staff, failedClaim, 'APPROVED', 'Synthetic approval');
                await returns.advance(staff, failedClaim, 'RECEIVED', 'Synthetic receipt');
                await returns.advance(staff, failedClaim, 'INSPECTED', 'Synthetic review', {
                  condition: 'DAMAGED',
                  note: 'Test only',
                });
                const key = await returns.stageRefund(staff, failedClaim, policy);
                let sends = 0;
                const run = () =>
                  app.get(RefundSettlement).run(staff, key, {
                    initiate: async (input) => {
                      sends++;
                      return { ...input, status: 'FAILED', reference: randomUUID() };
                    },
                    lookup: async () => {
                      throw Error('Unexpected lookup');
                    },
                  });
                assert.equal(await run(), 'FAILED');
                assert.equal(await run(), 'FAILED');
                assert.equal(sends, 1);
                assert.equal(
                  (await admin.call('admin/refunds?status=FAILED')).data.rows[0].id,
                  key,
                );
                assert.equal((await buyer.call('orders/' + orderId)).data.paymentStatus, 'PAID');
                await assert.rejects(request());
              },
            );
            claim.quantityBase = line.quantityBase.minus(1).toFixed();
            const submissions = await Promise.allSettled([request(), request()]);
            assert.equal(submissions.filter((x) => x.status === 'fulfilled').length, 1);
            const row = await db.returnRequest.findFirstOrThrow({
              where: { orderId, status: 'REQUESTED' },
            });
            const restricted = { ...staff, permissions: [] };
            assert.throws(() => returns.advance(restricted, row.id, 'APPROVED', 'Test decision'));
            assert.throws(() => returns.stageRefund(restricted, row.id, policy));
            await assert.rejects(returns.stageRefund(staff, row.id, policy));
            assert.equal(
              (
                await admin.call('admin/returns/' + row.id, {
                  to: 'APPROVED',
                  reason: 'Test decision',
                })
              ).status,
              201,
            );
            await returns.advance(staff, row.id, 'RECEIVED', 'Test receipt');
            await assert.rejects(returns.advance(staff, row.id, 'INSPECTED', 'No condition'));
            await returns.advance(staff, row.id, 'INSPECTED', 'Test review', {
              condition: 'DEFECTIVE',
              note: 'Fixture only',
            });
            await assert.rejects(
              returns.stageRefund(staff, row.id, { ...policy, refundable: () => '9999.00' }),
              /balance/,
            );
            const attempt = await db.paymentAttempt.findFirstOrThrow({
              where: { orderId, status: 'CAPTURED' },
            });
            const prior = await db.refund.create({
              data: { paymentAttemptId: attempt.id, provider: 'RAZORPAY', amount: attempt.amount },
            });
            const stage = () => returns.stageRefund(staff, row.id, policy);
            for (const status of ['PENDING', 'PROCESSING', 'SUCCEEDED'] as const) {
              await db.refund.update({ where: { id: prior.id }, data: { status } });
              await assert.rejects(stage(), /balance/);
            }
            await db.refund.update({ where: { id: prior.id }, data: { status: 'FAILED' } });
            const [a, b] = await Promise.all([stage(), stage()]);
            assert.equal(a, b);
            assert.equal((await admin.call('admin/returns/' + row.id + '/refund', {})).data, a);
            assert.equal(
              (await admin.call('admin/returns/' + row.id + '/refund', { amount: '10' })).status,
              400,
            );
            assert.equal(
              (await buyer.call('orders/' + orderId + '/returns')).data.rows[0].status,
              'REFUND_PENDING',
            );
            assert.equal(
              await db.refund.count({ where: { returnRequestId: row.id, status: 'PENDING' } }),
              1,
            );
            await t.test(
              'uncertain refund remains held and authenticated replay resolves once',
              async () => {
                const settlement = app.get(RefundSettlement);
                const reference = randomUUID();
                let calls = 0,
                  match = false;
                const adapter = {
                  initiate: async () => {
                    calls++;
                    throw Error('Test timeout');
                  },
                  lookup: async (input: object) => ({
                    ...input,
                    reference,
                    status: 'SUCCEEDED',
                    ...(match ? {} : { amount: '9999.00' }),
                  }),
                };
                const reconcile = () => settlement.run(staff, a, adapter);
                const path = 'admin/refunds/' + a + '/lookup';
                const check = () => admin.call(path, {});
                assert.equal((await check()).status, 503);
                const policies = app.get(Policies);
                policies.refundLookup = adapter;
                assert.equal((await check()).status, 409);
                assert.equal((await u.call(path, {})).status, 403);
                for (const permission of ['payments.read', 'payments.refund'])
                  await assert.rejects(
                    settlement.lookupOnly({ ...staff, permissions: [permission] }, a, adapter),
                    /Permission/,
                  );
                assert.equal((await admin.call(path, { status: 'SUCCEEDED' })).status, 400);
                await assert.rejects(settlement.run(restricted, a, adapter));
                await assert.rejects(reconcile(), /Verify/);
                await assert.rejects(reconcile(), /Verify/);
                assert.equal(
                  (await db.refund.findUniqueOrThrow({ where: { id: a } })).status,
                  'PROCESSING',
                );
                assert.equal((await u.call('admin/refunds')).status, 403);
                assert.equal((await admin.call('admin/refunds?status=invalid')).status, 400);
                const held = (await admin.call('admin/refunds?status=PROCESSING')).data.rows[0];
                assert.equal(held.id, a);
                assert(!('providerRefundId' in held));
                assert(!('providerPaymentId' in held.paymentAttempt));
                for (const bad of [
                  { payment: randomUUID() },
                  { currency: 'USD' },
                  { key: randomUUID() },
                  { amount: '1.01' },
                  { status: 'UNKNOWN' },
                ]) {
                  policies.refundLookup = {
                    lookup: async (input) => ({ ...input, status: 'SUCCEEDED', reference, ...bad }),
                  };
                  assert.equal((await check()).status, 409);
                }
                match = true;
                const pending = await settlement.run(staff, a, {
                  ...adapter,
                  lookup: async (input) => ({ ...input, reference, status: 'PROCESSING' }),
                });
                assert.equal(pending, 'PROCESSING');
                await assert.rejects(
                  settlement.run(staff, a, {
                    ...adapter,
                    lookup: async (input) => ({
                      ...input,
                      reference: randomUUID(),
                      status: 'SUCCEEDED',
                    }),
                  }),
                  /reference mismatch/,
                );

                policies.refundLookup = {
                  lookup: async (input) => ({
                    ...input,
                    status: 'SUCCEEDED',
                    reference: randomUUID(),
                  }),
                };
                assert.equal((await check()).status, 409);
                let lookups = 0;
                const latch = () => {
                  let resolve!: () => void;
                  const promise = new Promise<void>((done) => {
                    resolve = done;
                  });
                  return { resolve, promise };
                };
                const started = latch(),
                  resume = latch();
                policies.refundLookup = {
                  lookup: async (input) => {
                    lookups++;
                    started.resolve();
                    await resume.promise;
                    return adapter.lookup(input);
                  },
                };
                const first = check();
                await started.promise;
                try {
                  assert.equal((await check()).status, 409);
                } finally {
                  resume.resolve();
                }
                assert.equal((await first).data, 'SUCCEEDED');
                assert.equal((await check()).data, 'SUCCEEDED');
                assert.equal(lookups, 1);
                assert(
                  (await db.auditLog.count({
                    where: { entityId: a, action: 'refund.lookup', actorUserId: staff.id },
                  })) >= 10,
                );
                assert.deepEqual(await Promise.all([reconcile(), reconcile()]), [
                  'SUCCEEDED',
                  'SUCCEEDED',
                ]);
                assert.equal(calls, 1);
                assert.equal(
                  await db.paymentTransaction.count({
                    where: { paymentAttemptId: attempt.id, transactionType: 'REFUND' },
                  }),
                  1,
                );
                const finished = (await buyer.call('orders/' + orderId)).data;
                assert.equal(finished.paymentStatus, 'PARTIALLY_REFUNDED');
                assert(['RETURNED', 'PARTIALLY_RETURNED'].includes(finished.status));
                await assert.rejects(request());
              },
            );
            assert.equal((await balance()).onHandQuantity.toFixed(), '6');
          },
        );
      });
      await move('30');
      const again = async (stale = true) => {
        await buyer.call('cart/items', { unitId, quantity: '1' });
        const input = {
          addressId: own.addressId,
          digest: (await checkout.preview(user, own.addressId, policy)).digest!,
          submissionKey: randomUUID(),
        };
        const place = () => checkout.place(user, input, policy);
        const [id, replay] = await Promise.all([place(), place()]);
        assert.equal(id, replay);
        if (stale)
          await operator.query('update stock_reservations set expires_at=$2 where order_id=$1', [
            id,
            new Date(0),
          ]);
        return id;
      };
      await t.test(
        'signed contradictions never consume or replace an existing capture',
        async () => {
          const raw = Buffer.from('{');
          await assert.rejects(
            payments.receive(
              raw,
              createHmac('sha256', secret).update(raw).digest('hex'),
              randomUUID(),
              secret,
            ),
            /Invalid webhook body/,
          );
          const paid = await db.paymentAttempt.findUniqueOrThrow({
            where: { idempotencyKey: orderId },
          });
          for (const override of [
            { amount: 1 },
            { currency: 'USD' },
            { id: paid.providerPaymentId },
            {},
          ]) {
            const key = await again(false);
            const send = await eventFor(key, override);
            if (!Object.keys(override).length)
              await db.paymentAttempt.update({
                where: { idempotencyKey: key },
                data: { providerPaymentId: randomUUID() },
              });
            const before = await balance();
            await assert.rejects(send(event), /Event identifier reused/);
            const token = randomUUID();
            assert.equal((await send(token)).status, 'FAILED');
            assert.equal((await send(token)).status, 'FAILED');
            const attempt = await db.paymentAttempt.findUniqueOrThrow({
              where: { idempotencyKey: key },
              include: { transactions: true },
            });
            assert.equal(attempt.status, 'REQUIRES_REVIEW');
            assert.equal(attempt.transactions.length, 0);
            assert.deepEqual(await balance(), before);
            const failed = await db.webhookEvent.findUniqueOrThrow({
              where: { provider_providerEventId: { provider: 'RAZORPAY', providerEventId: token } },
            });
            assert.equal(
              (await admin.call('admin/payments/review/EVENT/' + failed.id)).data.classification,
              'MISMATCH',
            );
            await operator.query(
              "update stock_reservations set expires_at=now()-interval '1 second' where order_id=$1",
              [key],
            );
            assert.equal(await payments.expire(key), true);
          }
          assert.deepEqual(
            await db.paymentAttempt.findUniqueOrThrow({ where: { id: paid.id } }),
            paid,
          );
        },
      );
      const late = await again();
      const arrived = await eventFor(late),
        lateKey = randomUUID();
      const responses = await Promise.all([arrived(lateKey), arrived(lateKey)]);
      assert(responses.every((r) => r.status === 'FAILED'));
      assert.equal(
        await db.auditLog.count({
          where: {
            entityId: late,
            action: { in: ['payment.late_review', 'payment.mismatch_or_late'] },
          },
        }),
        1,
      );
      const lateOrder = (await buyer.call('orders/' + late)).data;
      assert.equal(paymentLabel(lateOrder), 'Verification required');
      assert.equal(
        await db.notification.count({
          where: { userId: aid, templateKey: 'staff.payment', subject: lateOrder.orderNumber },
        }),
        1,
      );
      assert.equal(
        (await db.paymentAttempt.findUniqueOrThrow({ where: { idempotencyKey: late } })).status,
        'REQUIRES_REVIEW',
      );
      await t.test(
        'payment review shows bounded evidence, audited independently of orders, without financial writes',
        async () => {
          const url = 'admin/payments/review';
          const reviewer = client(base);
          await reviewer.register();
          const who = (await reviewer.call('me')).data.id,
            role = randomUUID();
          await operator.query(
            "insert into roles(id,name,description) values($1,$2,'Synthetic only')",
            [role, 'PAY_' + role],
          );
          await operator.query(
            "insert into role_permissions select $1,id from permissions where key='payments.read'",
            [role],
          );
          await operator.query('insert into user_roles select $1,$2,now()', [who, role]);
          for (const templateKey of ['staff.payment', 'staff.refund']) {
            const subject = randomUUID();
            await db.notification.create({
              data: {
                userId: who,
                templateKey,
                subject,
                body: 'Review required',
                channel: 'IN_APP',
                status: 'DELIVERED',
              },
            });
            const notices = await reviewer.call('admin/notifications');
            assert.equal(notices.status, 200);
            assert.ok(notices.data.items.length);
            assert.ok(!JSON.stringify(notices.data).includes(subject));
            assert.ok(
              !JSON.stringify((await reviewer.call('notifications')).data).includes(subject),
            );
          }
          const hidden = (await reviewer.call('admin/refunds?status=FAILED')).data.rows[0];
          assert.ok(hidden);
          assert.equal('paymentAttempt' in hidden, false);
          assert.equal('returnRequest' in hidden, false);
          assert.deepEqual((await reviewer.call('admin/refunds?to=2000-01-01')).data.rows, []);
          assert.equal((await reviewer.call('admin/refunds?from=bad')).status, 400);
          const attempt = await db.paymentAttempt.findUniqueOrThrow({
            where: { idempotencyKey: late },
          });
          const webhook = await db.webhookEvent.findFirstOrThrow({
            where: { providerEventId: lateKey },
          });
          const detail = url + '/EVENT/' + webhook.id;
          assert.equal((await client(base).call(url)).status, 401);
          assert.equal((await u.call(url)).status, 403);
          assert.equal((await u.call(detail)).status, 403);
          const before = async () =>
            JSON.stringify(
              await Promise.all([
                db.paymentAttempt.findUnique({ where: { id: attempt.id } }),
                db.webhookEvent.findUnique({ where: { id: webhook.id } }),
                db.order.findUnique({ where: { id: late } }),
                db.stockReservation.findMany({ where: { orderId: late } }),
                db.paymentTransaction.count(),
              ]),
            );
          const original = await before();
          const result = await reviewer.call(detail);
          assert.equal(result.status, 200);
          assert.equal(result.data.classification, 'LATE');
          assert.equal(result.data.reservationStatus, 'EXPIRED');
          assert.deepEqual(
            Object.keys(result.data).sort(),
            [
              'id',
              'source',
              'observedAt',
              'attemptId',
              'attemptStatus',
              'reservationStatus',
              'expected',
              'reported',
              'currency',
              'reportedCurrency',
              'classification',
              'providerOrder',
              'providerPayment',
            ].sort(),
          );
          assert(!JSON.stringify(result.data).includes(attempt.providerOrderId!));
          assert.equal((await admin.call(detail)).data.orderNumber, lateOrder.orderNumber);
          assert.equal(
            await db.auditLog.count({
              where: { action: 'payment.review', entityId: webhook.id, actorUserId: who },
            }),
            1,
          );
          const list = await reviewer.call(url + '?status=LATE');
          assert.equal(
            list.data.items.filter((r: { id: string }) => r.id === webhook.id).length,
            1,
          );
          assert(!JSON.stringify(list.data).includes('orderNumber'));
          assert.equal((await admin.call(url + '?page=0')).status, 400);
          assert.equal((await admin.call(url + '?from=2025-01-01&to=2024-12-31')).status, 400);
          assert.deepEqual((await admin.call(url + '?to=1900-01-01')).data.items, []);
          assert.equal((await admin.call(detail, {})).status, 404);
          assert.equal(await before(), original);
          const unmatched = async (paymentId: string) => {
            const raw = Buffer.from(
              JSON.stringify({
                event: 'payment.captured',
                payload: {
                  payment: {
                    entity: {
                      id: paymentId,
                      order_id: randomUUID(),
                      currency: 'INR',
                      amount: 123,
                      status: 'captured',
                      captured: true,
                    },
                  },
                },
              }),
            );
            const sig = createHmac('sha256', secret).update(raw).digest('hex');
            const name = randomUUID();
            assert.equal((await payments.receive(raw, sig, name, secret)).status, 'FAILED');
            return (await db.webhookEvent.findFirstOrThrow({ where: { providerEventId: name } }))
              .id;
          };
          const missing = await unmatched(randomUUID()),
            mismatch = await unmatched(attempt.providerPaymentId!);
          assert.equal(
            (await reviewer.call(url + '/EVENT/' + missing)).data.classification,
            'UNMATCHED',
          );
          assert.equal(
            (await reviewer.call(url + '/EVENT/' + mismatch)).data.classification,
            'MISMATCH',
          );
          await db.webhookEvent.createMany({
            data: Array.from({ length: 21 }, () => ({
              provider: 'RAZORPAY' as const,
              providerEventId: randomUUID(),
              eventType: 'payment.captured',
              processingStatus: 'FAILED' as const,
              payload: {
                payment: { id: randomUUID(), order_id: randomUUID(), amount: 100, currency: 'INR' },
              },
            })),
          });
          const first = (await reviewer.call(url + '?status=UNMATCHED')).data;
          const second = (await reviewer.call(url + '?status=UNMATCHED&page=2')).data;
          assert.equal(first.items.length, 20);
          assert(first.more && second.items.length);
          assert(!first.items.some((r: { id: string }) => r.id === second.items[0].id));
          assert.equal(
            (await admin.call('admin/notifications')).data.items.find(
              (n: { subject: string }) => n.subject === lateOrder.orderNumber,
            ).href,
            '/admin/payments/review',
          );
        },
      );
      const expired = await again();
      assert((await payments.sweep()) >= 1);
      assert.equal(await payments.expire(expired), false);
      assert.equal((await balance()).onHandQuantity.toFixed(), '36');
      await t.test('unpaid order cancellation releases exactly once', async () => {
        const key = await again();
        await operator.query('update stock_reservations set expires_at=$2 where order_id=$1', [
          key,
          new Date(Date.now() + 60000),
        ]);
        const route = 'orders/' + key + '/cancel';
        assert.equal((await (buyer === u ? admin : u).call(route, {})).status, 404);
        assert.equal((await buyer.call('orders/' + orderId + '/cancel', {})).status, 409);
        const runs = await Promise.all([buyer.call(route, {}), buyer.call(route, {})]);
        assert(runs.every((r) => r.data.status === 'CANCELLED'));
        const closed = (await buyer.call('orders/' + key)).data;
        assert.equal(closed.paymentStatus, 'PENDING');
        assert.equal(paymentLabel(closed), 'Closed unpaid');
        assert.equal(
          await db.stockReservation.count({ where: { orderId: key, status: 'RELEASED' } }),
          1,
        );
        assert.equal(
          await db.auditLog.count({ where: { action: 'order.cancel', entityId: key } }),
          1,
        );
        assert.equal((await balance()).reservedQuantity.toFixed(), '0');
      });
      const freeSlug = randomUUID();
      const zeroItem = {
        ...item,
        slug: freeSlug,
        variants: [{ ...item.variants[0], sku: randomUUID(), units: [{ ...pcs, price: '0.00' }] }],
      };
      assert.equal((await admin.call(endpoint, zeroItem)).status, 201);
      const zeroProduct = (await buyer.call('products/' + freeSlug)).data;
      const free = zeroProduct.variants[0];
      await admin.call('admin/inventory/adjustments', {
        variantId: free.id,
        delta: '1',
        reason: 'Synthetic fixture',
        operationId: randomUUID(),
      });
      await buyer.call('cart/items', { unitId: free.units[0].id, quantity: '1' });
      const noCharge = { ...policy, deliveryFee: () => '0.00' };
      const zeroPreview = await checkout.preview(user, own.addressId, noCharge);
      assert.equal(zeroPreview.total, '0.00');
      const freeId = await checkout.place(
        user,
        { addressId: own.addressId, digest: zeroPreview.digest!, submissionKey: randomUUID() },
        noCharge,
      );
      assert.equal((await buyer.call('orders/' + freeId)).data.paymentStatus, 'NOT_REQUIRED');
      assert.equal(await db.paymentAttempt.count({ where: { orderId: freeId } }), 0);
      assert.equal(
        (
          await db.inventoryLevel.findFirstOrThrow({ where: { variantId: free.id } })
        ).onHandQuantity.toFixed(),
        '0',
      );
      await t.test('retail coupon last use is atomic and line discounts reconcile', async () => {
        assert.deepEqual(allocate(['1.00', '1.00', '1.00'], '0.05'), ['0.02', '0.02', '0.01']);
        const promo = randomUUID(),
          coupon = randomUUID().toUpperCase();
        await operator.query(
          "insert into promotions(id,name,type,status,value,usage_limit,per_customer_limit,starts_at,ends_at,updated_at) values($1,'Synthetic','PERCENTAGE','ACTIVE',10,1,1,now()-interval '1 hour',now()+interval '1 hour',now())",
          [promo],
        );
        await operator.query(
          'insert into coupons(id,promotion_id,code) values(gen_random_uuid(),$1,$2)',
          [promo, coupon],
        );
        app.get(Policies).settlement = {
          ...policy,
          retailCoupon: 'NET_BEFORE_TAX_CONSUME_ON_ORDER',
        };
        assert.equal((await buyer.call('cart/items', { unitId, quantity: '5' })).status, 201);
        const make = async (who: typeof u, addressId: string) => {
          const p = await who.call('checkout/preview', { coupon, addressId });
          assert.equal(p.status, 201);
          assert(p.data.discount !== '0.00');
          return { coupon, addressId, digest: p.data.digest, submissionKey: randomUUID() };
        };
        const left = await make(u, addressId),
          right = await make(admin, other);
        assert.equal((await u.call('checkout/place', { ...left, total: '0.00' })).status, 400);
        const pair = await Promise.all([
          u.call('checkout/place', left),
          admin.call('checkout/place', right),
        ]);
        assert.deepEqual(pair.map((r) => r.status).sort(), [201, 409]);
        const winner = pair[0].status === 201 ? u : admin;
        const key = pair.find((r) => r.status === 201)!.data;
        assert.equal((await winner.call('checkout/place', winner === u ? left : right)).data, key);
        const saved = await db.order.findUniqueOrThrow({
          where: { id: key },
          include: { items: true },
        });
        assert(saved.discountAmount.gt(0));
        assert(
          saved.items
            .reduce((n, item) => n.minus(item.discountAmount), saved.discountAmount)
            .isZero(),
        );
        assert(
          saved.taxableAmount.plus(saved.taxAmount).plus(saved.deliveryAmount).eq(saved.grandTotal),
        );
        assert.equal(await db.couponRedemption.count({ where: { coupon: { code: coupon } } }), 1);
        const redemptions = (await admin.call('admin/promotions/' + promo + '/history')).data.items;
        assert.equal(redemptions.length, 1);
        assert.ok(redemptions[0].order.orderNumber);
        assert.equal('userId' in redemptions[0], false);

        assert.equal((await winner.call('orders/' + key + '/cancel', {})).status, 201);
      });
      assert.equal(
        (
          await admin.call(
            endpoint + '/' + zeroProduct.id,
            { archive: true, revision: zeroProduct.revision },
            'PATCH',
          )
        ).status,
        200,
      );
      assert.equal((await balance()).reservedQuantity.toFixed(), '0');
      assert(await checkBalance(db, (await balance()).id));
    },
  );
  if (!(await u.call('cart')).data.lines.length) await add('1');
  await t.test('staff gallery, SKU additions, conversions, archive and history', async () => {
    const productId = found.items[0].id;
    const path = endpoint + '/' + productId;
    const pictures = path + '/images';
    const before = await db.inventoryLevel.findFirstOrThrow({ where: { variantId: v.id } });
    const img = { view: 'front', alt: 'Test box', primary: true };
    const data = { expected: [], images: [img, { ...img, view: 'side', primary: false }] };
    assert.equal((await u.call(endpoint)).status, 403);
    assert.equal((await u.call(pictures, data, 'PUT')).status, 403);
    for (const images of [
      [{ ...img, alt: '' }],
      [{ ...img, primary: false }],
      [img, img],
      [{ ...img, imageUrl: 'invalid' }],
      [{ ...img, view: '../' }],
    ]) {
      assert.equal((await admin.call(pictures, { ...data, images }, 'PUT')).status, 400);
    }
    const replace = () => admin.call(pictures, data, 'PUT');
    assert.deepEqual(
      (await Promise.all([replace(), replace()])).map((x) => x.status).sort(),
      [200, 409],
    );
    const saved = (await u.call('products/' + slug)).data.images;
    assert.equal(saved.length, 2);
    assert.equal(saved[0].primary, true);
    assert.equal(saved[1].view, 'side');
    assert.equal('storageKey' in saved[0], false);
    assert.equal(
      (await admin.call(pictures, { images: [], expected: [randomUUID()] }, 'PUT')).status,
      409,
    );
    assert.equal(
      (
        await admin.call(
          pictures,
          { images: [], expected: saved.map((x: { id: string }) => x.id) },
          'PUT',
        )
      ).status,
      200,
    );
    const another = {
      ...item.variants[0],
      sku: randomUUID(),
      specs: [{ name: 'Finish', value: 'Synthetic' }],
    };
    const variants = path + '/variants';
    assert.equal((await u.call(variants, another)).status, 403);
    assert.equal(
      (await admin.call(variants, { ...another, units: [{ ...pcs, factor: '2' }] })).status,
      409,
    );
    assert.equal((await admin.call(variants, another)).status, 201);
    const next = (
      await admin.call(endpoint + '?q=' + another.sku + '&category=' + slug + '&sort=name')
    ).data.items[0];
    assert.equal(next.variants[1].specs[0].value, 'Synthetic');
    assert.equal(next.variants[1].units[0].available, false);
    const history = 'admin/retail-prices/' + unitId;
    assert.equal((await u.call(history)).status, 403);
    assert.ok((await admin.call(history)).data.items.length >= 3);
    const revision = next.revision;
    assert.equal((await admin.call(path, { archive: true }, 'PATCH')).status, 400);
    const edits = await Promise.all(
      ['first', 'second'].map((description) =>
        admin.call(path, { name: next.name, description, revision }, 'PATCH'),
      ),
    );
    assert.deepEqual(edits.map((x) => x.status).sort(), [200, 409]);
    assert.equal((await admin.call(path, { archive: true, revision }, 'PATCH')).status, 409);
    const fresh = (await admin.call(endpoint + '?q=' + sku)).data.items[0];
    assert.equal(
      (await admin.call(path, { archive: true, revision: fresh.revision }, 'PATCH')).status,
      200,
    );
    assert.equal((await admin.call(variants, { ...another, sku: randomUUID() })).status, 404);
    assert.equal((await admin.call(pictures, data, 'PUT')).status, 404);
    assert.equal(
      (await admin.call(endpoint + '?state=ARCHIVED&q=' + sku)).data.items[0].id,
      productId,
    );
    assert.equal((await admin.call(endpoint + '?q=' + sku)).data.count, 0);
    assert.equal((await add('1')).status, 409);
    assert.equal((await u.call('products?q=' + sku + '&minPrice=0')).data.count, 0);
    assert.deepEqual(
      await db.inventoryLevel.findFirstOrThrow({ where: { variantId: v.id } }),
      before,
    );
  });
  assert.equal((await u.call('cart')).data.subtotal, null);
  assert.equal((await u.call('products/' + slug)).status, 404);
});
