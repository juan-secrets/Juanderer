// `npm run db:migrate`: applies the pending migrations of every service. Safe to re-run.
// `npm run setup` runs it too. To add a migration, create the next numbered .sql file in
// services/<name>/db/migrations/.
import { databaseUrl } from '../config';
import { migrateAll } from './migrations';

try {
  await migrateAll(databaseUrl);
  console.log('database up to date');
} catch (err) {
  console.error('migration failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
