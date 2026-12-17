import { internalToken, services } from '../../config';
import { createApp } from './app';
import { pool } from './db';

// Loopback only, as in main.ts: from outside, the gateway is the only door
createApp({ pool, internalToken }).listen(services.srd.port, '127.0.0.1', () => {
  console.log(`srd service listening on http://127.0.0.1:${services.srd.port}`);
});
