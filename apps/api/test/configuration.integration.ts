import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { bootstrap } from '../src/app.js';
import { Database } from '../src/database.js';
import { Policies } from '../src/policies.js';
import { client } from './client.js';
test('inactive proposals preserve versions, independent review and grants', async (t) => {
  const url = process.env.MIGRATION_DATABASE_URL!.replace(
    '/shree_hardware_dev',
    '/shree_hardware_test',
  );
  assert.match(
    url,
    /^postgresql:\/\/shree_migrator:[a-f0-9]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/,
  );
  const app = await bootstrap();
  await app.listen(0, '127.0.0.1');
  t.after(() => app.close());
  const db = app.get(Database),
    base = await app.getUrl(),
    op = new pg.Client({ connectionString: url });
  await op.connect();
  t.after(() => op.end());
  const editor = client(base),
    reviewer = client(base),
    shopper = client(base);
  const grant = async (user: typeof editor, permissions: string[]) => {
    await user.register();
    const who = (await user.call('me')).data.id;
    const role = randomUUID();
    await op.query('insert into roles(id,name) values($1,$2)', [role, 'CFG_' + role]);
    await op.query('insert into role_permissions select $1,id from permissions where key=any($2)', [
      role,
      permissions,
    ]);
    await op.query('insert into user_roles select $1,$2,now()', [who, role]);
    return who;
  };
  await shopper.register();
  const author = await grant(editor, ['configuration.draft', 'configuration.review']);
  await grant(reviewer, ['configuration.review']);
  const code = randomUUID().toUpperCase();
  const path = 'admin/configuration',
    drafts = path + '/drafts';
  const data = {
    topic: 'DELIVERY',
    code,
    validFrom: '2030-02-01',
    validUntil: '2030-03-01',
    baseVersion: 0,
    body: {
      zone: 'Synthetic',
      pin: (
        await op.query(
          "SELECT n::text pin FROM generate_series(900000,999998) n WHERE NOT EXISTS (SELECT FROM configuration_drafts WHERE body->>'pin'=n::text) LIMIT 1",
        )
      ).rows[0].pin,
      fee: '1.00',
      minimum: '',
      opens: '08:00',
      closes: '12:00',
      availability: 'UNAVAILABLE',
    },
  };
  assert.equal((await shopper.call(path + '?topic=DELIVERY')).status, 403);
  assert.equal((await reviewer.call(drafts, data)).status, 403);
  for (const invalid of [
    { ...data, active: true },
    { ...data, validUntil: data.validFrom },
    { ...data, body: { ...data.body, secret: 'x' } },
    { ...data, body: { ...data.body, fee: '0.001' } },
    { ...data, body: { ...data.body, opens: '14:00' } },
  ])
    assert.equal((await editor.call(drafts, invalid)).status, 400);
  assert.deepEqual((await editor.call(path + '/preview', data)).data, data);
  const first = (await editor.call(drafts, data)).data;
  const note = { decision: 'ENDORSED', note: 'Test only' };
  const review = (key: string) => path + '/' + key + '/review';
  assert.equal((await editor.call(review(first.id), note)).status, 403);
  await assert.rejects(
    db.configurationReview.create({
      data: { draftId: first.id, authorId: author, reviewerId: author, ...note },
    }),
  );
  await assert.rejects(db.configurationDraft.delete({ where: { id: first.id } }));
  const write = () => editor.call(drafts, { ...data, baseVersion: 1 });
  assert.deepEqual((await Promise.all([write(), write()])).map((r) => r.status).sort(), [201, 409]);
  assert.equal((await reviewer.call(review(first.id), note)).status, 409);
  const queue = path + '?topic=DELIVERY&code=' + code;
  const current = (await reviewer.call(queue)).data.items;
  assert.equal(current.length, 2);
  assert.equal(current[0].version, 2);
  const key = current[0].id;
  assert.equal((await reviewer.call(review(key), { ...note, decision: 'ACTIVE' })).status, 400);
  assert.equal((await reviewer.call(review(key), note)).status, 201);
  assert.equal((await reviewer.call(review(key), note)).status, 409);
  assert.equal((await editor.call(path + '/' + key + '/activate', {})).status, 404);
  assert.equal((await editor.call(queue)).data.items[0].review.decision, 'ENDORSED');
  assert.equal(
    await db.auditLog.count({ where: { entityId: key, action: 'configuration.ENDORSED' } }),
    1,
  );
  const adjacent = { ...data, validFrom: data.validUntil, validUntil: '' };
  const submit = async (row: unknown) => (await editor.call(drafts, row)).data.id;
  const next = () => submit({ ...adjacent, code: randomUUID() });
  const a = await next(),
    b = await next();
  const endorsements = await Promise.all([a, b].map((key) => reviewer.call(review(key), note)));
  assert.deepEqual(endorsements.map((x) => x.status).sort(), [201, 409]);
  const conflict = await submit({ ...data, code: randomUUID() });
  assert.equal((await reviewer.call(review(conflict), note)).status, 409);
  assert.equal(
    (await reviewer.call(review(conflict), { ...note, decision: 'REJECTED' })).status,
    201,
  );
  const support = {
    ...data,
    topic: 'SUPPORT',
    body: {
      contact: 'owner@example.invalid',
      delivery: 'Test',
      returns: 'Test',
      warranty: 'Test',
      privacy: 'Test',
      terms: 'Test',
    },
  };
  const supportId = await submit(support);
  assert.equal((await reviewer.call(review(supportId), note)).status, 201);
  assert.equal((await shopper.call(path + '?topic=SUPPORT')).status, 403);
  assert.equal(
    (await editor.call(drafts, { ...support, body: { ...support.body, contact: 'invalid' } }))
      .status,
    400,
  );
  assert.equal(app.get(Policies).settlement, undefined);
  assert.equal(app.get(Policies).returns, undefined);
});
