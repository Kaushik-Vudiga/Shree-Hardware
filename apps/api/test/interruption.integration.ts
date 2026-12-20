import { createServer } from 'node:net';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Database } from '../src/database.js';
import { Dispatch } from '../src/modules/notifications.js';

test(
  'a process exits after claim, a new worker recovers only after lease expiry',
  { timeout: 60000 },
  async (t) => {
    const db = new Database();
    t.after(() => db.$disconnect());
    const user = await db.user.create({
      data: {
        email: randomUUID() + '@example.invalid',
        passwordHash: 'disabled',
        status: 'PENDING_VERIFICATION',
      },
    });
    const eventType = 'test.interruption';
    const message = await db.notification.create({
      data: { userId: user.id, channel: 'IN_APP', templateKey: eventType, body: 'Synthetic only' },
    });
    const idempotencyKey = eventType + '.' + message.id;
    const where = { idempotencyKey };
    await db.notificationOutbox.create({
      data: {
        idempotencyKey,
        eventType,
        aggregateId: message.id,
        aggregateType: 'test',
        payload: { noticeId: message.id },
      },
    });
    const run = async (mode: string, key = idempotencyKey, url = process.env.TEST_DATABASE_URL) => {
      const child = fork(new URL('./lease-child.js', import.meta.url), [mode, key], {
        execArgv: [],
        env: {
          NODE_ENV: 'test',
          TEST_DATABASE_URL: url,
          SystemRoot: process.env.SystemRoot,
          PATH: process.env.PATH,
        },
        timeout: 25000,
      });
      const seen: unknown[] = [];
      child.on('message', (v) => seen.push(v));
      const [code] = await once(child, 'exit');
      assert.equal(code, mode === 'interrupt' ? 71 : 0);
      return seen;
    };
    assert.deepEqual(await run('interrupt'), ['claimed']);
    const held = await db.notificationOutbox.findUniqueOrThrow({ where });
    assert.equal(held.attemptCount, 1);
    assert.equal(held.status, 'PROCESSING');
    const queue = new Dispatch(db);
    assert.equal(
      await queue.deliver(idempotencyKey, { send: async () => assert.fail('early retry') }),
      'SKIPPED',
    );
    await db.notificationOutbox.update({ where, data: { availableAt: new Date(0) } });
    // Simulate a failed TCP connection in a child without stopping PostgreSQL.
    const server = createServer((socket) => socket.destroy());
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const addr = server.address();
      assert.ok(addr && typeof addr === 'object');
      const url = new URL(process.env.TEST_DATABASE_URL!);
      url.port = String(addr.port);
      assert.deepEqual(await run('offline', idempotencyKey, url.href), ['offline']);
    } finally {
      server.close();
    }
    assert.equal((await db.notificationOutbox.findUniqueOrThrow({ where })).attemptCount, 1);
    const poison = eventType + '.' + randomUUID();
    await db.notificationOutbox.create({
      data: {
        idempotencyKey: poison,
        eventType,
        aggregateId: randomUUID(),
        aggregateType: 'test',
        payload: { noticeId: 'invalid' },
        attemptCount: 4,
      },
    });
    const [one, two, bad] = await Promise.all([
      run('recover'),
      run('recover'),
      run('poison', poison),
    ]);
    assert.deepEqual(bad, ['FAILED']);
    assert.deepEqual([...one, ...two].sort(), [idempotencyKey, 'PROCESSED', 'SKIPPED'].sort());
    const failed = await db.notificationOutbox.findUniqueOrThrow({
      where: { idempotencyKey: poison },
    });
    assert.equal(failed.attemptCount, 5);
    assert.equal(failed.status, 'FAILED');
    assert.equal(
      await queue.deliver(poison, { send: async () => assert.fail('poison retried') }),
      'SKIPPED',
    );
    assert.equal((await db.notificationOutbox.findUniqueOrThrow({ where })).attemptCount, 2);
    assert.equal(
      await queue.deliver(idempotencyKey, { send: async () => assert.fail('duplicate') }),
      'SKIPPED',
    );
  },
);
