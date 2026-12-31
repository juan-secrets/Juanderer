// Production entry point: the gateway and every service in one Node process, to fit the
// 512 MB of the free server. They still talk over HTTP, exactly as in development, so a
// service can move to its own process later without code changes.
// Development keeps one process per service: `npm run dev`.
import {
  databaseUrl,
  gatewayPort,
  internalToken,
  jwtSecret,
  secureCookies,
  serviceTargets,
  services,
  trustProxy,
} from './config';
import { createGateway } from './gateway/app';
import { createCampaignAccess } from './lib/campaign-access';
import { createPool } from './lib/db';
import { createUserDirectory } from './lib/users';
import { createApp as createAuthApp } from './services/auth/app';
import { createApp as createCampaignsApp } from './services/campaigns/app';
import { createApp as createDiceApp } from './services/dice/app';
import { createApp as createMapsApp } from './services/maps/app';
import { createApp as createSrdApp } from './services/srd/app';
import { createApp as createTableApp } from './services/table/app';

const pool = createPool(databaseUrl);

// Services only listen on the loopback interface: from outside, the gateway is the only door
const apps = {
  auth: createAuthApp({ pool, jwtSecret, internalToken, secureCookies }),
  srd: createSrdApp({ pool, internalToken }),
  maps: createMapsApp({
    pool,
    internalToken,
    campaigns: createCampaignAccess(serviceTargets.campaigns, internalToken),
  }),
  table: createTableApp({ pool, internalToken }),
  campaigns: createCampaignsApp({
    pool,
    internalToken,
    users: createUserDirectory(serviceTargets.auth, internalToken),
  }),
  dice: createDiceApp({
    pool,
    internalToken,
    campaigns: createCampaignAccess(serviceTargets.campaigns, internalToken),
  }),
} satisfies Record<keyof typeof services, unknown>;

for (const [name, app] of Object.entries(apps)) {
  app.listen(services[name as keyof typeof services].port, '127.0.0.1');
}

createGateway({ targets: serviceTargets, jwtSecret, internalToken, trustProxy }).listen(
  gatewayPort,
  () => {
    console.log(
      `juanderer listening on port ${gatewayPort} (services: ${Object.keys(apps).join(', ')})`,
    );
  },
);
