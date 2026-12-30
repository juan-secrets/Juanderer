import { internalToken, serviceTargets, services } from '../../config';
import { createUserDirectory } from '../../lib/users';
import { createApp } from './app';
import { pool } from './db';

const users = createUserDirectory(serviceTargets.auth, internalToken);

// Loopback only, as in main.ts: from outside, the gateway is the only door
createApp({ pool, internalToken, users }).listen(services.campaigns.port, '127.0.0.1', () => {
  console.log(`campaigns service listening on http://127.0.0.1:${services.campaigns.port}`);
});
