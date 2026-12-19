import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
const url = process.env.TEST_DATABASE_URL!;
assert.match(url, /^postgresql:\/\/shree_test:[0-9a-f]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/);
test('runtime isolation and reviewed constraints', async (t) => {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  t.after(() => client.end());
  const q = (sql: string) => client.query(sql);
  assert.deepEqual(
    (
      await q(
        "select current_user, has_database_privilege('shree_hardware_dev','connect') as access, has_table_privilege('inventory_transactions','update') as rewrite",
      )
    ).rows[0],
    { current_user: 'shree_test', access: false, rewrite: false },
  );
  assert.equal((await q('select count(*) from units_of_measure')).rows[0].count, '14');
  for (const stmt of [
    'update orders set grand_total=grand_total',
    'update orders set customer_id=customer_id',
    'update user_sessions set expires_at=expires_at',
    'update users set status=status',
    'update stock_reservations set expires_at=expires_at',
    'update return_request_items set quantity_base=quantity_base',
    'update quotations set valid_until=valid_until',
    'update payment_attempts set amount=amount',
    'update webhook_events set payload=payload',
    'update webhook_events set provider_event_id=provider_event_id',
    'update refunds set amount=amount',
    'update retail_prices set unit_price=unit_price',
    'update wholesale_price_tiers set unit_price=unit_price',
    'update payment_transactions set amount=amount',
    'delete from audit_logs',
    'delete from configuration_reviews',
    'delete from role_permissions',
    'delete from user_roles',
  ])
    await assert.rejects(q(stmt + ' where false'), { code: '42501' });
  await assert.rejects(q('create table forbidden(id integer)'), { code: '42501' });
  await assert.rejects(
    q(
      'insert into inventory_levels(id,location_id,variant_id,on_hand_quantity,updated_at) values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),-1,now())',
    ),
    { code: '23514' },
  );
  await assert.rejects(
    q('insert into carts(id,user_id,updated_at) values(gen_random_uuid(),gen_random_uuid(),now())'),
    { code: '23503' },
  );
  await q('begin');
  await assert.rejects(
    q(
      "insert into carts(id,guest_token_hash,updated_at) select gen_random_uuid(),'collision',now() from generate_series(1,2)",
    ),
    { code: '23505' },
  );
  await q('rollback');
});
