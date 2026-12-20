import { Database } from '../src/database.js';
import { Dispatch } from '../src/modules/notifications.js';
import assert from 'node:assert/strict';
const [mode, key] = process.argv.slice(2);
assert.equal(process.env.NODE_ENV, 'test');
assert.match(key, /^test\.interruption\.[\da-f-]+$/);
assert.ok(process.send);
const db = new Database();
if (mode === 'offline') {
  let calls = 0;
  await assert.rejects(
    new Dispatch(db).deliver(key, {
      send: async () => {
        calls++;
        throw Error('unexpected');
      },
    }),
  );
  assert.equal(calls, 0);
  await db.$disconnect();
  process.send('offline');
} else {
  const outcome = await new Dispatch(db).deliver(key, {
    async send(input) {
      assert.equal(input.key, key);
      if (mode === 'interrupt') {
        // Simulate abrupt process loss after a committed claim and before any delivery.
        await new Promise<never>(() => process.send!('claimed', () => process.exit(71)));
      }
      process.send!(input.key);
      return { key: input.key, status: 'ACCEPTED' };
    },
  });
  await db.$disconnect();
  process.send(outcome);
}
