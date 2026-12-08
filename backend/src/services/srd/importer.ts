// Imports the SRD into PostgreSQL.
// Replayable: every run replaces all SRD entries and adds a row to srd_imports.
// Works offline: the source files are downloaded once (see data.ts), then read from the cache.
import type pg from 'pg';
import { categories, type SrdEntry } from './categories';
import { ensureSourceData, manifest, readDataFile } from './data';
import { scope } from './scope';
import { clearEntries, ensureSchema, insertEntries, recordImport } from './store';

export { readDataFile };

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
  log?: (message: string) => void,
): Promise<{ version: string; counts: Record<string, number>; skipped: Record<string, number> }> {
  await ensureSourceData(log);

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
