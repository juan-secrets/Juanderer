import fs from 'node:fs';

// Loads backend/.env if it exists: only needed to use another database than the default one
if (fs.existsSync('.env')) process.loadEnvFile('.env');

// Each service listens on its own port; the gateway forwards /api/<name>/* to it
export const services = {
  example: { port: 3001 },
  srd: { port: 3002 },
};

export const gatewayPort = 3000;

// Local development database, created by `npm run setup`. Not a secret: it only exists on
// each developer's machine. Production sets DATABASE_URL instead.
export const defaultDatabase = { user: 'juanderer', password: 'juanderer', database: 'juanderer' };

export const databaseUrl =
  process.env.DATABASE_URL ??
  `postgres://${defaultDatabase.user}:${defaultDatabase.password}@localhost:5432/${defaultDatabase.database}`;
