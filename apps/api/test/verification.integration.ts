import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { bootstrap } from '../src/app.js';
import { Database } from '../src/database.js';
import { Verification } from '../src/modules/verification.js';
import { client } from './client.js';
import { hash } from '../src/common.js';

test('verification is owner-bound, private, expiring and consumed once', async (t) => {
  const app = await bootstrap();
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const owner = client(await app.getUrl()),
    other = client(await app.getUrl());
  const db = app.get(Database),
    service = app.get(Verification);
  const request = 'auth/verification/request',
    confirm = 'auth/verification/confirm';
  assert.equal((await owner.call(request, {})).status, 401);
  await owner.register();
  await other.register();
  const profile = (await owner.call('me')).data;
  const userId = profile.id;
  assert.equal(profile.emailVerified, false);
  assert.equal((await owner.call(request, {})).status, 503);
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
  const age = async (s: number) =>
    operator.query(
      "UPDATE email_verifications SET issued_at=issued_at-$2*interval '1 second',expires_at=expires_at-$2*interval '1 second' WHERE user_id=$1",
      [userId, s],
    );
  const seen: string[] = [];
  const issue = () =>
    service.request(userId, async (email, key) => {
      assert.equal(email, owner.details.email);
      const record = await db.emailVerification.findUniqueOrThrow({ where: { userId } });
      assert.equal(record.tokenHash, hash(key));
      assert.ok(!JSON.stringify(record).includes(key));
      seen.push(key);
    });
  assert.deepEqual(await issue(), { received: true });
  await issue();
  assert.equal(seen.length, 1);
  const consume = (token: string) => owner.call(confirm, { token });
  await age(65);
  await issue();
  assert.equal((await consume(seen[0])).status, 401);
  assert.equal((await other.call(confirm, { token: seen[1] })).status, 401);
  await age(960);
  assert.equal((await consume(seen[1])).status, 401);
  await issue();
  const pair = await Promise.all([consume(seen[2]), consume(seen[2])]);
  assert.deepEqual(pair.map((x) => x.status).sort(), [201, 401]);
  assert.equal((await consume(seen[2])).status, 401);
  assert.equal((await owner.call('me')).data.emailVerified, true);
  assert.equal((await other.call('me')).data.emailVerified, false);
  await issue();
  assert.equal(seen.length, 3);
  assert.equal(await db.emailVerification.count({ where: { userId } }), 0);
  const events = await db.auditLog.findMany({
    where: { entityId: userId, action: 'account.verified' },
  });
  assert.equal(events.length, 1);
  assert.ok(!JSON.stringify(events).includes(seen[2]));
  await assert.rejects(db.user.update({ where: { id: userId }, data: { emailVerifiedAt: null } }));
  await assert.rejects(
    db.user.create({
      data: {
        email: 'verified-' + userId + '@example.invalid',
        passwordHash: 'disabled',
        emailVerifiedAt: new Date(),
      },
    }),
  );
  await assert.rejects(db.authWindow.findMany());
});
test('two application instances share a bounded login window', async (t) => {
  const peers = await Promise.all([bootstrap(), bootstrap()]);
  const clients = await Promise.all(
    peers.map(async (peer) => {
      t.after(() => peer.close());
      await peer.listen(0, '127.0.0.1');
      return client(await peer.getUrl());
    }),
  );
  const { email, password } = clients[0].details;
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      clients[i % 2].call('auth/login', { email: i % 2 ? email.toUpperCase() : email, password }),
    ),
  );
  assert.equal(results.filter((r) => r.status === 429).length, 2);
  assert.equal(results.filter((r) => r.status === 401).length, 8);
  assert.equal(
    (await clients[1].call('auth/login', { email: clients[1].details.email, password })).status,
    401,
  );
});
