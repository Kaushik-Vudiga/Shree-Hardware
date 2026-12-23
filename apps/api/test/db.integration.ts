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

  // Phase 8 Slice 4: least-privilege role flags, cross-DB denials, narrowed columns, and trigger EXECUTE.
  assert.deepEqual(
    (
      await q(
        `select rolsuper, rolcreaterole, rolcreatedb, rolbypassrls from pg_roles where rolname=current_user`,
      )
    ).rows[0],
    { rolsuper: false, rolcreaterole: false, rolcreatedb: false, rolbypassrls: false },
  );
  assert.deepEqual(
    (
      await q(
        `select
          has_database_privilege('postgres','connect') as pg_conn,
          has_database_privilege('template1','connect') as tpl_conn,
          has_database_privilege('shree_hardware_dev','connect') as dev_conn,
          has_database_privilege('shree_hardware_demo','connect') as demo_conn,
          has_schema_privilege('public','create') as pub_create,
          has_table_privilege('_prisma_migrations','select') as mig_sel,
          has_table_privilege('wholesale_documents','update') as proof_upd,
          has_table_privilege('wholesale_documents','delete') as proof_del,
          has_function_privilege('public','guard_scheduled_price()','execute') as trig_pub,
          has_function_privilege(current_user,'guard_scheduled_price()','execute') as trig_rt`,
      )
    ).rows[0],
    {
      pg_conn: false,
      tpl_conn: false,
      dev_conn: false,
      demo_conn: false,
      pub_create: false,
      mig_sel: false,
      proof_upd: false,
      proof_del: false,
      trig_pub: false,
      trig_rt: false,
    },
  );
  for (const stmt of [
    'update product_variants set sku=sku',
    'update variant_sales_units set is_active=is_active',
    'update variant_sales_units set base_units_per_selling_unit=base_units_per_selling_unit',
    'update wholesale_applications set user_id=user_id',
    'update wholesale_applications set business_name=business_name',
    'update wholesale_accounts set user_id=user_id',
    'update wholesale_accounts set application_id=application_id',
    'update wholesale_accounts set approved_by_user_id=approved_by_user_id',
    'update shipments set order_id=order_id',
    'update shipments set inventory_location_id=inventory_location_id',
    'update inventory_levels set variant_id=variant_id',
    'update inventory_levels set location_id=location_id',
    'update carts set user_id=user_id',
    'update carts set guest_token_hash=guest_token_hash',
    'update invoice_sequences set financial_year=financial_year',
    'update wholesale_documents set sealed_content=sealed_content',
    'delete from wholesale_documents',
    'select 1 from _prisma_migrations',
  ])
    await assert.rejects(q(stmt + ' where false'), { code: '42501' });
  await assert.rejects(q('select guard_scheduled_price()'), { code: '42501' });

  // Verify proof_blob_size check constraint rejects 0-byte and mismatched ciphertext sizes.
  await assert.rejects(
    q(
      `insert into wholesale_documents(id,application_id,document_type,storage_key,original_name,mime_type,file_size_bytes,sealed_content)
       values(gen_random_uuid(),gen_random_uuid(),'BUSINESS_REGISTRATION','v1/k/00000000-0000-0000-0000-000000000001','a.png','image/png',10,decode('00','hex'))`,
    ),
    { code: '23514' },
  );
  await assert.rejects(
    q(
      `insert into wholesale_documents(id,application_id,document_type,storage_key,original_name,mime_type,file_size_bytes,sealed_content)
       values(gen_random_uuid(),gen_random_uuid(),'BUSINESS_REGISTRATION','v1/k/00000000-0000-0000-0000-000000000002','a.png','image/png',0,decode(repeat('00',28),'hex'))`,
    ),
    { code: '23514' },
  );
  // Verify > 524288 byte proof size rejected by proof_blob_size constraint.
  await assert.rejects(
    q(
      `insert into wholesale_documents(id,application_id,document_type,storage_key,original_name,mime_type,file_size_bytes,sealed_content)
       values(gen_random_uuid(),gen_random_uuid(),'BUSINESS_REGISTRATION','v1/k/00000000-0000-0000-0000-000000000003','a.png','image/png',524289,decode(repeat('00',28),'hex'))`,
    ),
    { code: '23514' },
  );
});
