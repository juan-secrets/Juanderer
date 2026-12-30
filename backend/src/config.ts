import fs from 'node:fs';

// Loads backend/.env if it exists, wherever the command runs from (tests run from the root)
const envFile = new URL('../.env', import.meta.url);
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

// Each service listens on its own port; the gateway forwards /api/<name>/* to it
export const services = {
  auth: { port: 3001 },
  srd: { port: 3002 },
  maps: { port: 3003 },
  table: { port: 3004 },
  campaigns: { port: 3005 },
  dice: { port: 3006 },
};

// Where the gateway forwards each service's requests: the services run on the same machine
export const serviceTargets: Record<string, string> = Object.fromEntries(
  Object.entries(services).map(([name, { port }]) => [name, `http://127.0.0.1:${port}`]),
);

// Hosts like Render choose the public port through PORT
export const gatewayPort = Number(process.env.PORT ?? 3000);

// Proxies in front of the gateway that add X-Forwarded-For: 1 behind nginx (docker compose) or
// Render, 2 if a web host rewrite comes before Render. The gateway takes the caller's IP from
// that header only this many hops deep; 0 ignores it (development, where Vite does not set it).
export const trustProxy = Number(process.env.TRUST_PROXY ?? 0);
if (!Number.isInteger(trustProxy) || trustProxy < 0) {
  throw new Error('TRUST_PROXY must be a number of proxies (0, 1, 2...)');
}

export const isProduction = process.env.NODE_ENV === 'production';

// Local development database, created by `npm run setup`. Not a secret: it only exists on
// each developer's machine. Production sets DATABASE_URL instead.
export const defaultDatabase = { user: 'juanderer', password: 'juanderer', database: 'juanderer' };

if (isProduction && !process.env.DATABASE_URL)
  throw new Error('DATABASE_URL must be set in production');

export const databaseUrl: string =
  process.env.DATABASE_URL ??
  `postgres://${defaultDatabase.user}:${defaultDatabase.password}@localhost:5432/${defaultDatabase.database}`;

// Cookies only sent over HTTPS. On by default in production; COOKIE_SECURE=false turns it off
// for a production build served over plain HTTP on a local machine (docker compose)
export const secureCookies = (process.env.COOKIE_SECURE ?? String(isProduction)) === 'true';

// Secrets: required in production, a fixed value is enough on a developer's machine
function secret(name: string, developmentValue: string): string {
  const value = process.env[name];
  if (value) {
    if (isProduction && value.length < 32) throw new Error(`${name} needs at least 32 characters`);
    return value;
  }
  if (isProduction) throw new Error(`${name} must be set in production`);
  return developmentValue;
}

// Signs the access tokens (auth service) and checks them (gateway)
export const jwtSecret = secret('JWT_SECRET', 'development-only-jwt-secret-not-for-production');

// Proves to a service that a request comes from the gateway or from another service
export const internalToken = secret('INTERNAL_TOKEN', 'development-only-internal-token');
