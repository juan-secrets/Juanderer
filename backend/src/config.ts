import fs from 'node:fs';

// Loads backend/.env if it exists, wherever the command runs from (tests run from the root)
const envFile = new URL('../.env', import.meta.url);
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

// Each service listens on its own port; the gateway forwards /api/<name>/* to it
export const services = {
  example: { port: 3001 },
};

export const gatewayPort = 3000;

export const isProduction = process.env.NODE_ENV === 'production';

export const databaseUrl = process.env.DATABASE_URL;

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
