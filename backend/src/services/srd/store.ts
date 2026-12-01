import fs from 'node:fs';
import path from 'node:path';
import type pg from 'pg';
import type { Background } from './backgrounds';

const schemaFile = path.join(import.meta.dirname, 'schema.sql');

export interface ImportRecord {
  srdVersion: string;
  source: string;
  sourceCommit: string;
}

export async function ensureSchema(db: pg.Pool): Promise<void> {
  await db.query(fs.readFileSync(schemaFile, 'utf8'));
}

// Adds a row to srd_imports and returns its id
export async function recordImport(
  client: pg.PoolClient,
  record: ImportRecord,
  counts: Record<string, number>,
): Promise<number> {
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO srd_imports (srd_version, source, source_commit, counts)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [record.srdVersion, record.source, record.sourceCommit, counts],
  );
  return rows[0].id;
}

// Replaces every stored background with `entries`. Call inside a transaction.
// `raw` holds the source entries, in the same order as `entries`.
export async function saveBackgrounds(
  client: pg.PoolClient,
  importId: number,
  entries: Background[],
  raw: unknown[],
): Promise<void> {
  for (const [i, background] of entries.entries()) {
    await client.query(
      `INSERT INTO srd_backgrounds (slug, name, data, raw, import_id)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (slug) DO UPDATE
         SET name = EXCLUDED.name, data = EXCLUDED.data, raw = EXCLUDED.raw,
             import_id = EXCLUDED.import_id`,
      [background.index, background.name, background, JSON.stringify(raw[i]), importId],
    );
  }
  // Drop backgrounds that are no longer in the source files
  await client.query('DELETE FROM srd_backgrounds WHERE NOT (slug = ANY($1))', [
    entries.map((b) => b.index),
  ]);
}

export async function latestImport(
  db: pg.Pool,
): Promise<(ImportRecord & { counts: Record<string, number>; importedAt: Date }) | undefined> {
  const { rows } = await db.query(
    `SELECT srd_version AS "srdVersion", source, source_commit AS "sourceCommit", counts,
            imported_at AS "importedAt"
     FROM srd_imports ORDER BY id DESC LIMIT 1`,
  );
  return rows[0];
}

export async function listBackgrounds(db: pg.Pool): Promise<Background[]> {
  const { rows } = await db.query<{ data: Background }>(
    'SELECT data FROM srd_backgrounds ORDER BY name',
  );
  return rows.map((r) => r.data);
}

export async function getBackground(db: pg.Pool, slug: string): Promise<Background | undefined> {
  const { rows } = await db.query<{ data: Background }>(
    'SELECT data FROM srd_backgrounds WHERE slug = $1',
    [slug],
  );
  return rows[0]?.data;
}
