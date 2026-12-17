// One-command setup for a new contributor: `npm run setup` (after `npm install`).
// 1. creates the local database on the first run (asks the `postgres` password once)
// 2. creates or updates the tables of every service (the migrations)
// 3. imports the SRD
// Safe to re-run at any time.
import { databaseUrl, isProduction } from './config';
import { ensureDatabase } from './db/ensure-database';
import { migrateAll } from './db/migrations';
import { pool } from './services/srd/db';
import { importSrd } from './services/srd/importer';

try {
  await ensureDatabase();
  await migrateAll(databaseUrl);
  const { version, counts, skipped } = await importSrd(pool, console.log);
  console.log(`imported SRD ${version}:`, counts);
  if (Object.keys(skipped).length > 0)
    console.log('left out (outside the scope, or imported in a later step):', skipped);
  // In production (the docker compose setup container), the server starts next on its own
  console.log(isProduction ? 'setup done' : 'setup done: run `npm run dev`');
} catch (err) {
  console.error('setup failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
