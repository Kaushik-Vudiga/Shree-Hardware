import assert from 'node:assert/strict';
import { Database } from '../src/database.js';
import { Dispatch } from '../src/modules/notifications.js';

const [mode, key] = process.argv.slice(2);
assert.equal(process.env.NODE_ENV, 'test');
assert.match(key, /^test\.slice3\.[\da-f-]+$/);
assert.ok(process.send);

const db = new Database();
let calls = 0;

if (mode === 'hold') {
  const gate = new Promise<'finish' | 'fail'>((resolve) => {
    process.once('message', (msg) => {
      resolve(msg === 'fail' ? 'fail' : 'finish');
    });
  });
  const outcome = await new Dispatch(db).deliver(key, {
    async send(input) {
      calls++;
      assert.equal(input.key, key);
      process.send!({ state: 'claimed', key, calls });
      const action = await gate;
      if (action === 'fail') return { key: input.key, status: 'TEMPORARY' };
      return { key: input.key, status: 'ACCEPTED' };
    },
  });
  await db.$disconnect();
  process.send({ state: 'done', calls, outcome });
} else {
  const reply = mode === 'permanent' ? 'PERMANENT' : mode === 'temporary' ? 'TEMPORARY' : 'ACCEPTED';
  const outcome = await new Dispatch(db).deliver(key, {
    async send(input) {
      calls++;
      assert.equal(input.key, key);
      return { key: input.key, status: reply };
    },
  });
  await db.$disconnect();
  process.send({ state: 'done', calls, outcome });
}
