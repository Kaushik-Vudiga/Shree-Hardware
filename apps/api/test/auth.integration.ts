import pg from 'pg';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootstrap } from '../src/app.js';
import { Identity } from '../src/modules/identity.js';
import { Database } from '../src/database.js';
import { client } from './client.js';
test('CSRF, escalation, rotation, revocation, expiry, reset replay and rate limit', async (t) => {
  const app = await bootstrap();
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const u = client(await app.getUrl());
  const { email, password } = u.details;
  const login = () => u.call('auth/login', { email, password });
  assert.equal((await u.call('me')).status, 401);
  assert.equal(
    (await u.call('auth/register', u.details, 'POST', '', 'https://invalid.example')).status,
    403,
  );
  assert.equal((await u.call('auth/register', { ...u.details, role: 'ADMIN' })).status, 400);
  const reg = await u.register();
  assert.equal(reg.status, 201);
  assert.match(reg.headers.get('set-cookie')!, /HttpOnly; Secure; SameSite=Lax/);
  const profile = (await u.call('me')).data;
  assert.deepEqual(profile.permissions, []);
  const old = u.cookie();
  assert.equal((await login()).status, 201);
  assert.notEqual(old, u.cookie());
  assert.equal((await u.call('me', undefined, 'GET', old)).status, 401);
  // Runtime cannot change account state or extend token expiry. Age only this fixture.
  const connectionString = process.env.MIGRATION_DATABASE_URL!.replace(
    'shree_hardware_dev',
    'shree_hardware_test',
  );
  assert.match(
    connectionString,
    /^postgresql:\/\/shree_migrator:[a-f0-9]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/,
  );
  const operator = new pg.Client({ connectionString });
  await operator.connect();
  t.after(() => operator.end());
  const check = async (sql: string) => {
    await operator.query(sql, [profile.id]);
    assert.equal((await u.call('me')).status, 401);
  };
  await check("update users set status='SUSPENDED' where id=$1");
  await operator.query("update users set status='ACTIVE' where id=$1", [profile.id]);
  await check("update user_sessions set last_seen_at=now()-interval '31 minutes' where user_id=$1");
  await check(
    "update user_sessions set last_seen_at=now(),expires_at=now()-interval '1 minute' where user_id=$1",
  );
  await login();
  const before = u.cookie();
  await u.call('auth/logout', {});
  assert.equal((await u.call('me', undefined, 'GET', before)).status, 401);
  await login();
  const auth = app.get(Identity);
  let secret = '';
  await auth.requestReset(email, async (_, value) => {
    secret = value;
  });
  const body = { token: secret, password: password + '2' };
  const results = await Promise.all([u.call('auth/reset', body), u.call('auth/reset', body)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 401]);
  assert.equal((await u.call('me')).status, 401);
  for (let i = 0; i < 8; i++) await u.call('auth/login', {});
  assert.equal((await login()).status, 429);
});

test('password reauthentication, revocation, reset fencing and session privacy', async (t) => {
  const app = await bootstrap();
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl(),
    a = client(base),
    b = client(base),
    other = client(base);
  const { email, password } = a.details,
    db = app.get(Database);
  const change = 'auth/password',
    revoke = 'auth/sessions/revoke-others',
    list = 'auth/sessions';
  const payload = { currentPassword: password, newPassword: password + '#' };
  assert.equal((await a.call(change, payload)).status, 401);
  await a.register();
  await other.register();
  const profile = (await a.call('me')).data;
  const login = () => b.call('auth/login', { email, password });
  assert.equal((await login()).status, 201);
  const sessions = (await a.call(list)).data;
  assert.deepEqual(Object.keys(sessions).sort(), ['createdAt', 'expiresAt', 'others']);
  assert.equal(sessions.others, 1);
  assert.equal((await a.call(revoke, { currentPassword: password + '!' })).status, 401);
  assert.equal((await b.call('me')).status, 200);
  assert.equal((await a.call(revoke, { currentPassword: password })).status, 201);
  assert.equal((await b.call('me')).status, 401);
  assert.equal((await a.call(list)).data.others, 0);
  await login();
  assert.equal((await a.call(change, { ...payload, userId: profile.id })).status, 400);
  assert.equal((await a.call(change, { ...payload, newPassword: password })).status, 400);
  assert.equal((await a.call(change, { ...payload, currentPassword: password + '!' })).status, 401);
  let secret = '';
  await app.get(Identity).requestReset(email, async (_, value) => {
    secret = value;
  });
  const race = await Promise.all([a.call(change, payload), b.call(change, payload)]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 401]);
  assert.equal((await a.call('me')).status, 401);
  assert.equal((await b.call('me')).status, 401);
  assert.equal((await other.call('me')).status, 200);
  assert.equal((await a.call('auth/reset', { token: secret, password })).status, 401);
  assert.equal((await login()).status, 401);
  assert.equal((await a.call('auth/login', { email, password: payload.newPassword })).status, 201);
  assert.equal(
    await db.auditLog.count({ where: { action: 'account.password', entityId: profile.id } }),
    1,
  );
});
