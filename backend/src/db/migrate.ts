// `npm run db:migrate`: applies the pending migrations of every service. Safe to re-run.
// To add a migration, create the next numbered .sql file in services/<name>/db/migrations/.
import { databaseUrl } from '../config';
import { migrate, servicesWithMigrations } from './migrations';

if (!databaseUrl) {
  console.error('DATABASE_URL is not set: copy backend/.env.example to backend/.env and fill it');
  process.exit(1);
}

try {
  for (const service of servicesWithMigrations) {
    console.log(`migrating ${service}...`);
    await migrate(service, databaseUrl, () => {});
  }
  console.log('database up to date');
} catch (err) {
  console.error('migration failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
