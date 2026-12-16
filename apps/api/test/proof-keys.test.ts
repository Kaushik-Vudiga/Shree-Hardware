import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { open, seal, rewrap, retentionAction } from '../src/modules/proof-keys.js';
test('synthetic proof rotation, binding, retired keys and explicit retention controls', () => {
  const doc = {
    id: randomUUID(),
    userId: randomUUID(),
    applicationId: randomUUID(),
    documentType: 'BUSINESS_REGISTRATION',
  };
  const keys = new Map([
    ['previous', randomBytes(32)],
    ['current', randomBytes(32)],
  ]);
  const png = randomBytes(40);
  const old = seal({ active: 'previous', keys }, doc, png);
  const ring = { active: 'current', keys };
  assert.deepEqual(open(ring, doc, old), png);
  const rotated = rewrap(ring, doc, old);
  assert.notEqual(rotated.storageKey, old.storageKey);
  assert.throws(() => open(ring, { ...doc, userId: randomUUID() }, rotated));
  assert.throws(() => open(ring, doc, { ...rotated, storageKey: rotated.storageKey + 'x' }));
  keys.delete('previous');
  assert.throws(() => open(ring, doc, old));
  assert.deepEqual(open(ring, doc, rotated), png);
  const policy = {
    closed: true,
    reviewedAt: new Date(0),
    hold: false,
    retainDays: 2,
    approvedForErasure: true,
  };
  const due = new Date(172800000);
  assert.equal(retentionAction(policy, due), 'ELIGIBLE');
  assert.equal(retentionAction({ ...policy, approvedForErasure: false }, due), 'REVIEW');
  for (const patch of [
    { closed: false },
    { reviewedAt: null },
    { hold: true },
    { retainDays: undefined },
    { retainDays: -1 },
  ]) {
    assert.equal(retentionAction({ ...policy, ...patch }, due), 'KEEP');
  }
  assert.equal(retentionAction(policy, new Date(+due - 1)), 'KEEP');
});
