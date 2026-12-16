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
