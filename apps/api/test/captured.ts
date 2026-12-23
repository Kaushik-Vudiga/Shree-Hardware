// Playwright fixture for the synthetic order just created by the browser.
// This is a test process, never an HTTP endpoint.
import { randomUUID, randomBytes, createHmac } from 'node:crypto';
import { id } from '@shree/contracts';
import { Database } from '../src/database.js';
import { Payments } from '../src/modules/payments.js';
if (process.env.NODE_ENV !== 'test') throw Error('Test DB only');
const db = new Database();
try {
  const orderId = id.parse(process.argv[2]);
  const email = process.argv[3];
  if (!email?.endsWith('@example.invalid')) throw Error('Synthetic accounts only');
  const providerOrderId = randomUUID();
  const attempt = await db.paymentAttempt.update({
    where: {
      idempotencyKey: orderId,
      orderId,
      status: 'CREATED',
      order: { customer: { email }, status: 'PENDING_PAYMENT' },
    },
    data: { providerOrderId, status: 'PENDING' },
  });
  const event = Buffer.from(
    JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: randomUUID(),
            order_id: providerOrderId,
            currency: 'INR',
            amount: attempt.amount.mul(100).toNumber(),
            status: 'captured',
            captured: true,
          },
        },
      },
    }),
  );
  const secret = randomBytes(32).toString('hex');
  const result = await new Payments(db).receive(
    event,
    createHmac('sha256', secret).update(event).digest('hex'),
    randomUUID(),
    secret,
  );
  if (result.status !== 'PROCESSED') throw Error('Fixture capture failed');
} finally {
  await db.$disconnect();
}
