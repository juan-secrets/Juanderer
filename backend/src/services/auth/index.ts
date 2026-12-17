import { databaseUrl, internalToken, jwtSecret, secureCookies, services } from '../../config';
import { createPool } from '../../lib/db';
import { createApp } from './app';

const app = createApp({ pool: createPool(databaseUrl), jwtSecret, internalToken, secureCookies });

// Loopback only, as in main.ts: on a shared network, nobody else can reach the service and
// pass the fixed development internal token
app.listen(services.auth.port, '127.0.0.1', () => {
  console.log(`auth service listening on http://127.0.0.1:${services.auth.port}`);
});
