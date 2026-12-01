import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { importSrd } from './importer';
import { getBackground, latestImport, listBackgrounds } from './store';

const databaseUrl = process.env.DATABASE_URL;

// Needs a real PostgreSQL (the CI provides one); skipped when DATABASE_URL is not set
describe.skipIf(!databaseUrl)('SRD import into PostgreSQL', () => {
  const db = new pg.Pool({ connectionString: databaseUrl });

  const dropTables = () => db.query('DROP TABLE IF EXISTS srd_backgrounds, srd_imports');
  beforeAll(dropTables);
  afterAll(async () => {
    await dropTables();
    await db.end();
  });

  it('imports every background and reads them back', async () => {
    const result = await importSrd(db);
    expect(result).toEqual({ version: '5.2.1', counts: { backgrounds: 4 } });

    const stored = await listBackgrounds(db);
    expect(stored.map((b) => b.index)).toEqual(['acolyte', 'criminal', 'sage', 'soldier']);
    expect((await getBackground(db, 'sage'))?.feat.note).toBe('Wizard');
    expect(await getBackground(db, 'pirate')).toBeUndefined();
  });

  it('can be replayed and records each import with its version', async () => {
    await importSrd(db);
    expect(await listBackgrounds(db)).toHaveLength(4);

    const { rows } = await db.query('SELECT count(*)::int AS n FROM srd_imports');
    expect(rows[0].n).toBe(2);
    expect(await latestImport(db)).toMatchObject({
      srdVersion: '5.2.1',
      sourceCommit: 'a6212beb4b278917c2cff41c2b04c4ef4f3e0d6f',
      counts: { backgrounds: 4 },
    });
  });
});
