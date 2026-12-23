import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { D, unitPrice, amount } from '../src/modules/pricing.js';
import { taxLines } from '../src/modules/tax.js';
import { verify } from '../src/modules/payments.js';
import { validQuantity } from '../src/modules/catalogue.js';
test('half-open wholesale bands, per-line rounding and base precision', () => {
  const unit = {
    id: 'test',
    code: 'PCS',
    step: '1',
    minimum: '1',
    factor: '1',
    available: true,
    price: '395',
    tiers: [
      { minimum: '50', maximum: '100', price: '390' },
      { minimum: '100', maximum: null, price: '382' },
    ],
  };
  for (const [q, expected] of [
    [49, '19355.00'],
    [50, '19500.00'],
    [51, '19890.00'],
    [100, '38200.00'],
  ] as const)
    assert.equal(amount(new D(q).times(unitPrice(unit, new D(q))!)), expected);
  assert(!validQuantity(new D(1), { ...unit, factor: '0.5' }, 0, 0));
  assert.equal(amount(new D('1.005')), '1.01');
  assert.throws(() => taxLines('12', null));
});
test('callback digest binds the server order ID and raw webhook bytes', () => {
  const key = randomBytes(32).toString('hex');
  const raw = 'order_fixture|pay_fixture';
  const digest = createHmac('sha256', key).update(raw).digest('hex');
  verify(key, raw, digest);
  assert.throws(() => verify(key, 'other|pay_fixture', digest));
  assert.throws(() => verify(key, Buffer.from(raw + ' '), digest));
  assert.throws(() => verify(key, raw, ''));
});
