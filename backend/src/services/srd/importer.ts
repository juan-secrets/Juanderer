// Imports the SRD data files (services/srd/data) into PostgreSQL.
// Replayable: every run replaces the SRD tables' content and adds a row to srd_imports.
// Works offline: the data files are committed, the external source is never called.
import fs from 'node:fs';
import path from 'node:path';
import type pg from 'pg';
import { parseBackgrounds } from './backgrounds';
import { ensureSchema, recordImport, saveBackgrounds, type ImportRecord } from './store';

const dataDir = path.join(import.meta.dirname, 'data');

function readJson(file: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));
}

export async function importSrd(
  db: pg.Pool,
): Promise<{ version: string; counts: Record<string, number> }> {
  const manifest = readJson('manifest.json') as ImportRecord;

  // Parse everything before touching the database, so a bad file changes nothing
  const rawBackgrounds = readJson('backgrounds.json') as unknown[];
  const backgrounds = parseBackgrounds(rawBackgrounds);
  const counts = { backgrounds: backgrounds.length };

  await ensureSchema(db);
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const importId = await recordImport(client, manifest, counts);
    await saveBackgrounds(client, importId, backgrounds, rawBackgrounds);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return { version: manifest.srdVersion, counts };
}
