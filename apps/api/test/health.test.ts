import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootstrap } from '../src/app.js';
test('Nest serves liveness', async (t) => {
  const app = await bootstrap();
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const response = await fetch((await app.getUrl()) + '/api/v1/health');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await response.json()).data.status, 'ok');
});
