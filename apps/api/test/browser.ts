// Browser suite only. No merchant configuration or payment calls.
import { bootstrap } from '../src/app.js';
import { Policies } from '../src/policies.js';
if (process.env.NODE_ENV !== 'test') throw Error('Test server only');
const app = await bootstrap();
app.get(Policies).settlement = {
  holdMinutes: 10,
  deliveryFee: (_, zone) => zone.fee,
  rates: () => [{ componentType: 'CESS', rate: '1.00' }],
};
await app.listen(4000, '127.0.0.1');
