import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Background } from 'juanderer-shared';
import { databaseUrl } from '../../config';
import { migrate } from '../../db/migrations';
import { importSrd } from './importer';
import { scope } from './scope';
import { countEntries, getEntry, latestImport, listEntries } from './store';

// Runs against a real PostgreSQL: the one of DATABASE_URL (set by the CI, or in backend/.env),
// otherwise the local database of `npm run setup`. The srd migrations build the tables in a
// throwaway schema, dropped at the end: the SRD tables of that database are never touched.
describe('SRD import into PostgreSQL', () => {
  const schema = `srd_test_${randomUUID().replaceAll('-', '')}`;
  const db = new pg.Pool({ connectionString: databaseUrl });

  beforeAll(() => migrate('srd', databaseUrl, () => {}, schema));
  afterAll(async () => {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  });

  it('imports every category and reads entries back', async () => {
    const result = await importSrd(db, undefined, schema);
    expect(result.version).toBe('5.2.1');
    expect(await countEntries(db, schema)).toEqual(result.counts);

    const backgrounds = await listEntries<Background>(db, 'backgrounds', schema);
    expect(backgrounds.map((b) => b.index)).toEqual(['acolyte', 'criminal', 'sage', 'soldier']);
    const sage = await getEntry<Background>(db, 'backgrounds', 'sage', schema);
    expect(sage?.feat.note).toBe('Wizard');
    expect(await getEntry(db, 'skills', 'stealth', schema)).toMatchObject({ ability: 'dex' });
    expect(await getEntry(db, 'backgrounds', 'pirate', schema)).toBeUndefined();
  });

  it('can be replayed and records each import with its version', async () => {
    const { counts } = await importSrd(db, undefined, schema);
    expect(await countEntries(db, schema)).toEqual(counts);

    const { rows } = await db.query(`SELECT count(*)::int AS n FROM ${schema}.imports`);
    expect(rows[0].n).toBe(2);
    expect(await latestImport(db, schema)).toMatchObject({
      srdVersion: '5.2.1',
      sourceCommit: 'a6212beb4b278917c2cff41c2b04c4ef4f3e0d6f',
      counts,
      scope,
    });
  });
});
