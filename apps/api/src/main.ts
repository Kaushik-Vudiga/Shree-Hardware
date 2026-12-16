import { bootstrap } from './app.js';
const app = await bootstrap();
await app.listen(4000, '127.0.0.1');
