import type { INestApplication } from '@nestjs/common';
import { Payments } from './modules/payments.js';
import { Quotes } from './modules/quotes.js';
export function scheduleExpiry(app: INestApplication) {
  for (const service of [app.get(Payments), app.get(Quotes)]) {
    let busy = false;
    setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        await service.sweep();
      } catch {
        console.error(service.constructor.name + ' expiry sweep failed');
      } finally {
        busy = false;
      }
    }, 30000).unref();
  }
}
