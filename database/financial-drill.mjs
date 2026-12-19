import { plans } from './plans.mjs';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../apps/api/dist/src/generated/prisma/client.js';

const integrity = `WITH ledger AS (
 SELECT payment_attempt_id,
 sum(amount) FILTER(WHERE transaction_type='CAPTURE') AS captured,
 sum(amount) FILTER(WHERE transaction_type='REFUND') AS refunded
 FROM payment_transactions WHERE status='SUCCESS' GROUP BY 1
), claims AS (
 SELECT payment_attempt_id,sum(amount) FILTER(WHERE status='SUCCEEDED') AS done,
 sum(amount) FILTER(WHERE status IN ('SUCCEEDED','PENDING','PROCESSING')) AS held
 FROM refunds GROUP BY 1
), reserved AS (
 SELECT i.inventory_level_id,sum(i.quantity_base) AS total
 FROM stock_reservation_items i JOIN stock_reservations r ON r.id=i.reservation_id WHERE r.status='ACTIVE' GROUP BY 1
), totals AS (
 SELECT order_id,sum(line_total) AS amount FROM order_items GROUP BY 1
)
SELECT
 (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated) AS unvalidated,
 (SELECT count(*) FROM orders o LEFT JOIN totals t ON t.order_id=o.id WHERE t.amount IS NULL OR o.grand_total<>o.subtotal_amount-o.discount_amount+o.tax_amount+o.delivery_amount OR t.amount+o.delivery_amount+coalesce((select sum(tax_amount) from order_charge_tax_lines x where x.order_id=o.id),0)<>o.grand_total) AS orders,
 (SELECT count(*) FROM payment_attempts a JOIN orders o ON o.id=a.order_id LEFT JOIN ledger l ON l.payment_attempt_id=a.id LEFT JOIN claims c ON c.payment_attempt_id=a.id WHERE
   a.amount<>o.grand_total OR a.currency_code<>o.currency_code OR
   (a.status='CAPTURED' AND l.captured IS DISTINCT FROM a.amount) OR (a.status<>'CAPTURED' AND l.captured IS NOT NULL)
   OR coalesce(l.refunded,0)<>coalesce(c.done,0) OR coalesce(c.held,0)>coalesce(l.captured,0)) AS amounts,
 (SELECT count(*) FROM inventory_levels l LEFT JOIN reserved r ON r.inventory_level_id=l.id WHERE l.on_hand_quantity<l.reserved_quantity OR l.reserved_quantity<0 OR l.reserved_quantity<>coalesce(r.total,0)) AS stock,
 (SELECT count(*) FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.grand_total<>o.grand_total OR i.seller_snapshot IS NULL OR i.buyer_snapshot IS NULL OR NOT EXISTS (SELECT FROM invoice_items x WHERE x.invoice_id=i.id)) AS invoices,
 (SELECT count(*) FROM quotations q LEFT JOIN orders o ON o.quotation_id=q.id JOIN quotation_requests a ON a.id=q.request_id WHERE (q.status='CONVERTED')<>(o.id IS NOT NULL) OR o.grand_total<>q.grand_total OR o.customer_id<>a.customer_id) AS quotes,
 (SELECT count(*) FROM configuration_reviews r JOIN configuration_drafts d ON d.id=r.draft_id WHERE d.author_id<>r.author_id OR r.reviewer_id=r.author_id) AS reviews,
 (SELECT count(*) FROM return_request_items i JOIN return_requests r ON r.id=i.return_request_id JOIN order_items o ON o.id=i.order_item_id WHERE o.order_id<>r.order_id) AS ownership`;

async function snapshot(client) {
  const tables = (
    await client.query(
      "select tablename from pg_tables where schemaname='public' order by tablename",
    )
  ).rows;
  const rows = {};
  for (const { tablename } of tables) {
    assert.match(tablename, /^[a-z_]+$/);
    rows[tablename] = (
      await client.query(
        `select count(*)::int as n,md5(string_agg(h,'' order by h)) as fingerprint from (select md5(to_jsonb(t)::text) h from "${tablename}" t) x`,
      )
    ).rows[0];
  }
  return rows;
}

