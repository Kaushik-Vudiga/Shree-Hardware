import { test } from 'node:test';
import assert from 'node:assert/strict';
import { providerCall } from '../src/modules/provider-call.js';

test('transport deadline aborts a stalled refund without retry or accepting a late reply', async () => {
  let calls = 0;
  let signal: AbortSignal | undefined;
  let release!: () => void;
  const task = providerCall((s) => {
    calls++;
    signal = s;
    return new Promise<void>((resolve) => {
      release = resolve;
    });
  }, 10);
  await assert.rejects(task, /deadline/);
  assert.equal(signal?.aborted, true);
  release();
  await assert.rejects(task, /deadline/);
  assert.equal(calls, 1);
});
