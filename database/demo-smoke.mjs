import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import pg from 'pg';
assert(
  process.env.SHREE_DEMO === 'local-only' && !['production', 'test'].includes(process.env.NODE_ENV),
);
const baseURL = 'http://127.0.0.1:3100';
const api = baseURL + '/api/v1/';
const ready = await fetch('http://127.0.0.1:4100/api/v1/ready');
assert.equal(ready.status, 200);
const env = parseEnv(readFileSync('.local/db.env', 'utf8'));
const url = env.MIGRATION_DATABASE_URL.replace('/shree_hardware_dev', '/shree_hardware_demo');
assert(
  /^postgresql:\/\/shree_migrator:[a-f0-9]{64}@127\.0\.0\.1:\d+\/shree_hardware_demo$/.test(url),
);
const client = new pg.Client({ connectionString: url });
await client.connect();
const c = await chromium.launch({ channel: 'chrome' });
const shopper = await c.newPage({ baseURL, viewport: { width: 390, height: 844 } });
const staff = await c.newPage({ baseURL });
const adminEmail = randomUUID() + '@example.invalid',
  password = randomUUID();
let grant;
let reviewGrant;
try {
  for (const p of [staff, shopper]) {
    p.setDefaultTimeout(45000);
    p.on('dialog', (d) => d.accept());
    await p.goto('/register');
    await p.locator('.demo-band').waitFor();
  }
  const post = async (p, path, data = {}) => ({
    code: await p.evaluate(
      async ({ path, data }) =>
        (
          await fetch('/api/v1/' + path, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-shree': '1' },
            body: JSON.stringify(data),
          })
        ).status,
      { path, data },
    ),
  });
  const read = async (p, path, data) =>
    p.evaluate(
      async ({ path, data }) => {
        const r = await fetch(
          '/api/v1/' + path,
          data
            ? {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'x-shree': '1' },
                body: JSON.stringify(data),
              }
            : {},
        );
        const v = await r.json();
        if (!r.ok) throw Error(path + ' ' + r.status + ' ' + v.error.message);
        return v.data;
      },
      { path, data },
    );
  const account = (email) => ({ email, password, firstName: 'Demo', consent: true });
  await read(staff, 'auth/register', account(adminEmail));
  const staffId = (await read(staff, 'me')).id;
  if (
    !(
      await client.query(
        "select from user_roles u join roles r on r.id=u.role_id where r.name='ADMIN'",
      )
    ).rowCount
  ) {
    execFileSync(process.execPath, ['database/local.mjs', 'demo-admin', staffId, '--dry-run'], {
      windowsHide: true,
      stdio: 'inherit',
    });
    assert.equal((await read(staff, 'me')).permissions.length, 0);
  }
  const permissions = [
    'orders.read',
    'orders.manage',
    'payments.read',
    'payments.refund',
    'delivery.manage',
    'quotations.manage',
    'wholesale.read',
    'wholesale.approve',
    'reports.read',
    'operations.read',
    'configuration.draft',
    'configuration.review',
    'customers.manage',
  ];
  // No ADMIN grant. The API checks ownership of this lease on every request.
  await client.query('select pg_advisory_lock(739142,hashtext($1))', [staffId]);
  await client.query('begin');
  await client.query(
    "insert into roles(id,name,description) values(gen_random_uuid(),'DEMO_SMOKE','Local demo runner lease only') on conflict(name) do nothing",
  );
  await client.query(
    "insert into role_permissions select r.id,p.id from roles r,permissions p where r.name='DEMO_SMOKE' and p.key=any($1) on conflict do nothing",
    [permissions],
  );
  const keys = await client.query(
    "select p.key from role_permissions rp join permissions p on p.id=rp.permission_id join roles r on r.id=rp.role_id where r.name='DEMO_SMOKE'",
  );
  assert.deepEqual(keys.rows.map((r) => r.key).sort(), permissions.sort());
  grant = (
    await client.query(
      "insert into user_roles select $1,id,now() from roles where name='DEMO_SMOKE' returning user_id,role_id",
      [staffId],
    )
  ).rows[0];
  await client.query(
    "insert into audit_logs(id,action,entity_type,entity_id) values(gen_random_uuid(),'demo.smoke_lease','User',$1)",
    [staffId],
  );
  await client.query('commit');
  await read(staff, 'auth/logout', {});
  await read(staff, 'auth/login', { email: adminEmail, password });
  const email = randomUUID() + '@example.invalid';
  await read(shopper, 'auth/register', account(email));
  assert((await shopper.context().cookies()).some((k) => k.name === 'demo_sh_session'));
  const address = await read(shopper, 'addresses', {
    phone: '0000000000',
    recipientName: 'Fixture',
    addressLine1: 'Test Lane',
    city: 'Test',
    state: 'Test',
    stateCode: 'XX',
    pincode: '500074',
  });
  const product = await read(shopper, 'products/demo-pipe-elbow');
  const unitId = product.variants[0].units[0].id;
  await read(shopper, 'wishlist/' + product.id, {});
  assert.equal((await read(shopper, 'wishlist')).count, 1);
  const accountId = (await read(shopper, 'me')).id;
  assert.equal((await read(staff, 'admin/customers/' + accountId)).id, accountId);
  assert.equal((await read(shopper, 'addresses')).length, 1);
  const button = (p, name) => p.getByRole('button', { name, exact: true });
  async function create() {
    await read(shopper, 'cart/items', { unitId, quantity: '1' });
    const args = { addressId: address.id, coupon: 'DEMO10' };
    const preview = await read(shopper, 'checkout/preview', args);
    assert.equal(preview.discount, '2.28');
    const data = { ...args, digest: preview.digest, submissionKey: randomUUID() };
    const order = await read(shopper, 'checkout/place', data);
    assert.equal(await read(shopper, 'checkout/place', data), order);
    return order;
  }
  const failed = await create();
  const path = (key) => 'demo/orders/' + key + '/payment';
  assert.equal((await post(staff, path(failed), { scenario: 'success' })).code, 404);
  assert.equal((await post(shopper, path(failed), { scenario: 'verify' })).code, 403);
  assert.equal((await post(shopper, path(failed), { scenario: 'success', amount: 1 })).code, 400);
  await read(shopper, path(failed), { scenario: 'failure' });
  assert.equal((await read(shopper, 'orders/' + failed)).paymentStatus, 'FAILED');
  assert.equal((await post(shopper, path(failed), { scenario: 'success' })).code, 409);
  const success = await create();
  await read(shopper, path(success), { scenario: 'success' });
  await read(shopper, path(success), { scenario: 'success' });
  assert.equal((await read(shopper, 'orders/' + success)).status, 'CONFIRMED');
  console.log('PASS isolation, coupon, replay, decline and capture');
  const key = await create();
  await shopper.goto('/orders/' + key + '/confirmation');
  await shopper.getByRole('heading', { name: 'Awaiting payment' }).waitFor();
  await shopper.getByLabel('Payment scenario').selectOption('uncertain');
  await button(shopper, 'Simulate payment').click();
  await shopper.getByText(/Payment unconfirmed/).waitFor();
  assert(await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shopper.screenshot({ path: '.local/demo-order.png', fullPage: true });
  const orderNumber = (await read(shopper, 'orders/' + key)).orderNumber;
  assert((await read(staff, 'admin/notifications')).items.some((n) => n.subject === orderNumber));
  await staff.goto('/admin/orders');
  const order = staff.locator('details').filter({ hasText: orderNumber }).first();
  await order.locator('summary').click();
  await button(order, 'Verify simulated payment').click();
  await button(order, 'Issue test invoice').click();
  await order.getByText(/Download test invoice/).waitFor();
  await shopper.reload();
  await shopper.getByRole('heading', { name: 'Order confirmed' }).waitFor();
  const download = shopper.waitForEvent('download');
  await shopper.getByText(/Download test invoice/).click();
  assert(readFileSync(await (await download).path(), 'utf8').includes('NO COMMERCIAL'));
  assert.equal(
    await shopper.evaluate(
      async (path) => (await fetch(path)).status,
      api + 'demo/orders/' + success + '/invoice',
    ),
    404,
  );
  console.log('PASS uncertain payment, staff verification and invoice download');
  for (const stage of ['processing', 'packed', 'out for delivery', 'delivered']) {
    if (stage === 'out for delivery') await order.getByLabel('Local courier').fill('Demo courier');
    await button(order, 'Mark ' + stage).click();
  }
  await order
    .getByText(/· DELIVERED/)
    .first()
    .waitFor();
  const line = (await read(shopper, 'orders/' + key)).items[0];
  const claim = await read(shopper, 'returns', {
    orderId: key,
    itemId: line.id,
    quantityBase: '1',
    reason: 'Fixture return',
  });
  for (const to of ['APPROVED', 'RECEIVED', 'INSPECTED'])
    await read(staff, 'admin/returns/' + claim, {
      to,
      reason: 'Synthetic review',
      ...(to === 'INSPECTED'
        ? { inspection: { condition: 'DEFECTIVE', note: 'Synthetic test' } }
        : {}),
    });
  const refund = await read(staff, 'admin/returns/' + claim + '/refund', {});
  await staff.goto('/admin/refunds');
  const card = staff.locator('article').filter({ hasText: refund });
  await button(card, 'Start simulated refund').click();
  await button(card, 'Check refund status').click();
  await card.waitFor({ state: 'detached' });
  assert.equal((await read(shopper, 'orders/' + key)).status, 'RETURNED');
  assert.equal(
    (
      await client.query(
        "select count(*)::int as n from payment_transactions t join payment_attempts p on p.id=t.payment_attempt_id where p.order_id=$1 and t.transaction_type='REFUND'",
        [key],
      )
    ).rows[0].n,
    1,
  );
  console.log('PASS tracked delivery, inspection, refund and single ledger entry');
  const application = await read(shopper, 'wholesale', {
    businessName: 'Demo Buyer',
    businessType: 'OTHER',
    addressId: address.id,
  });
  await read(staff, 'admin/wholesale/' + application.id, {
    decision: 'APPROVED',
    reason: 'Demo only',
  });
  await read(shopper, 'auth/login', { email, password });
  assert.equal(
    (await read(shopper, 'products/demo-pipe-elbow')).variants[0].units[0].tiers[0].minimum,
    '3',
  );
  const request = await read(shopper, 'rfqs', {
    addressId: address.id,
    lines: [{ unitId, quantity: '3' }],
    notes: 'Synthetic RFQ',
  });
  const input = {
    requestId: request.id,
    addressId: address.id,
    prices: [{ unitId, unitPrice: '19.00' }],
    terms: 'Synthetic terms',
    validUntil: new Date(Date.now() + 600000).toISOString(),
  };
  const preview = await read(staff, 'admin/quotes/preview', input);
  const q = await read(staff, 'admin/quotes', { ...input, digest: preview.digest });
  const accept = () => read(shopper, 'quotes/' + q.id + '/accept', { addressId: address.id });
  const converted = await accept();
  assert.equal(await accept(), converted);
  await read(shopper, 'orders/' + converted + '/cancel', {});
  assert((await read(staff, 'admin/reports')).orders > 0);
  const health = await read(staff, 'admin/diagnostics');
  assert(health.reservations.enabled && health.quotations.enabled);
  assert.equal(health.outbox.external, false);
  assert.equal(health.financial.polling, false);
  assert.equal((await shopper.request.get(api + 'admin/diagnostics')).status(), 403);
  assert.ok((await read(staff, 'admin/reports/activity')).payments);
  assert.ok(Array.isArray((await read(staff, 'admin/payments/review')).items));
  assert.ok((await read(shopper, 'auth/sessions')).expiresAt);
  console.log(
    'PASS isolated health, disabled integrations, activity report, payment queue and session summary',
  );
  assert(
    (await read(staff, 'admin/customers/' + accountId)).orders.some(
      (o) => o.orderNumber === orderNumber,
    ),
  );
  const reviewer = await c.newPage({ baseURL });
  await reviewer.goto('/register');
  await read(reviewer, 'auth/register', account(randomUUID() + '@example.invalid'));
  const reviewerId = (await read(reviewer, 'me')).id;
  await client.query('select pg_advisory_lock(739142,hashtext($1))', [reviewerId]);
  reviewGrant = (
    await client.query(
      "insert into user_roles select $1,id,now() from roles where name='DEMO_SMOKE' returning user_id,role_id",
      [reviewerId],
    )
  ).rows[0];
  await client.query(
    "insert into audit_logs(id,action,entity_type,entity_id) values(gen_random_uuid(),'demo.smoke_lease','User',$1)",
    [reviewerId],
  );
  const configPath = 'admin/configuration';
  const draft = await read(staff, configPath + '/drafts', {
    topic: 'DELIVERY',
    code: randomUUID().toUpperCase(),
    validFrom: '2030-02-01',
    validUntil: '2030-03-01',
    baseVersion: 0,
    body: {
      zone: 'Synthetic',
      pin: '999999',
      fee: '1.00',
      minimum: '',
      opens: '08:00',
      closes: '12:00',
      availability: 'UNAVAILABLE',
    },
  });
  const reviewUrl = configPath + '/' + draft.id + '/review',
    decision = { decision: 'ENDORSED', note: 'Synthetic demo only' };
  assert.equal((await post(staff, reviewUrl, decision)).code, 403);
  assert.equal((await read(reviewer, reviewUrl, decision)).decision, 'ENDORSED');
  await client.query('select pg_advisory_unlock(739142,hashtext($1))', [reviewerId]);
  assert.equal((await read(reviewer, 'me')).permissions.length, 0);
  const updated = await shopper.request.patch(api + 'me', {
    headers: { origin: baseURL, 'x-shree': '1' },
    data: { firstName: 'Fixture' },
  });
  assert.equal(updated.status(), 200);
  assert.equal((await read(shopper, 'me')).firstName, 'Fixture');
  await read(shopper, 'auth/sessions/revoke-others', { currentPassword: password });
  console.log('PASS profile, session reauthentication and two-person inactive proposal review');
  // Simulate the runner losing its connection before cleanup. The user_roles
  // row still exists here, but this same authenticated session must lose access.
  await client.query('select pg_advisory_unlock(739142,hashtext($1))', [staffId]);
  assert.equal((await read(staff, 'me')).permissions.length, 0);
  assert.equal((await staff.request.get(api + 'admin/reports')).status(), 403);
  console.log('PASS directory, wishlist, reports and interrupted lease denial');
  await read(shopper, 'auth/register', account(randomUUID() + '@example.invalid'));
  assert.equal(
    await shopper.evaluate(
      async (path) => (await fetch(path)).status,
      api + 'demo/orders/' + key + '/invoice',
    ),
    404,
  );
  console.log(
    'PASS wholesale approval, tiers, RFQ conversion replay and cross-owner invoice denial',
  );
} finally {
  try {
    await client.query('rollback');
    for (const lease of [reviewGrant, grant])
      if (lease) {
        const grant = lease;
        await client.query('delete from user_roles where user_id=$1 and role_id=$2', [
          grant.user_id,
          grant.role_id,
        ]);
        await client.query('update user_sessions set revoked_at=now() where user_id=$1', [
          grant.user_id,
        ]);
        assert.equal(
          (
            await client.query('select from user_roles where user_id=$1 and role_id=$2', [
              grant.user_id,
              grant.role_id,
            ])
          ).rowCount,
          0,
        );
      }
  } finally {
    await client.end();
    await c.close();
  }
}
