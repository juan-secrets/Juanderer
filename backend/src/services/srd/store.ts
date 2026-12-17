import pg from 'pg';
import type { Scope, SrdEntry } from 'juanderer-shared';

// The SRD tables live in the srd schema, created by its migrations (db/migrations/). Every
// function takes the schema last, so the test can use a throwaway one instead.
export const SRD_SCHEMA = 'srd';

function table(schema: string, name: 'imports' | 'entries'): string {
  return `${pg.escapeIdentifier(schema)}.${name}`;
}

export interface ImportRecord {
  srdVersion: string;
  source: string;
  sourceCommit: string;
}

// Adds a row to the imports table and returns its id
export async function recordImport(
  client: pg.PoolClient,
  record: ImportRecord,
  counts: Record<string, number>,
  scope: Scope,
  schema = SRD_SCHEMA,
): Promise<number> {
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO ${table(schema, 'imports')} (srd_version, source, source_commit, counts, scope)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [record.srdVersion, record.source, record.sourceCommit, counts, scope],
  );
  return rows[0].id;
}

export async function clearEntries(client: pg.PoolClient, schema = SRD_SCHEMA): Promise<void> {
  await client.query(`DELETE FROM ${table(schema, 'entries')}`);
}

// Inserts one category in a single query. `raw` is in the same order as `entries`.
export async function insertEntries(
  client: pg.PoolClient,
  importId: number,
  category: string,
  entries: SrdEntry[],
  raw: unknown[],
  schema = SRD_SCHEMA,
): Promise<void> {
  await client.query(
    `INSERT INTO ${table(schema, 'entries')} (category, slug, name, data, raw, import_id)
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
  schema = SRD_SCHEMA,
): Promise<
  | (ImportRecord & { counts: Record<string, number>; scope: Scope | null; importedAt: Date })
  | undefined
> {
  const { rows } = await db.query(
    `SELECT srd_version AS "srdVersion", source, source_commit AS "sourceCommit", counts, scope,
            imported_at AS "importedAt"
     FROM ${table(schema, 'imports')} ORDER BY id DESC LIMIT 1`,
  );
  return rows[0];
}

// Number of stored entries per category
export async function countEntries(
  db: pg.Pool,
  schema = SRD_SCHEMA,
): Promise<Record<string, number>> {
  const { rows } = await db.query<{ category: string; count: number }>(
    `SELECT category, count(*)::int AS count FROM ${table(schema, 'entries')} GROUP BY category`,
  );
  return Object.fromEntries(rows.map((r) => [r.category, r.count]));
}

export async function listEntries<T = SrdEntry>(
  db: pg.Pool,
  category: string,
  schema = SRD_SCHEMA,
): Promise<T[]> {
  const { rows } = await db.query<{ data: T }>(
    `SELECT data FROM ${table(schema, 'entries')} WHERE category = $1 ORDER BY name`,
    [category],
  );
  return rows.map((r) => r.data);
}

export async function getEntry<T = SrdEntry>(
  db: pg.Pool,
  category: string,
  slug: string,
  schema = SRD_SCHEMA,
): Promise<T | undefined> {
  const { rows } = await db.query<{ data: T }>(
    `SELECT data FROM ${table(schema, 'entries')} WHERE category = $1 AND slug = $2`,
    [category, slug],
  );
  return rows[0]?.data;
}
