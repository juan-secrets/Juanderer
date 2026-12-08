import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Background } from './backgrounds';
import { importSrd } from './importer';
import { scope } from './scope';
import { countEntries, getEntry, latestImport, listEntries } from './store';

const databaseUrl = process.env.DATABASE_URL;

// Needs a real PostgreSQL (the CI provides one); skipped when DATABASE_URL is not set
describe.skipIf(!databaseUrl)('SRD import into PostgreSQL', () => {
  const db = new pg.Pool({ connectionString: databaseUrl });

  const dropTables = () => db.query('DROP TABLE IF EXISTS srd_entries, srd_imports');
  beforeAll(dropTables);
  afterAll(async () => {
    await dropTables();
    await db.end();
  });

  it('imports every category and reads entries back', async () => {
    const result = await importSrd(db);
    expect(result.version).toBe('5.2.1');
    expect(await countEntries(db)).toEqual(result.counts);

    const backgrounds = await listEntries<Background>(db, 'backgrounds');
    expect(backgrounds.map((b) => b.index)).toEqual(['acolyte', 'criminal', 'sage', 'soldier']);
    expect((await getEntry<Background>(db, 'backgrounds', 'sage'))?.feat.note).toBe('Wizard');
    expect(await getEntry(db, 'skills', 'stealth')).toMatchObject({ ability: 'dex' });
    expect(await getEntry(db, 'backgrounds', 'pirate')).toBeUndefined();
  });

  it('can be replayed and records each import with its version', async () => {
    const { counts } = await importSrd(db);
    expect(await countEntries(db)).toEqual(counts);

    const { rows } = await db.query('SELECT count(*)::int AS n FROM srd_imports');
    expect(rows[0].n).toBe(2);
    expect(await latestImport(db)).toMatchObject({
      srdVersion: '5.2.1',
      sourceCommit: 'a6212beb4b278917c2cff41c2b04c4ef4f3e0d6f',
      counts,
      scope,
    });
  });
});
