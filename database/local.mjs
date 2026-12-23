import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { join, delimiter } from 'node:path';
import assert from 'node:assert/strict';
import pg from 'pg';
if (process.platform === 'win32')
  process.env.PATH +=
    delimiter + join(process.env.LOCALAPPDATA, 'Programs/DockerDesktop/resources/bin');
const action = process.argv[2];
const dev = 'shree_hardware_dev',
  test = 'shree_hardware_test';
const random = () => randomBytes(32).toString('hex');
const dir = '.local';
const file = dir + '/db.env';
const save = (name, data) => writeFileSync(name, data, { flag: 'wx', mode: 0o600 });
if (action === 'up' && !existsSync(file)) {
  mkdirSync(dir, { recursive: true });
  const port = process.env.PG_PORT || '5432';
  assert(/^\d{4,5}$/.test(port) && Number(port) <= 65535);
  const url = (user, db) =>
    'postgresql://' + user + ':' + random() + '@127.0.0.1:' + port + '/' + db;
  save(dir + '/bootstrap', random());
  const runtime = url('shree_app', dev);
  save('apps/api/.env', 'DATABASE_URL=' + runtime + '\nWEB_ORIGIN=http://127.0.0.1:3000\n');
  save(
    file,
    [
      'PG_PORT=' + port,
      'DATABASE_URL=' + runtime,
      'MIGRATION_DATABASE_URL=' + url('shree_migrator', dev),
      'TEST_DATABASE_URL=' + url('shree_test', test),
    ].join('\n') + '\n',
  );
}
const env = parseEnv(readFileSync(file, 'utf8'));
const port = Number(env.PG_PORT);
const admin = readFileSync(dir + '/bootstrap', 'utf8');

