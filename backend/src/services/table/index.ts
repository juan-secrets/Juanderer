import { databaseUrl, internalToken, services } from '../../config';
import { createPool } from '../../lib/db';
import { createApp } from './app';

const app = createApp({ pool: createPool(databaseUrl), internalToken });

// Loopback only, as in main.ts: from outside, the gateway is the only door
app.listen(services.table.port, '127.0.0.1', () => {
  console.log(`table service listening on http://127.0.0.1:${services.table.port}`);
});
