import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';

// Services that store data, in the order their migrations run. Each one owns a PostgreSQL
// schema of the same name, and its migrations live in services/<name>/db/migrations/.
export const servicesWithMigrations = ['auth', 'srd', 'campaigns', 'maps', 'table'] as const;

// Applies the pending migrations of one service. Its migrations table lives in its own
// schema, so each owner can add migrations without touching the others'. `schema` is the
// service's name, except in tests that build its tables in a throwaway schema.
export async function migrate(
  service: (typeof servicesWithMigrations)[number],
  databaseUrl: string,
  log: (message: string) => void = console.log,
  schema: string = service,
): Promise<void> {
  await runner({
    databaseUrl,
    dir: fileURLToPath(new URL(`../services/${service}/db/migrations`, import.meta.url)),
    schema,
    createSchema: true,
    migrationsSchema: schema,
    createMigrationsSchema: true,
    migrationsTable: 'migrations',
    direction: 'up',
    checkOrder: true,
    // Test files migrate in parallel: the second one waits for the first instead of failing
    advisoryLockMode: 'wait',
    log,
  });
}

// Applies the pending migrations of every service: `npm run db:migrate` and `npm run setup`
export async function migrateAll(
  databaseUrl: string,
  log: (message: string) => void = console.log,
): Promise<void> {
  for (const service of servicesWithMigrations) {
    log(`migrating ${service}...`);
    await migrate(service, databaseUrl, () => {});
  }
}