for (const [key, role, db] of [
  ['MIGRATION_DATABASE_URL', 'shree_migrator', dev],
  ['DATABASE_URL', 'shree_app', dev],
  ['TEST_DATABASE_URL', 'shree_test', test],
]) {
  const u = new URL(env[key]);
  assert(
    u.href === 'postgresql://' + role + ':' + u.password + '@127.0.0.1:' + port + '/' + db &&
      /^[a-f0-9]{64}$/.test(u.password),
    'Local URLs only',
  );
}
function docker(args, input) {
  const r = spawnSync('docker', ['compose', '--env-file', file, ...args], {
    input,
    env: { ...process.env, PG_PORT: String(port) },
    maxBuffer: 100 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  assert.equal(r.status, 0, 'Docker command failed');
  return r.stdout;
}
async function use(config, fn) {
  const client = new pg.Client(config);
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
const root = (database, fn) =>
  use({ host: '127.0.0.1', port, user: 'shree_db_admin', password: admin, database }, fn);
const owner = (db, fn) =>
  use({ connectionString: env.MIGRATION_DATABASE_URL.replace('/' + dev, '/' + db) }, fn);
const databases = [
  [dev, 'shree_app'],
  [test, 'shree_test'],
];
const demo = 'shree_hardware_demo';
const isolated = ['demo-setup', 'demo-admin'].includes(action);
if (isolated) {
  assert(
    process.env.SHREE_DEMO === 'local-only' &&
      (!process.env.NODE_ENV || process.env.NODE_ENV === 'development'),
    'Explicit development opt-in required',
  );
  const config = dir + '/demo.env';
  if (action === 'demo-setup' && !existsSync(config)) {
    await root('postgres', async (c) => {
      assert.equal(
        (
          await c.query(
            "select 1 from pg_database where datname=$1 union all select 1 from pg_roles where rolname='shree_demo'",
            [demo],
          )
        ).rowCount,
        0,
        'Unexpected existing demo database or role. Restore the original local configuration.',
      );
    });
    save(
      config,
      'DEMO_URL=postgresql://shree_demo:' + random() + '@127.0.0.1:' + port + '/' + demo + '\n',
    );
  }
  env.DEMO_URL = parseEnv(readFileSync(config, 'utf8')).DEMO_URL;
  const u = new URL(env.DEMO_URL);
  assert(
    /^[a-f0-9]{64}$/.test(u.password) &&
      u.href === 'postgresql://shree_demo:' + u.password + '@127.0.0.1:' + port + '/' + demo,
  );
  databases.splice(0, databases.length, [demo, 'shree_demo']);
}
if (action === 'up' || action === 'demo-setup') {
  docker(['up', '-d', '--wait', 'postgres']);
  await root('postgres', async (c) => {
    for (const [role, key] of isolated
      ? [['shree_demo', 'DEMO_URL']]
      : [
          ['shree_migrator', 'MIGRATION_DATABASE_URL'],
          ['shree_app', 'DATABASE_URL'],
          ['shree_test', 'TEST_DATABASE_URL'],
        ]) {
      if (!(await c.query('select 1 from pg_roles where rolname=$1', [role])).rowCount)
        await c.query(
          'create role ' + role + " login password '" + new URL(env[key]).password + "'",
        );
    }
    for (const [db, user] of databases) {
      if (!(await c.query('select 1 from pg_database where datname=$1', [db])).rowCount)
        await c.query('create database ' + db + ' owner shree_migrator');
      await c.query(
        'revoke all on database ' +
          db +
          ' from public; grant connect on database ' +
          db +
          ' to ' +
          user,
      );
      await owner(db, (d) =>
        d.query(
          'revoke all on schema public from public; grant usage on schema public to ' +
            user +
            '; alter default privileges in schema public grant usage,select on sequences to ' +
            user,
        ),
      );
    }
    if (!isolated) await c.query('revoke connect on database postgres,template1 from public');
  });
  console.log('Local databases provisioned');
}
if (action === 'migrate' || action === 'replay' || action === 'demo-setup') {
  const fresh = action === 'replay' ? 'shree_replay_' + random().slice(0, 12) : null;
  if (fresh) {
    await root('postgres', async (c) => {
      await c.query('create database ' + fresh + ' owner shree_migrator');
      await c.query('revoke all on database ' + fresh + ' from public');
    });
    await owner(fresh, (c) => c.query('revoke all on schema public from public'));
  }
  for (const [db, user] of fresh ? [[fresh, 'shree_test']] : databases) {
    const r = spawnSync(
      process.execPath,
      ['../../node_modules/prisma/build/index.js', 'migrate', 'deploy'],
      {
        cwd: 'apps/api',
        env: {
          ...process.env,
          MIGRATION_DATABASE_URL: env.MIGRATION_DATABASE_URL.replace('/' + dev, '/' + db),
        },
        stdio: 'inherit',
      },
    );
    assert.equal(r.status, 0);
    await owner(db, async (c) => {
      await c.query(readFileSync('database/reference_seed.sql', 'utf8'));
      await c.query(readFileSync('database/local-only.sql', 'utf8'));
      await c.query(readFileSync('database/grants.sql', 'utf8').replaceAll('RUNTIME_ROLE', user));
    });
  }
  if (isolated) {
    await owner(demo, async (c) => {
      await c.query('begin');
      await c.query(readFileSync('database/demo.sql', 'utf8'));
      await c.query(readFileSync('database/simulation.sql', 'utf8'));
      await c.query('commit');
    });
    await use({ connectionString: env.DEMO_URL }, async (c) => {
      const { rows } = await c.query(
        "select current_database() as name,current_user as role, has_database_privilege('shree_hardware_dev','CONNECT') as dev, has_database_privilege('shree_hardware_test','CONNECT') as test, has_table_privilege('audit_logs','DELETE') as erase,has_table_privilege('orders','INSERT') as submit",
      );
      assert.deepEqual(rows[0], {
        name: demo,
        role: 'shree_demo',
        dev: false,
        test: false,
        erase: false,
        submit: true,
      });
    });
    console.log('Isolated demo role, database and synthetic fixtures verified');
  }
  if (fresh) {
    const fingerprint = (db) =>
      owner(
        db,
        async (c) =>
          (
            await c.query(`
 SELECT migration_name,checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL
 UNION ALL SELECT table_name, column_name||':'||udt_name||':'||is_nullable FROM information_schema.columns WHERE table_schema='public'
 UNION ALL SELECT conname,pg_get_constraintdef(oid) FROM pg_constraint WHERE connamespace='public'::regnamespace
 UNION ALL SELECT indexname,indexdef FROM pg_indexes WHERE schemaname='public'
 UNION ALL SELECT key,'permission' FROM permissions ORDER BY 1,2`)
          ).rows,
      );
    assert.deepEqual(await fingerprint(fresh), await fingerprint(dev));
    await owner(fresh, async (c) => {
      const { rows } = await c.query(
        "SELECT has_table_privilege('shree_test','orders','INSERT') as submit, has_table_privilege('shree_test','audit_logs','DELETE') as erase, has_table_privilege('shree_test','_prisma_migrations','SELECT') as migrations",
      );
      assert.deepEqual(rows[0], { submit: true, erase: false, migrations: false });
    });
    console.log('Clean migration replay verified', fresh);
  }
} else if (action === 'demo') {
  await owner(dev, (c) => c.query(readFileSync('database/demo.sql', 'utf8')));
  console.log('Local development fixtures ready');
} else if (action === 'first-admin' || action === 'demo-admin') {
  const id = process.argv[3];
  assert.match(id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
  const rehearsal = isolated && process.argv[4] === '--dry-run';
  assert(process.argv.length === (rehearsal ? 5 : 4), 'Unexpected arguments');
  await owner(isolated ? demo : dev, async (c) => {
    await c.query('begin');
    await c.query('lock table user_roles in exclusive mode');
    const result = await c.query(
      "insert into user_roles(user_id,role_id) select u.id,r.id from users u,roles r where u.id=$1 and u.status='ACTIVE' and r.name='ADMIN' and not exists(select from user_roles where role_id=r.id)",
      [id],
    );
    assert.equal(result.rowCount, 1, 'Active local user required and no admin may exist');
    await c.query('update user_sessions set revoked_at=now() where user_id=$1', [id]);
    await c.query(
      "insert into audit_logs(id,action,entity_type,entity_id) values(gen_random_uuid(),'operator.first_admin','User',$1)",
      [id],
    );
    await c.query(rehearsal ? 'rollback' : 'commit');
    if (rehearsal) console.log('Demo administrator rehearsal rolled back');
  });
} else if (action === 'financial-drill') {
  const { drill } = await import('./financial-drill.mjs');
  await drill({
    owner,
    root,
    docker,
    save,
    random,
    dir,
    restricted(database) {
      assert.match(database, /^shree_recovered_[a-f0-9]{12}$/);
      return { host: '127.0.0.1', port, user: 'shree_db_admin', password: admin, database };
    },
  });
} else if (action === 'restore-test') {
  const dest = 'shree_restore_' + random().slice(0, 12);
  const run = ['exec', '-T', 'postgres'];
  const dump = docker([...run, 'pg_dump', '-U', 'shree_migrator', '-Fc', dev]);
  assert.equal(dump.subarray(0, 5).toString(), 'PGDMP');
  save(dir + '/' + dest + '.dump', dump);
  await root('postgres', async (c) => {
    await c.query('create database ' + dest + ' owner shree_migrator');
    await c.query('revoke all on database ' + dest + ' from public');
  });
  docker([...run, 'pg_restore', '--exit-on-error', '-U', 'shree_migrator', '-d', dest], dump);
  const check = (db) =>
    owner(
      db,
      async (c) =>
        (
          await c.query(
            "select count(*) from information_schema.tables where table_schema='public' union all select count(*) from permissions union all select count(*) from _prisma_migrations",
          )
        ).rows,
    );
  assert.deepEqual(await check(dest), await check(dev));
  // Local verification assumes a quiescent dev DB. Compare aggregate counts
  // and bounded deterministic fingerprints without emitting business data.
  const sample = (db) =>
    owner(db, async (c) => {
      const answer = [];
      for (const table of [
        'products',
        'product_variants',
        'variant_sales_units',
        'retail_prices',
        'inventory_levels',
        'orders',
        'order_items',
        'payment_transactions',
        'invoices',
        'refunds',
      ]) {
        const { rows } = await c.query(`select (select count(*) from ${table})::int as n,
     md5(string_agg(md5(to_jsonb(t)::text),'' order by t.id)) as digest
     from (select * from ${table} order by id limit 200) t`);
        answer.push(rows[0]);
      }
      return answer;
    });
  const restored = await sample(dest);
  assert(
    JSON.stringify(restored) === JSON.stringify(await sample(dev)),
    'Business probes differ. Stop local writers before another drill.',
  );
  // Assume the runtime role only in this read-only transaction. Do not give
  // the application CONNECT on a database containing a restored copy.
  await root(dest, async (c) => {
    await c.query('begin read only');
    await c.query('set local role shree_app');
    const { rows } = await c.query(`select current_user as actor,
    exists(select from roles where name='ADMIN') as ready,
    has_table_privilege('audit_logs','DELETE') as erase,
    not exists(select from inventory_levels where reserved_quantity<0 or on_hand_quantity<reserved_quantity) as balanced,
    (select count(*)::int from products) as products,
    (select count(*)::int from orders) as orders`);
    assert.deepEqual(rows[0], {
      actor: 'shree_app',
      ready: true,
      erase: false,
      balanced: true,
      products: restored[0].n,
      orders: restored[5].n,
    });
    await c.query('rollback');
    console.log(
      'Runtime-role readiness and stock bounds verified. Product and order counts',
      restored[0].n,
      restored[5].n,
    );
  });
  console.log('Restored and verified', dest);
} else if (action !== 'up')
  throw Error('Use up, migrate, replay, demo, first-admin or restore-test');
