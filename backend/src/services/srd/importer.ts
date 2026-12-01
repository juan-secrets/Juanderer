// Imports the SRD data files (services/srd/data) into PostgreSQL.
// Replayable: every run replaces all SRD entries and adds a row to srd_imports.
// Works offline: the data files are committed, the external source is never called.
import fs from 'node:fs';
import path from 'node:path';
import type pg from 'pg';
import { categories, type SrdEntry } from './categories';
import { scope } from './scope';
import {
  clearEntries,
  ensureSchema,
  insertEntries,
  recordImport,
  type ImportRecord,
} from './store';

const dataDir = path.join(import.meta.dirname, 'data');

export function readDataFile(file: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));
}

export interface ParsedCategory {
  name: string;
  entries: SrdEntry[];
  // Source entries by index, to store next to each parsed entry
  raw: Map<string, unknown>;
  // Source entries left out because they are outside the scope
  skipped: number;
}

// Reads and parses every category; throws on the first bad file
export function parseAll(): ParsedCategory[] {
  return categories.map((category) => {
    const raw = readDataFile(category.file) as { index: string }[];
    const extra = category.extraFile ? readDataFile(category.extraFile) : undefined;
    const entries = category.parse(raw, extra, scope);
    const duplicate = entries.find((e, i) => entries.findIndex((o) => o.index === e.index) !== i);
    if (duplicate) throw new Error(`${category.name}: "${duplicate.index}" appears twice`);
    return {
      name: category.name,
      entries,
      raw: new Map(raw.map((r) => [r.index, r])),
      skipped: raw.length - entries.length,
    };
  });
}

export async function importSrd(
  db: pg.Pool,
): Promise<{ version: string; counts: Record<string, number>; skipped: Record<string, number> }> {
  const manifest = readDataFile('manifest.json') as ImportRecord;

  // Parse everything before touching the database, so a bad file changes nothing
  const parsed = parseAll();
  const counts = Object.fromEntries(parsed.map((c) => [c.name, c.entries.length]));
  const skipped = Object.fromEntries(
    parsed.filter((c) => c.skipped > 0).map((c) => [c.name, c.skipped]),
  );

  await ensureSchema(db);
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const importId = await recordImport(client, manifest, counts, scope);
    await clearEntries(client);
    for (const category of parsed) {
      const raw = category.entries.map((e) => category.raw.get(e.index));
      await insertEntries(client, importId, category.name, category.entries, raw);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return { version: manifest.srdVersion, counts, skipped };
}
