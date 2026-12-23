import { fork } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import sharp from 'sharp';
import { bootstrap } from '../src/app.js';
import { Database } from '../src/database.js';
import { Identity } from '../src/modules/identity.js';
import { Policies } from '../src/policies.js';
import { client } from './client.js';
import { origin } from '../src/database.js';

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

async function spawnServer(t: { after: (fn: () => unknown) => void }) {
  const child = fork(new URL('./auth-child.js', import.meta.url), [], {
    execArgv: [],
    env: {
      NODE_ENV: 'test',
      TEST_DATABASE_URL: process.env.TEST_DATABASE_URL,
      SystemRoot: process.env.SystemRoot,
      PATH: process.env.PATH,
    },
    timeout: 30000,
  });
  t.after(async () => {
    if (child.exitCode === null) {
      child.send('stop');
      await once(child, 'exit').catch(() => child.kill());
    }
  });
  const [msg] = (await once(child, 'message')) as [{ ready: string }];
  assert.ok(msg.ready.startsWith('http://127.0.0.1:'));
  return msg.ready;
}

test(
  'shared rate limits hold across separate OS processes for login, register, and password checks',
  { timeout: 90000 },
  async (t) => {
    // 1. Login budget shared across two OS processes (mixed-case email).
    const [loginA, loginB] = await Promise.all([spawnServer(t), spawnServer(t)]);
    assert.notEqual(loginA, loginB);
    const targetEmail = randomUUID() + '@example.invalid';
    const wrongPassword = randomUUID();
    const loginAttempts = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        client(i % 2 === 0 ? loginA : loginB).call('auth/login', {
          email: i % 2 === 0 ? targetEmail : targetEmail.toUpperCase(),
          password: wrongPassword,
        }),
      ),
    );
    assert.equal(loginAttempts.filter((r) => r.status === 401).length, 8);
    assert.equal(loginAttempts.filter((r) => r.status === 429).length, 2);

    // Unrelated principal is not poisoned by exhausted login bucket.
    const otherCheck = await client(loginB).call('auth/login', {
      email: randomUUID() + '@example.invalid',
      password: randomUUID(),
    });
    assert.equal(otherCheck.status, 401);

    // 2. Password confirmation budget shared across two OS processes (fresh pair).
    const [pwA, pwB] = await Promise.all([spawnServer(t), spawnServer(t)]);
    const u1 = client(pwA);
    assert.equal((await u1.register()).status, 201);
    const u2 = client(pwB);
    assert.equal(
      (await u2.call('auth/login', { email: u1.details.email, password: u1.details.password }))
        .status,
      201,
    );
    const badConfirm = { currentPassword: randomUUID() };
    const passwordAttempts = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        (i % 2 === 0 ? u1 : u2).call('auth/sessions/revoke-others', badConfirm),
      ),
    );
    assert.equal(passwordAttempts.filter((r) => r.status === 401).length, 8);
    assert.equal(passwordAttempts.filter((r) => r.status === 429).length, 2);

    // 3. Register budget shared across two OS processes (fresh pair; duplicate email yields 409, capped at 8).
    const [regA, regB] = await Promise.all([spawnServer(t), spawnServer(t)]);
    const dupEmail = randomUUID() + '@example.invalid';
    const regAttempts = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        client(i % 2 === 0 ? regA : regB).call('auth/register', {
          firstName: 'Dup',
          email: i % 2 === 0 ? dupEmail : dupEmail.toUpperCase(),
          password: randomUUID(),
          consent: true,
        }),
      ),
    );
    assert.equal(regAttempts.filter((r) => r.status === 429).length, 2);
    assert.equal(regAttempts.filter((r) => r.status === 201).length, 1);
    assert.equal(regAttempts.filter((r) => r.status === 409).length, 7);
  },
);

