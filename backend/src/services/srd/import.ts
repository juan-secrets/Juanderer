// Re-imports the SRD only: `npm run srd:import`. For a first install use `npm run setup`.
import { databaseUrl } from '../../config';
import { migrate } from '../../db/migrations';
import { pool } from './db';
import { importSrd } from './importer';

try {
  // The tables may be missing or behind: a new migration came with a git pull
  await migrate('srd', databaseUrl, () => {});
  const { version, counts, skipped } = await importSrd(pool, console.log);
  console.log(`imported SRD ${version}:`, counts);
  if (Object.keys(skipped).length > 0)
    console.log('left out (outside the scope, or imported in a later step):', skipped);
} catch (err) {
  console.error('SRD import failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
