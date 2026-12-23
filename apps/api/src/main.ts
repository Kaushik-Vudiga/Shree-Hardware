import { bootstrap } from './app.js';
import { scheduleExpiry } from './expiry.js';
const app = await bootstrap();
await app.listen(4000, '127.0.0.1');
scheduleExpiry(app);
