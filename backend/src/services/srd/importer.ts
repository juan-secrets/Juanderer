// Imports the SRD into PostgreSQL.
// Replayable: every run replaces all SRD entries and adds a row to srd.imports.
// The tables must exist: `npm run setup` and `npm run srd:import` run the migrations first.
// Works offline: the source files are downloaded once (see data.ts), then read from the cache.
import type pg from 'pg';
import { srdSchemas, type SrdCategoryName, type SrdEntry } from 'juanderer-shared';
import { categories } from './categories';
import { ensureSourceData, manifest, readDataFile } from './data';
import { scope } from './scope';
import { clearEntries, insertEntries, recordImport, SRD_SCHEMA } from './store';

export { readDataFile };

export interface ParsedCategory {
  name: string;
  entries: SrdEntry[];
  // Source entries by index, to store next to each parsed entry
  raw: Map<string, unknown>;
  // Source entries left out because they are outside the scope
  skipped: number;
}

// Throws when an entry does not match its schema in juanderer-shared, the shape the API
// promises to the frontend; the brackets list the fields at fault
export function checkEntries(category: SrdCategoryName, entries: SrdEntry[]): void {
  for (const entry of entries) {
    const result = srdSchemas[category].safeParse(entry);
    if (!result.success) {
      const fields = result.error.issues.map((i) => i.path.join('.') || i.message).join(', ');
      throw new Error(`${category}: "${entry.index}" does not match its shared schema (${fields})`);
    }
  }
}

// Reads and parses every category; throws on the first bad file or entry
export function parseAll(): ParsedCategory[] {
  return categories.map((category) => {
    const raw = readDataFile(category.file) as { index: string }[];
    const extra = category.extraFile ? readDataFile(category.extraFile) : undefined;
    const entries = category.parse(raw, extra, scope);
    checkEntries(category.name, entries);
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
  schema = SRD_SCHEMA,
): Promise<{ version: string; counts: Record<string, number>; skipped: Record<string, number> }> {
  await ensureSourceData(log);

  // Parse everything before touching the database, so a bad file changes nothing
  const parsed = parseAll();
  const counts = Object.fromEntries(parsed.map((c) => [c.name, c.entries.length]));
  const skipped = Object.fromEntries(
    parsed.filter((c) => c.skipped > 0).map((c) => [c.name, c.skipped]),
  );

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const importId = await recordImport(client, manifest, counts, scope, schema);
    await clearEntries(client, schema);
    for (const category of parsed) {
      const raw = category.entries.map((e) => category.raw.get(e.index));
      await insertEntries(client, importId, category.name, category.entries, raw, schema);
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
