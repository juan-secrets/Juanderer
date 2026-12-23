import { internalToken, serviceTargets, services } from '../../config';
import { createCampaignAccess } from '../../lib/campaign-access';
import { createApp } from './app';
import { pool } from './db';

const campaigns = createCampaignAccess(serviceTargets.campaigns, internalToken);

// Loopback only, as in main.ts: from outside, the gateway is the only door
createApp({ pool, internalToken, campaigns }).listen(services.dice.port, '127.0.0.1', () => {
  console.log(`dice service listening on http://127.0.0.1:${services.dice.port}`);
});
