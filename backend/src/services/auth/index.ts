import { databaseUrl, internalToken, jwtSecret, secureCookies, services } from '../../config';
import { createPool } from '../../lib/db';
import { createApp } from './app';

const app = createApp({ pool: createPool(databaseUrl), jwtSecret, internalToken, secureCookies });

app.listen(services.auth.port, () => {
  console.log(`auth service listening on http://localhost:${services.auth.port}`);
});
