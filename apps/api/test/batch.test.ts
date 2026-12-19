import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExpiryLoop, PartialSweep, runBatch } from '../src/batch.js';

test('expiry isolates failed records and drains one execution before stopping', async (t) => {
  const seen: number[] = [];
  await assert.rejects(
    runBatch([1, 2, 3], async (x) => {
      seen.push(x);
      if (x === 2) throw Error('private');
      return true;
    }),
    (e) =>
      e instanceof PartialSweep &&
      e.completed === 2 &&
      e.failed === 1 &&
      !e.message.includes('private'),
  );
  assert.deepEqual(seen, [1, 2, 3]);
  const log = t.mock.method(console, 'error', () => {});
  let calls = 0;
  let release!: () => void;
  const loop = new ExpiryLoop('reservations', async () => {
    if (++calls === 1) throw Error('private');
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    return 2;
  });
  loop.start();
  loop.start();
  await loop.tick();
  assert.ok(loop.snapshot().lastFailure);
  assert.doesNotMatch(JSON.stringify(log.mock.calls[0].arguments), /private/);
  const running = loop.tick();
  assert.equal(loop.tick(), running);
  const draining = loop.stop();
  assert.equal(loop.snapshot().busy, true);
  release();
  await draining;
  assert.ok(loop.snapshot().lastSuccess);
  assert.equal(loop.snapshot().completed, 2);
  assert.equal(loop.snapshot().busy, false);
  await loop.tick();
  assert.equal(calls, 2);
});
