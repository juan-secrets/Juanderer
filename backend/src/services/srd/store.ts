import fs from 'node:fs';
import path from 'node:path';
import type pg from 'pg';
import type { SrdEntry } from './categories';
import type { Scope } from './scope';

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
  scope: Scope,
): Promise<number> {
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO srd_imports (srd_version, source, source_commit, counts, scope)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [record.srdVersion, record.source, record.sourceCommit, counts, scope],
  );
  return rows[0].id;
}

export async function clearEntries(client: pg.PoolClient): Promise<void> {
  await client.query('DELETE FROM srd_entries');
}

// Inserts one category in a single query. `raw` is in the same order as `entries`.
export async function insertEntries(
  client: pg.PoolClient,
  importId: number,
  category: string,
  entries: SrdEntry[],
  raw: unknown[],
): Promise<void> {
  await client.query(
    `INSERT INTO srd_entries (category, slug, name, data, raw, import_id)
     SELECT $1, slug, name, data, raw, $2
     FROM unnest($3::text[], $4::text[], $5::jsonb[], $6::jsonb[]) AS t(slug, name, data, raw)`,
    [
      category,
      importId,
      entries.map((e) => e.index),
      entries.map((e) => e.name),
      entries.map((e) => JSON.stringify(e)),
      raw.map((r) => JSON.stringify(r)),
    ],
  );
}

export async function latestImport(
  db: pg.Pool,
): Promise<
  | (ImportRecord & { counts: Record<string, number>; scope: Scope | null; importedAt: Date })
  | undefined
> {
  const { rows } = await db.query(
    `SELECT srd_version AS "srdVersion", source, source_commit AS "sourceCommit", counts, scope,
            imported_at AS "importedAt"
     FROM srd_imports ORDER BY id DESC LIMIT 1`,
  );
  return rows[0];
}

// Number of stored entries per category
export async function countEntries(db: pg.Pool): Promise<Record<string, number>> {
  const { rows } = await db.query<{ category: string; count: number }>(
    'SELECT category, count(*)::int AS count FROM srd_entries GROUP BY category',
  );
  return Object.fromEntries(rows.map((r) => [r.category, r.count]));
}

export async function listEntries<T = SrdEntry>(db: pg.Pool, category: string): Promise<T[]> {
  const { rows } = await db.query<{ data: T }>(
    'SELECT data FROM srd_entries WHERE category = $1 ORDER BY name',
    [category],
  );
  return rows.map((r) => r.data);
}

export async function getEntry<T = SrdEntry>(
  db: pg.Pool,
  category: string,
  slug: string,
): Promise<T | undefined> {
  const { rows } = await db.query<{ data: T }>(
    'SELECT data FROM srd_entries WHERE category = $1 AND slug = $2',
    [category, slug],
  );
  return rows[0]?.data;
}