test(
  'authentication lifecycle: CSRF, malformed cookies, account switch, reset fencing, suspended leak prevention',
  { timeout: 60000 },
  async (t) => {
    const app = await bootstrap();
    t.after(() => app.close());
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const operator = new pg.Client({ connectionString: testOperatorUrl() });
    await operator.connect();
    t.after(() => operator.end());

    const u1 = client(base),
      u2 = client(base);
    assert.equal((await u1.register()).status, 201);
    const id1 = (await u1.call('me')).data.id;
    assert.equal((await u2.register()).status, 201);

    // Malformed / non-hex / short session cookies fail closed as 401.
    for (const badCookie of [
      'sh_session=nothex',
      'sh_session=' + 'a'.repeat(63),
      'sh_session=' + 'a'.repeat(65),
      'sh_session=' + 'G'.repeat(64),
      'demo_sh_session=' + 'a'.repeat(64),
    ]) {
      assert.equal((await u1.call('me', undefined, 'GET', badCookie)).status, 401);
    }

    // Strict CSRF checks on state-changing routes.
    const postRaw = (headers: Record<string, string>, body = '{}') =>
      fetch(base + '/api/v1/auth/logout', { method: 'POST', headers, body });
    assert.equal((await postRaw({ 'content-type': 'application/json', origin })).status, 403);
    assert.equal((await postRaw({ 'content-type': 'application/json', 'x-shree': '1' })).status, 403);
    assert.equal(
      (await postRaw({ 'content-type': 'text/plain', 'x-shree': '1', origin })).status,
      403,
    );
    assert.equal(
      (
        await postRaw({
          'content-type': 'application/json',
          'x-shree': '1',
          origin: 'https://evil.example',
        })
      ).status,
      403,
    );

    // Account switch revokes previous user's session (prevents session fixation).
    const cookie1 = u1.cookie();
    assert.equal(
      (
        await u1.call(
          'auth/login',
          { email: u2.details.email, password: u2.details.password },
          'POST',
          cookie1,
        )
      ).status,
      201,
    );
    assert.equal((await u1.call('me', undefined, 'GET', cookie1)).status, 401);
    assert.equal((await u1.call('me')).data.id, (await u2.call('me')).data.id);

    // External sender endpoints remain disabled (503).
    assert.equal((await u1.call('auth/reset/request', { email: u1.details.email })).status, 503);
    assert.equal((await u1.call('auth/verification/request', {})).status, 503);

    // Unknown random 64-hex reset token returns 401 (not 404/500).
    const bogusReset = await u1.call('auth/reset', {
      token: randomBytes(32).toString('hex'),
      password: randomUUID(),
    });
    assert.equal(bogusReset.status, 401);

    // Suspended user login and password reset both return generic 401 (no 404 leak).
    const auth = app.get(Identity);
    let resetToken = '';
    await auth.requestReset(u1.details.email, async (_, secret) => {
      resetToken = secret;
    });
    assert.match(resetToken, /^[a-f0-9]{64}$/);
    await operator.query("UPDATE users SET status='SUSPENDED' WHERE id=$1", [id1]);

    const suspendedLogin = await client(base).call('auth/login', {
      email: u1.details.email,
      password: u1.details.password,
    });
    const unknownLogin = await client(base).call('auth/login', {
      email: randomUUID() + '@example.invalid',
      password: randomUUID(),
    });
    assert.equal(suspendedLogin.status, 401);
    assert.equal(unknownLogin.status, 401);
    assert.equal(suspendedLogin.error.message, unknownLogin.error.message);

    // Reset with a valid token belonging to a suspended user must return 401, not 404.
    const suspendedReset = await client(base).call('auth/reset', {
      token: resetToken,
      password: randomUUID(),
    });
    assert.equal(suspendedReset.status, 401);
    assert.equal(suspendedReset.error.message, bogusReset.error.message);

    // Reset request bucket normalizes email casing even for direct service callers.
    const resetTarget = randomUUID() + '@example.invalid';
    for (let i = 0; i < 8; i++) {
      await auth.requestReset(i % 2 === 0 ? resetTarget : resetTarget.toUpperCase(), async () => {});
    }
    await assert.rejects(
      () => auth.requestReset(resetTarget.toUpperCase(), async () => {}),
      (err: unknown) =>
        typeof err === 'object' &&
        err !== null &&
        'getStatus' in err &&
        (err as { getStatus(): number }).getStatus() === 429,
    );

    // Concurrent login vs suspension returns only 201 or 401 (never 404/500).
    const raceUser = client(base);
    assert.equal((await raceUser.register()).status, 201);
    const raceId = (await raceUser.call('me')).data.id;
    const [loginResult] = await Promise.all([
      client(base).call('auth/login', {
        email: raceUser.details.email,
        password: raceUser.details.password,
      }),
      operator.query("UPDATE users SET status='SUSPENDED' WHERE id=$1", [raceId]),
    ]);
    assert.ok([201, 401].includes(loginResult.status));
  },
);

