import assert from 'node:assert/strict';
import { bootstrap } from '../src/app.js';

assert.equal(process.env.NODE_ENV, 'test');
assert.ok(process.send);

const app = await bootstrap();
await app.listen(0, '127.0.0.1');
const url = await app.getUrl();

process.on('message', async (msg) => {
  if (msg === 'stop') {
    await app.close();
    process.exit(0);
  }
});

process.send({ ready: url });