async function verify(client) {
  const migrations = readdirSync('apps/api/prisma/migrations', { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  assert.deepEqual(
    (
      await client.query(
        'select migration_name from _prisma_migrations where finished_at is not null and rolled_back_at is null order by migration_name',
      )
    ).rows.map((r) => r.migration_name),
    migrations,
  );
  const violations = (await client.query(integrity)).rows[0];
  console.log('Invariant violations', violations);
  for (const [k, v] of Object.entries(violations)) assert.equal(Number(v), 0, k);
  const flags = (
    await client.query(`select
 exists(select from payment_attempts where status='FAILED') as failed,
 exists(select from payment_transactions where transaction_type='CAPTURE' and status='SUCCESS') as captured,
 exists(select from payment_transactions where transaction_type='REFUND' and status='SUCCESS') as refunded,
 exists(select from orders where quotation_id is not null) as converted,
 exists(select from webhook_events where processing_status='FAILED') as exception,
 not exists(select from pg_roles where rolname in ('shree_test','shree_app','shree_demo') and has_database_privilege(rolname,current_database(),'CONNECT')) as isolated`)
  ).rows[0];
  for (const [k, v] of Object.entries(flags)) assert.equal(v, true, k);
  return (
    await client.query(
      `select transaction_type,sum(amount) amount from payment_transactions where status='SUCCESS' group by 1 order by 1`,
    )
  ).rows;
}

async function readServices(config) {
  process.env.NODE_ENV = 'test';
  const { Reporting } = await import('../apps/api/dist/src/modules/reports.js');
  const { Checkout } = await import('../apps/api/dist/src/modules/checkout.js');
  // No HTTP listener, environment URL override, new role or lasting CONNECT grant.
  const db = new PrismaClient({
    adapter: new PrismaPg({
      ...config,
      max: 1,
      options: '-c default_transaction_read_only=on -c role=shree_test',
    }),
  });
  try {
    const [guard] =
      await db.$queryRaw`select current_user::text as actor,current_setting('transaction_read_only') as ro,has_table_privilege('audit_logs','DELETE') or has_table_privilege('payment_transactions','UPDATE') as rewrite`;
    assert.deepEqual(guard, { actor: 'shree_test', ro: 'on', rewrite: false });
    const order = await db.order.findFirstOrThrow({
      where: { invoice: { isNot: null } },
      select: { customerId: true, id: true, createdAt: true },
    });
    const detail = await new Checkout(db).detail(order.customerId, order.id);
    assert.ok(detail.invoice && detail.items.length);
    const day = new Date(+order.createdAt + 19800000).toISOString().slice(0, 10);
    assert.ok((await new Reporting(db).metrics({ from: day, to: day })).orders > 0);
    console.log(
      'PASS restored customer order detail, invoice and daily report as read-only test role',
    );
  } finally {
    await db.$disconnect();
  }
}

export async function drill({ owner, root, docker, save, random, dir, restricted }) {
  const suffix = random().slice(0, 12),
    source = 'shree_drill_' + suffix,
    target = 'shree_recovered_' + suffix;
  const create = (db) =>
    root('postgres', async (c) => {
      await c.query(
        'create database ' +
          db +
          ' owner shree_migrator template ' +
          (db === source ? 'shree_hardware_test' : 'template0') +
          ' allow_connections false',
      );
      await c.query('revoke all on database ' + db + ' from public');
      await c.query('alter database ' + db + ' allow_connections true');
    });
  console.log('Synthetic source and restore', source, target);
  await create(source);
  const original = await owner(source, async (c) => {
    // There is no live failure adapter. Add a single terminal failure only to the disposable clone.
    await c.query(`insert into payment_attempts(id,order_id,provider,idempotency_key,amount,currency_code,status,failure_code,updated_at)
 select gen_random_uuid(),id,'RAZORPAY','drill-'||gen_random_uuid(),grand_total,currency_code,'FAILED','DRILL_ONLY',now()
 from orders where status='CANCELLED' and not exists(select from payment_attempts where status='FAILED') limit 1`);
    const rows = await snapshot(c);
    for (const name of 'users customer_addresses products product_variants variant_sales_units retail_prices wholesale_price_tiers wholesale_applications quotations orders order_items stock_reservations inventory_transactions payment_transactions invoices return_requests refunds coupon_redemptions notifications audit_logs configuration_reviews'.split(
      ' ',
    ))
      assert.ok(rows[name].n, 'Missing synthetic ' + name + '. Run npm run integration first.');
    return { rows, ledger: await verify(c) };
  });
  const cmd = ['exec', '-T', 'postgres'];
  const start = performance.now();
  const dump = docker([...cmd, 'pg_dump', '-U', 'shree_migrator', '-Fc', source]);
  assert.equal(dump.subarray(0, 5).toString(), 'PGDMP');
  save(dir + '/' + target + '.dump', dump);
  const backupMs = Math.round(performance.now() - start);
  await create(target);
  const restore = performance.now();
  docker(
    [
      ...cmd,
      'pg_restore',
      '--exit-on-error',
      '--single-transaction',
      '-U',
      'shree_migrator',
      '-d',
      target,
    ],
    dump,
  );
  const restoreMs = Math.round(performance.now() - restore);
  console.log({ backupMs, restoreMs, bytes: dump.length });
  await owner(target, async (c) => {
    const rows = await snapshot(c);
    for (const name of new Set([...Object.keys(original.rows), ...Object.keys(rows)]))
      assert(
        JSON.stringify(rows[name]) === JSON.stringify(original.rows[name]),
        'Count or digest mismatch ' + name,
      );
    assert.deepEqual(await verify(c), original.ledger);
    console.log('Verified', Object.keys(rows).length, 'tables', original.ledger);
    console.log(Object.fromEntries(Object.entries(rows).map(([name, row]) => [name, row.n])));
  });
  await readServices(restricted(target));
  await root(target, plans);
}
