import { Payments } from './modules/payments.js';
import { bootstrap } from './app.js';
const app = await bootstrap();
await app.listen(4000, '127.0.0.1');
const payments = app.get(Payments);
let busy = false;
setInterval(async () => {
  if (busy) return;
  busy = true;
  try {
    await payments.sweep();
  } catch {
    console.error('Reservation expiry sweep failed');
  } finally {
    busy = false;
  }
}, 30000).unref();
