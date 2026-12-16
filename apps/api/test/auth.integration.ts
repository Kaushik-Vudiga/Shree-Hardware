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
  const db = app.get(Database);
  await db.userSession.updateMany({
    where: { userId: profile.id },
    data: { expiresAt: new Date(0) },
  });
  assert.equal((await u.call('me')).status, 401);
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
