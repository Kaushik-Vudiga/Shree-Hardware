import { parseEnv } from 'node:util';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import pg from 'pg';
assert.equal(process.env.NODE_ENV, 'test');
const env = parseEnv(readFileSync('.local/db.env', 'utf8'));
const connectionString = env.MIGRATION_DATABASE_URL.replace(
  '/shree_hardware_dev',
  '/shree_hardware_test',
);
assert.match(
  connectionString,
  /^postgresql:\/\/shree_migrator:[a-f0-9]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/,
);
process.env.TEST_DATABASE_URL = env.TEST_DATABASE_URL;
const { bootstrap } = await import('../apps/api/dist/src/app.js');
const { client } = await import('../apps/api/dist/test/client.js');
const operator = new pg.Client({ connectionString });
await operator.connect();
const app = await bootstrap();
try {
  await app.listen(0, '127.0.0.1');
  const staff = client(await app.getUrl());
  assert.equal((await staff.register()).status, 201);
  const id = (await staff.call('me')).data.id;
  try {
    await operator.query(
      "insert into user_roles select $1,id,now() from roles where name='ADMIN'",
      [id],
    );
    console.log(
      (
        await operator.query(
          'select (select count(*) from products) products,(select count(*) from orders) orders,(select count(*) from users) users,(select count(*) from notifications) notifications,(select count(*) from webhook_events) events',
        )
      ).rows[0],
    );
    const routes = [
      'products',
      'products?q=fixture',
      'admin/customers',
      'admin/order-history',
      'admin/inventory/movements',
      'admin/payments/review',
      'admin/wholesale/applications',
      'admin/rfqs',
      'admin/reports/activity',
      'admin/promotions',
      'admin/notifications',
      'admin/diagnostics',
    ];
    for (const path of routes) {
      let bytes = 0;
      async function request() {
        const start = performance.now();
        const response = await staff.call(path);
        const ms = performance.now() - start;
        assert.equal(response.status, 200, path);
        bytes = Math.max(bytes, Buffer.byteLength(JSON.stringify(response.data)));
        return ms;
      }
      await request();
      const stats = [];
      for (const concurrency of [1, 4]) {
        const times = [];
        for (let round = 0; round < 20 / concurrency; round++)
          times.push(...(await Promise.all(Array.from({ length: concurrency }, request))));
        times.sort((a, b) => a - b);
        stats.push([times[9], times[18]].map((v) => v.toFixed(1)).join('/'));
      }
      console.log(path, bytes, ...stats);
    }
  } finally {
    await operator.query(
      "delete from user_roles where user_id=$1 and role_id=(select id from roles where name='ADMIN')",
      [id],
    );
  }
} finally {
  await app.close();
  await operator.end();
}
