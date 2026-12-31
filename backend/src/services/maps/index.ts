import { databaseUrl, internalToken, serviceTargets, services } from '../../config';
import { createCampaignAccess } from '../../lib/campaign-access';
import { createPool } from '../../lib/db';
import { createApp } from './app';

const app = createApp({
  pool: createPool(databaseUrl),
  internalToken,
  campaigns: createCampaignAccess(serviceTargets.campaigns, internalToken),
});

// Loopback only, as in main.ts: from outside, the gateway is the only door
app.listen(services.maps.port, '127.0.0.1', () => {
  console.log(`maps service listening on http://127.0.0.1:${services.maps.port}`);
});
