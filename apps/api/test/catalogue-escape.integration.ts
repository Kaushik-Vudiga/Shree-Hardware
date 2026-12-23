import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { bootstrap } from '../src/app.js';
import { client } from './client.js';

test('admin brands and categories search escapes backslash, percent, and underscore literally', async (t) => {
  const url = process.env.MIGRATION_DATABASE_URL!.replace(
    '/shree_hardware_dev',
    '/shree_hardware_test',
  );
  assert.match(
    url,
    /^postgresql:\/\/shree_migrator:[a-f0-9]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/,
  );
  const app = await bootstrap();
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const operator = new pg.Client({ connectionString: url });
  await operator.connect();
  t.after(() => operator.end());

  const admin = client(base);
  assert.equal((await admin.register()).status, 201);
  const adminId = (await admin.call('me')).data.id;
  const roleId = randomUUID();
  await operator.query('INSERT INTO roles(id,name) VALUES($1,$2)', [
    roleId,
    'CAT_ESC_' + roleId.slice(0, 8),
  ]);
  await operator.query(
    "INSERT INTO role_permissions(role_id,permission_id) SELECT $1,id FROM permissions WHERE key='catalog.manage'",
    [roleId],
  );
  await operator.query('INSERT INTO user_roles(user_id,role_id,assigned_at) VALUES($1,$2,now())', [
    adminId,
    roleId,
  ]);

  const prefix = 'Esc' + randomUUID().slice(0, 8);
  const cases = [
    { token: '\\', literal: prefix + 'A\\B', decoy: prefix + 'AXB' },
    { token: '%', literal: prefix + 'C%D', decoy: prefix + 'CXYZD' },
    { token: '_', literal: prefix + 'E_F', decoy: prefix + 'EXF' },
  ];

  // Seed active brands directly (no public brand-create endpoint).
  for (const c of cases) {
    for (const name of [c.literal, c.decoy]) {
      const slug = (name + '-' + randomUUID().slice(0, 6))
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      await operator.query(
        'INSERT INTO brands(id,name,slug,is_active,updated_at) VALUES(gen_random_uuid(),$1,$2,true,now())',
        [name, slug],
      );
    }
  }

  // Seed categories through the admin endpoint.
  for (const c of cases) {
    for (const name of [c.literal, c.decoy]) {
      const res = await admin.call('admin/categories', {
        name,
        slug: 'esc-' + randomUUID().slice(0, 12),
      });
      assert.equal(res.status, 201);
    }
  }

  for (const c of cases) {
    const query = prefix + c.literal.slice(prefix.length);
    const brandRes = await admin.call('admin/brands?q=' + encodeURIComponent(query));
    assert.equal(brandRes.status, 200);
    assert.deepEqual(
      brandRes.data.map((b: { name: string }) => b.name),
      [c.literal],
      'brands should match literal ' + c.token + ' only',
    );

    const catRes = await admin.call('admin/categories?q=' + encodeURIComponent(query));
    assert.equal(catRes.status, 200);
    assert.deepEqual(
      catRes.data.items.map((x: { name: string }) => x.name),
      [c.literal],
      'categories should match literal ' + c.token + ' only',
    );

    // Partial wildcard token query must not match the decoy either.
    const wildcardQuery = prefix + c.literal[prefix.length] + c.token;
    const brandWild = await admin.call('admin/brands?q=' + encodeURIComponent(wildcardQuery));
    assert.equal(brandWild.status, 200);
    assert.deepEqual(
      brandWild.data.map((b: { name: string }) => b.name),
      [c.literal],
      'brands wildcard token ' + c.token + ' must not act as SQL wildcard',
    );

    const catWild = await admin.call('admin/categories?q=' + encodeURIComponent(wildcardQuery));
    assert.equal(catWild.status, 200);
    assert.deepEqual(
      catWild.data.items.map((x: { name: string }) => x.name),
      [c.literal],
      'categories wildcard token ' + c.token + ' must not act as SQL wildcard',
    );
  }
});
