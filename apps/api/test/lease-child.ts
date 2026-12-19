import { Database } from '../src/database.js';
import { Dispatch } from '../src/modules/notifications.js';
import assert from 'node:assert/strict';
const [mode, key] = process.argv.slice(2);
assert.equal(process.env.NODE_ENV, 'test');
assert.match(key, /^test\.interruption\.[\da-f-]+$/);
assert.ok(process.send);
const db = new Database();
const outcome = await new Dispatch(db).deliver(key, {
  async send(input) {
    assert.equal(input.key, key);
    if (mode === 'interrupt') {
      // Simulate abrupt process loss after a committed claim and before any delivery.
      await new Promise<never>(() => process.send!('claimed', () => process.exit(71)));
    }
    process.send!(input.key);
  },
});
await db.$disconnect();
process.send(outcome);