test(
  'cross-account IDOR isolation across addresses, orders, notifications, wholesale, proofs, and RFQs',
  { timeout: 60000 },
  async (t) => {
    const app = await bootstrap();
    t.after(() => app.close());
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const db = app.get(Database);
    const operator = new pg.Client({ connectionString: testOperatorUrl() });
    await operator.connect();
    t.after(() => operator.end());

    const a = client(base),
      b = client(base),
      w1 = client(base),
      w2 = client(base),
      admin = client(base);
    for (const c of [a, b, w1, w2, admin]) assert.equal((await c.register()).status, 201);
    const aId = (await a.call('me')).data.id;
    const bId = (await b.call('me')).data.id;
    const w1Id = (await w1.call('me')).data.id;
    const w2Id = (await w2.call('me')).data.id;
    const adminId = (await admin.call('me')).data.id;
    await operator.query(
      "INSERT INTO user_roles(user_id,role_id,assigned_at) SELECT $1,id,now() FROM roles WHERE name='ADMIN'",
      [adminId],
    );

    const addrBody = {
      recipientName: 'Owner',
      phone: '9000000001',
      addressLine1: '1 Test Street',
      city: 'Hyderabad',
      state: 'Telangana',
      stateCode: 'TS',
      pincode: '500074',
    };
    const addrA = (await a.call('addresses', addrBody)).data.id;
    const addrW1 = (await w1.call('addresses', addrBody)).data.id;

    // Cross-account address IDOR checks.
    assert.equal((await b.call('addresses/' + addrA, addrBody, 'PATCH')).status, 404);
    assert.equal((await b.call('addresses/' + addrA, {}, 'DELETE')).status, 404);
    assert.equal((await b.call('addresses/' + addrA + '/default', { kind: 'shipping' })).status, 404);
    assert.equal((await b.call('checkout/preview', { addressId: addrA })).status, 404);
    assert.equal(
      (await b.call('wholesale', { businessName: 'Hijack', businessType: 'RETAILER', addressId: addrA }))
        .status,
      404,
    );
    assert.ok((await a.call('addresses')).data.some((x: { id: string }) => x.id === addrA));

    // Cross-account notification read denial.
    const noticeA = await db.notification.create({
      data: { userId: aId, channel: 'IN_APP', status: 'DELIVERED', body: 'Private notice' },
    });
    const readAttempt = await b.call('notifications/' + noticeA.id + '/read', {});
    assert.equal(readAttempt.status, 201);
    assert.equal(readAttempt.data.count, 0);
    assert.equal(
      (await db.notification.findUniqueOrThrow({ where: { id: noticeA.id } })).readAt,
      null,
    );

    // Cross-account wholesale application and proof upload denial.
    const proofRole = randomUUID();
    await operator.query('INSERT INTO roles(id,name) VALUES($1,$2)', [
      proofRole,
      'PROOF_' + proofRole.slice(0, 8),
    ]);
    await operator.query(
      "INSERT INTO permissions(id,key,description) VALUES(gen_random_uuid(),'wholesale.proofs.read','Read encrypted registration proofs') ON CONFLICT (key) DO NOTHING",
    );
    await operator.query(
      "INSERT INTO role_permissions(role_id,permission_id) SELECT $1,id FROM permissions WHERE key='wholesale.proofs.read'",
      [proofRole],
    );
    await operator.query('INSERT INTO user_roles(user_id,role_id,assigned_at) VALUES($1,$2,now())', [
      adminId,
      proofRole,
    ]);
    const appA = (
      await a.call('wholesale', { businessName: 'A Corp', businessType: 'RETAILER', addressId: addrA })
    ).data.id;
    app.get(Policies).proofKeys = { active: 'k1', keys: new Map([['k1', randomBytes(32)]]) };
    app.get(Policies).proofMaxBytes = 65536;
    const tinyPng = (
      await sharp({
        create: { width: 10, height: 10, channels: 3, background: '#121212' },
      })
        .png()
        .toBuffer()
    ).toString('base64');
    assert.equal(
      (await b.call('wholesale/' + appA + '/proof', { content: tinyPng, consent: true })).status,
      404,
    );

    const catSlug = randomUUID();
    const cat = (await admin.call('admin/categories', { name: 'SecCat', slug: catSlug })).data;
    const sku = 'SEC-' + randomUUID().slice(0, 8);
    const prod = await admin.call('admin/products', {
      name: 'SecProd',
      slug: catSlug,
      description: 'Test',
      categoryId: cat.id,
      variants: [
        {
          sku,
          label: 'Std',
          base: 'PCS',
          units: [{ code: 'PCS', factor: '1', price: '10.00' }],
        },
      ],
    });
    assert.equal(prod.status, 201);
    const prodData = (await a.call('products/' + catSlug)).data;
    const variantId = prodData.variants[0].id;
    const unitId = prodData.variants[0].units[0].id;

    // Cross-account order & return denial (with reconciled item row for financial invariants).
    const orderA = await db.order.create({
      data: {
        customerId: aId,
        orderNumber: 'SH-' + randomUUID(),
        submissionKey: randomUUID(),
        calculationHash: 'a'.repeat(64),
        subtotalAmount: '100.00',
        taxableAmount: '100.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        deliveryAmount: '0.00',
        grandTotal: '100.00',
        status: 'PENDING_PAYMENT',
        paymentStatus: 'PENDING',
        placedAt: new Date(),
        items: {
          create: {
            variantId,
            salesUnitId: unitId,
            productNameSnapshot: 'SecProd',
            skuSnapshot: sku,
            baseUnitCodeSnapshot: 'PCS',
            sellingUnitCodeSnapshot: 'PCS',
            baseUnitsPerSellingUnitSnapshot: '1',
            taxCategoryCodeSnapshot: 'DEV_UNCLASSIFIED',
            quantitySelling: '10',
            quantityBase: '10',
            unitPrice: '10.00',
            taxableAmount: '100.00',
            taxAmount: '0.00',
            lineTotal: '100.00',
          },
        },
      },
    });
    assert.equal((await b.call('orders/' + orderA.id)).status, 404);
    assert.equal((await b.call('orders/' + orderA.id + '/cancel', {})).status, 404);
    assert.equal((await b.call('orders/' + orderA.id + '/returns')).data.rows.length, 0);
    assert.ok(!(await b.call('orders')).data.some((o: { id: string }) => o.id === orderA.id));
    assert.equal(
      (await b.call('payments/razorpay/callback', {
        razorpay_order_id: 'order_test',
        razorpay_payment_id: 'pay_test',
        razorpay_signature: '0'.repeat(64),
      })).status,
      503,
    );

    // Cross-account RFQ & quotation isolation for wholesale buyers + retail denial.
    for (const [who, addr] of [
      [w1, addrW1],
      [w2, (await w2.call('addresses', addrBody)).data.id],
    ] as const) {
      const appId = (
        await who.call('wholesale', {
          businessName: 'Trade ' + randomUUID().slice(0, 6),
          businessType: 'CONTRACTOR',
          addressId: addr,
        })
      ).data.id;
      const uploadRes = await who.call('wholesale/' + appId + '/proof', {
        content: tinyPng,
        consent: true,
      });
      assert.equal(uploadRes.status, 201);
      const proofId = uploadRes.data.id;
      const proofRes = await fetch(base + '/api/v1/admin/proofs/' + proofId, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-shree': '1',
          origin,
          cookie: admin.cookie(),
        },
        body: '{}',
      });
      assert.equal(proofRes.status, 200);
      assert.match(proofRes.headers.get('content-type') ?? '', /^image\/png/);
      assert.equal(proofRes.headers.get('cache-control'), 'no-store');
      assert.equal(
        (await admin.call('admin/wholesale/' + appId, { decision: 'APPROVED', reason: 'Synthetic OK' }))
          .status,
        201,
      );
      assert.equal(
        (await who.call('auth/login', { email: who.details.email, password: who.details.password }))
          .status,
        201,
      );
    }

    // Non-wholesale customer cannot access RFQs.
    assert.equal((await b.call('rfqs')).status, 403);
    assert.equal(
      (await b.call('rfqs', { addressId: addrA, notes: 'x', lines: [{ unitId, quantity: '1' }] }))
        .status,
      403,
    );

    const rfq1 = (
      await w1.call('rfqs', { addressId: addrW1, notes: 'W1 only', lines: [{ unitId, quantity: '1' }] })
    ).data.id;
    assert.equal((await w2.call('rfqs/' + rfq1)).data, null);
    assert.ok(!(await w2.call('rfqs')).data.some((r: { id: string }) => r.id === rfq1));
    assert.equal(
      (await w2.call('quotes/' + randomUUID() + '/decline', {})).status,
      404,
    );
    assert.equal(
      (await w2.call('quotes/' + randomUUID() + '/accept', { addressId: addrW1 })).status,
      503,
    );
    assert.notEqual(w1Id, w2Id);
    assert.notEqual(aId, bId);

    // Suspended wholesale buyer loses RFQ access immediately.
    await operator.query("UPDATE wholesale_accounts SET status='SUSPENDED' WHERE user_id=$1", [
      w1Id,
    ]);
    assert.equal((await w1.call('rfqs')).status, 403);
    assert.equal((await w1.call('rfqs/' + rfq1)).status, 403);
  },
);

