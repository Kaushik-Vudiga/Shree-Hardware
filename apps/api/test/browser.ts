// Browser suite only. No merchant configuration or payment calls.
import { randomBytes } from 'node:crypto';
import { bootstrap } from '../src/app.js';
import { Policies } from '../src/policies.js';
if (process.env.NODE_ENV !== 'test') throw Error('Test server only');
if (process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL || process.env.DEMO_URL)
  throw Error('Test runtime credentials only');
const app = await bootstrap();
app.get(Policies).proofMaxBytes = 65536;
app.get(Policies).proofKeys = {
  active: 'temporary',
  keys: new Map([['temporary', randomBytes(32)]]),
};
app.get(Policies).settlement = {
  holdMinutes: 10,
  deliveryFee: (_, zone) => zone.fee,
  rates: () => [{ componentType: 'CESS', rate: '1.00' }],
};
app.get(Policies).refundLookup = {
  lookup: async (input) => ({ ...input, reference: input.key, status: 'SUCCEEDED' }),
};
app.get(Policies).returns = {
  eligible: () => true,
  refundable: (line) => (line.orderedBase === line.returnedBase ? line.lineTotal : '0.00'),
};
await app.listen(4000, '127.0.0.1');
