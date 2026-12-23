import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleAllocation } from '../src/demo-allocation.js';
import { paymentLabel } from '@shree/contracts';
test('synthetic cumulative allocation reconciles thirds to the purchased line', () => {
  const line = { lineTotal: '10.00', orderedBase: '3', returnedBase: '1', condition: 'DEFECTIVE' };
  assert.equal(sampleAllocation({ ...line, priorBase: '0', priorAmount: '0.00' }), '3.33');
  assert.equal(sampleAllocation({ ...line, priorBase: '1', priorAmount: '3.33' }), '3.33');
  assert.equal(sampleAllocation({ ...line, priorBase: '2', priorAmount: '6.66' }), '3.34');
  assert.equal(
    paymentLabel({ status: 'CANCELLED', paymentStatus: 'FAILED', paymentAttempts: [] }),
    'Failed',
  );
  assert.equal(
    paymentLabel({ status: 'CANCELLED', paymentStatus: 'REFUNDED', paymentAttempts: [] }),
    'REFUNDED',
  );
});