test(
  'RBAC separation, staff/customer boundaries, immediate permission revocation, and DB auth table denials',
  { timeout: 60000 },
  async (t) => {
    const app = await bootstrap();
    t.after(() => app.close());
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const db = app.get(Database);
    const operator = new pg.Client({ connectionString: testOperatorUrl() });
    await operator.connect();
    t.after(() => operator.end());

    const grant = async (permissions: string[], rolePrefix = 'S1_') => {
      const c = client(base);
      assert.equal((await c.register()).status, 201);
      const userId = (await c.call('me')).data.id;
      const roleId = randomUUID();
      await operator.query('INSERT INTO roles(id,name) VALUES($1,$2)', [
        roleId,
        rolePrefix + roleId.slice(0, 8),
      ]);
      if (permissions.length) {
        await operator.query(
          'INSERT INTO role_permissions(role_id,permission_id) SELECT $1,id FROM permissions WHERE key=ANY($2)',
          [roleId, permissions],
        );
      }
      await operator.query('INSERT INTO user_roles(user_id,role_id,assigned_at) VALUES($1,$2,now())', [
        userId,
        roleId,
      ]);
      return { c, userId, roleId };
    };

    const shopper = client(base);
    assert.equal((await shopper.register()).status, 201);
    const staffRead = await grant(['staff.read']);
    const custMgr = await grant(['customers.manage']);
    const payRead = await grant(['payments.read']);
    const opsOnly = await grant(['operations.read']);
    const whNoProof = await grant(['wholesale.read', 'wholesale.approve']);
    const demoOnly = await grant(['orders.read'], 'DEMO_SMOKE_CHECK_');

    // Customer denied on all admin routes.
    for (const p of [
      'admin/staff',
      'admin/customers',
      'admin/orders',
      'admin/audit',
      'admin/diagnostics',
      'admin/reports',
      'admin/payments/review',
      'admin/refunds',
      'admin/wholesale/applications',
    ]) {
      assert.equal((await shopper.call(p)).status, 403, 'Expected 403 on ' + p);
    }

    // Independent least-privilege boundaries.
    assert.equal((await staffRead.c.call('admin/staff')).status, 200);
    assert.equal((await staffRead.c.call('admin/customers')).status, 403);
    assert.equal((await staffRead.c.call('admin/orders')).status, 403);
    assert.equal((await staffRead.c.call('admin/audit')).status, 403);
    assert.equal((await staffRead.c.call('admin/diagnostics')).status, 403);
    assert.equal((await staffRead.c.call('admin/reports')).status, 403);

    // customers.manage excludes staff identities even though staff have shopping profiles.
    const custList = (await custMgr.c.call('admin/customers')).data.items;
    assert.ok(!custList.some((x: { id: string }) => x.id === staffRead.userId));
    assert.ok(!custList.some((x: { id: string }) => x.id === demoOnly.userId));
    assert.equal((await custMgr.c.call('admin/customers/' + staffRead.userId)).status, 404);
    assert.equal((await custMgr.c.call('admin/staff')).status, 403);
    const shopperDetail = (
      await custMgr.c.call('admin/customers/' + (await shopper.call('me')).data.id)
    ).data;
    assert.equal(shopperDetail.orders, undefined);
    assert.equal(shopperDetail.wholesaleAccount, undefined);

    // payments.read cannot view orders, initiate refunds, or see linked order numbers in refund queue.
    assert.equal((await payRead.c.call('admin/payments/review')).status, 200);
    assert.equal((await payRead.c.call('admin/refunds')).status, 200);
    assert.equal((await payRead.c.call('admin/orders')).status, 403);
    assert.equal((await payRead.c.call('admin/refunds/' + randomUUID() + '/lookup', {})).status, 403);
    assert.equal((await payRead.c.call('admin/returns/' + randomUUID() + '/refund', {})).status, 403);

    // operations.read without payments.read omits financial diagnostic counts.
    const diag = (await opsOnly.c.call('admin/diagnostics')).data;
    assert.equal(diag.financial, undefined);
    assert.equal((await opsOnly.c.call('admin/reports')).status, 403);

    // wholesale.read + wholesale.approve without wholesale.proofs.read cannot view proofs.
    assert.equal((await whNoProof.c.call('admin/proofs/' + randomUUID(), {})).status, 403);

    // Self-review denied even when actor holds wholesale.read + wholesale.approve.
    const selfAddr = (
      await whNoProof.c.call('addresses', {
        recipientName: 'Self',
        phone: '9000000002',
        addressLine1: '2 Test St',
        city: 'Hyderabad',
        state: 'Telangana',
        stateCode: 'TS',
        pincode: '500074',
      })
    ).data.id;
    const ownApp = (
      await whNoProof.c.call('wholesale', {
        businessName: 'Self Corp',
        businessType: 'RETAILER',
        addressId: selfAddr,
      })
    ).data.id;
    assert.equal(
      (
        await whNoProof.c.call('admin/wholesale/' + ownApp, {
          decision: 'APPROVED',
          reason: 'Self try',
        })
      ).status,
      403,
    );
    const ownAppDetail = (await whNoProof.c.call('admin/wholesale/applications/' + ownApp)).data;
    assert.deepEqual(ownAppDetail.documents, []);

    // Staff notification read respects lost permissions.
    const staffNotice = await db.notification.create({
      data: {
        userId: opsOnly.userId,
        channel: 'IN_APP',
        status: 'DELIVERED',
        templateKey: 'staff.payment',
        body: 'Sensitive payment alert',
      },
    });
    assert.equal((await opsOnly.c.call('notifications/' + staffNotice.id + '/read', {})).data.count, 0);
    assert.equal(
      (await db.notification.findUniqueOrThrow({ where: { id: staffNotice.id } })).readAt,
      null,
    );

    // Immediate permission revocation during an active session (no stale cache).
    await operator.query('DELETE FROM user_roles WHERE user_id=$1 AND role_id=$2', [
      staffRead.userId,
      staffRead.roleId,
    ]);
    assert.equal((await staffRead.c.call('admin/staff')).status, 403);
    assert.deepEqual((await staffRead.c.call('me')).data.permissions, []);

    // Runtime DB cannot access auth_windows or forge email_verifications directly.
    const runtime = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await runtime.connect();
    t.after(() => runtime.end());
    for (const stmt of [
      'SELECT count(*) FROM auth_windows',
      "INSERT INTO auth_windows(bucket,expires_at,attempts) VALUES(repeat('0',64),now(),1)",
      "INSERT INTO email_verifications(user_id,email,token_hash) VALUES(gen_random_uuid(),'a@example.invalid',repeat('0',64))",
      "UPDATE users SET email_verified_at=now() WHERE false",
    ]) {
      await assert.rejects(runtime.query(stmt), { code: '42501' });
    }
  },
);
