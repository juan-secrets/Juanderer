import { randomUUID } from 'node:crypto';
import { CreateMapInput, UpdateMapInput } from 'juanderer-shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { databaseUrl } from '../../config';
import { migrate } from '../../db/migrations';
import { createPool } from '../../lib/db';
import { createMap, deleteMap, findMap, listMaps, updateMap } from './store';

// Runs against a real PostgreSQL, like the campaigns tests: DATABASE_URL, or the local
// database. Each test uses a campaign id of its own, so tests sharing the database never meet.
const pool = createPool(databaseUrl);

beforeAll(() => migrate('maps', databaseUrl, () => {}));
afterAll(() => pool.end());

function newMap(campaignId: string, name = 'Crypt') {
  return createMap(
    pool,
    CreateMapInput.parse({
      campaignId,
      name,
      width: 1400,
      height: 1000,
      grid: { type: 'square', cellSize: 70 },
    }),
  );
}

const wall = { id: randomUUID(), a: { x: 0, y: 0 }, b: { x: 700, y: 0 } };
const door = { id: randomUUID(), a: { x: 700, y: 0 }, b: { x: 700, y: 70 } };

describe('maps store', () => {
  it('creates an empty map and reads it back', async () => {
    const campaignId = randomUUID();
    const created = await newMap(campaignId);
    expect(created).toEqual({
      id: expect.any(String),
      campaignId,
      name: 'Crypt',
      width: 1400,
      height: 1000,
      grid: {
        type: 'square',
        cellSize: 70,
        offsetX: 0,
        offsetY: 0,
        cellDistance: 5,
        distanceUnit: 'ft',
      },
      background: null,
      elements: [],
      walls: [],
      doors: [],
    });
    expect(await findMap(pool, created.id)).toEqual(created);
  });

  it('finds nothing for an unknown id', async () => {
    expect(await findMap(pool, randomUUID())).toBeNull();
  });

  it('lists the maps of one campaign only, last edited first, without their walls', async () => {
    const campaignId = randomUUID();
    const first = await newMap(campaignId, 'Crypt');
    const second = await newMap(campaignId, 'Tower');
    await newMap(randomUUID(), 'Elsewhere');
    await updateMap(pool, first.id, UpdateMapInput.parse({ walls: [wall] }));

    const maps = await listMaps(pool, campaignId);
    expect(maps.map((map) => map.name)).toEqual(['Crypt', 'Tower']);
    expect(maps[0]).not.toHaveProperty('walls');
    expect(maps[0].updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(maps[1].id).toBe(second.id);
  });

  it('lists nothing for a campaign without maps', async () => {
    expect(await listMaps(pool, randomUUID())).toEqual([]);
  });

  it('replaces only the fields given', async () => {
    const created = await newMap(randomUUID());
    await updateMap(pool, created.id, UpdateMapInput.parse({ walls: [wall], doors: [door] }));
    const renamed = await updateMap(pool, created.id, { name: 'Crypt, level 2' });
    expect(renamed).toMatchObject({ name: 'Crypt, level 2', width: 1400 });
    expect(renamed?.walls).toEqual([{ ...wall, blocksMovement: true, blocksSight: true }]);
    expect(renamed?.doors).toEqual([{ ...door, state: 'closed' }]);
  });

  it('stores the lists as JSON arrays and the background as an object', async () => {
    const created = await newMap(randomUUID());
    const background = { url: '/maps/crypt.png', width: 1400, height: 1000 };
    const updated = await updateMap(pool, created.id, { background, walls: [] });
    expect(updated).toMatchObject({ background, walls: [] });
    const cleared = await updateMap(pool, created.id, { background: null });
    expect(cleared?.background).toBeNull();
  });

  it('updates nothing for an unknown id', async () => {
    expect(await updateMap(pool, randomUUID(), { name: 'Ghost' })).toBeNull();
  });

  it('deletes a map once', async () => {
    const created = await newMap(randomUUID());
    expect(await deleteMap(pool, created.id)).toBe(true);
    expect(await findMap(pool, created.id)).toBeNull();
    expect(await deleteMap(pool, created.id)).toBe(false);
  });
});
