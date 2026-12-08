// One-command setup for a new contributor: `npm run setup` (after `npm install`).
// 1. creates the local database on the first run (asks the `postgres` password once)
// 2. imports the SRD
// Safe to re-run at any time.
import { ensureDatabase } from './db/ensure-database';
import { pool } from './services/srd/db';
import { importSrd } from './services/srd/importer';

try {
  await ensureDatabase();
  const { version, counts, skipped } = await importSrd(pool, console.log);
  console.log(`imported SRD ${version}:`, counts);
  if (Object.keys(skipped).length > 0)
    console.log('left out (outside the scope, or imported in a later step):', skipped);
  console.log('setup done: run `npm run dev`');
} catch (err) {
  console.error('setup failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
