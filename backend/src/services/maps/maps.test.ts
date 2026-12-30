import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { type CampaignRole, GameMap, MapList } from 'juanderer-shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { databaseUrl } from '../../config';
import { migrate } from '../../db/migrations';
import { createPool } from '../../lib/db';
import { createMapReader } from '../../lib/maps';
import { INTERNAL_TOKEN_HEADER, USER_ID_HEADER } from '../../lib/identity';
import { createApp } from './app';

// Runs against a real PostgreSQL, like the campaigns tests: DATABASE_URL, or the local database
const internalToken = 'test-internal-token';
const pool = createPool(databaseUrl);
// Stands in for the campaigns service: the role of each person in the campaigns tests make up
const roles = new Map<string, CampaignRole>();
const app = createApp({
  pool,
  internalToken,
  campaigns: async (campaignId, userId) => roles.get(`${campaignId}/${userId}`) ?? null,
});

beforeAll(() => migrate('maps', databaseUrl, () => {}));
afterAll(() => pool.end());

// Requests as the gateway forwards them for a signed-in user
function as(userId: string) {
  const headers = { [USER_ID_HEADER]: userId, [INTERNAL_TOKEN_HEADER]: internalToken };
  return {
    list: (campaignId: string) => request(app).get('/').set(headers).query({ campaignId }),
    create: (body: object) => request(app).post('/').set(headers).send(body),
    get: (id: string) => request(app).get(`/${id}`).set(headers),
    update: (id: string, body: object) => request(app).patch(`/${id}`).set(headers).send(body),
    remove: (id: string) => request(app).delete(`/${id}`).set(headers),
  };
}

// A new campaign per test, with its GM, a player and someone from outside: tests share the database
function newCampaign() {
  const campaignId = randomUUID();
  const gm = randomUUID();
  const player = randomUUID();
  roles.set(`${campaignId}/${gm}`, 'gm');
  roles.set(`${campaignId}/${player}`, 'player');
  return { campaignId, gm: as(gm), player: as(player), outsider: as(randomUUID()) };
}

function newMapInput(campaignId: string) {
  return {
    campaignId,
    name: 'Crypt',
    width: 1400,
    height: 1000,
    grid: { type: 'square', cellSize: 70 },
  };
}

// A campaign with one map made by its GM
async function campaignWithMap() {
  const campaign = newCampaign();
  const res = await campaign.gm.create(newMapInput(campaign.campaignId));
  expect(res.status).toBe(201);
  return { ...campaign, map: GameMap.parse(res.body) };
}

const wall = { id: randomUUID(), a: { x: 0, y: 0 }, b: { x: 700, y: 0 } };

describe('the GM', () => {
  it('creates an empty map', async () => {
    const { campaignId, gm } = newCampaign();
    const res = await gm.create(newMapInput(campaignId));
    expect(res.status).toBe(201);
    expect(GameMap.parse(res.body)).toMatchObject({
      campaignId,
      name: 'Crypt',
      background: null,
      elements: [],
      walls: [],
      doors: [],
    });
  });

  it('lists the maps of the campaign', async () => {
    const { campaignId, gm, map } = await campaignWithMap();
    const res = await gm.list(campaignId);
    expect(res.status).toBe(200);
    expect(MapList.parse(res.body).maps.map((m) => m.id)).toEqual([map.id]);
  });

  it('reads a map', async () => {
    const { gm, map } = await campaignWithMap();
    const res = await gm.get(map.id);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(map);
  });

  it('changes part of a map and keeps the rest', async () => {
    const { gm, map } = await campaignWithMap();
    await gm.update(map.id, { walls: [wall] });
    const res = await gm.update(map.id, { name: 'Crypt, level 2' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Crypt, level 2', walls: [{ id: wall.id }] });
  });

  it('deletes a map', async () => {
    const { gm, map } = await campaignWithMap();
    expect((await gm.remove(map.id)).status).toBe(204);
    expect((await gm.get(map.id)).status).toBe(404);
  });
});

describe('a player of the campaign', () => {
  it('cannot list, create, read, change or delete maps', async () => {
    const { campaignId, player, map } = await campaignWithMap();
    const answers = [
      await player.list(campaignId),
      await player.create(newMapInput(campaignId)),
      await player.get(map.id),
      await player.update(map.id, { name: 'Mine now' }),
      await player.remove(map.id),
    ];
    for (const res of answers) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('not_gm');
    }
  });
});

describe('someone outside the campaign', () => {
  it('gets the same answer as for a campaign or a map that does not exist', async () => {
    const { campaignId, outsider, map } = await campaignWithMap();
    const listed = await outsider.list(campaignId);
    const created = await outsider.create(newMapInput(campaignId));
    expect([listed.status, created.status]).toEqual([404, 404]);
    expect(listed.body.error.code).toBe('campaign_not_found');

    for (const res of [
      await outsider.get(map.id),
      await outsider.update(map.id, { name: 'Mine now' }),
      await outsider.remove(map.id),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('map_not_found');
    }
    const unknown = await outsider.get(randomUUID());
    expect(unknown.body).toEqual((await outsider.get(map.id)).body);
  });
});

describe('invalid requests', () => {
  it('answers 401 when signed out', async () => {
    const res = await request(app).get('/').set(INTERNAL_TOKEN_HEADER, internalToken);
    expect(res.status).toBe(401);
  });

  it('answers 400 with the invalid fields', async () => {
    const { campaignId, gm, map } = await campaignWithMap();
    const created = await gm.create({ ...newMapInput(campaignId), name: '  ' });
    expect(created.status).toBe(400);
    expect(created.body.error.fields).toHaveProperty('name');

    const updated = await gm.update(map.id, { walls: [{ ...wall, b: wall.a }] });
    expect(updated.status).toBe(400);
    expect((await gm.list('not-an-id')).status).toBe(400);
  });

  it('answers 404 for a map id that is not an id', async () => {
    const { gm } = newCampaign();
    expect((await gm.get('not-an-id')).status).toBe(404);
  });
});

describe('maps for the table service', () => {
  let server: Server;

  beforeAll(async () => {
    server = await new Promise<Server>((resolve) => {
      const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
    });
  });
  afterAll(() => server.close());

  function readMap() {
    const { port } = server.address() as AddressInfo;
    return createMapReader(`http://127.0.0.1:${port}`, internalToken);
  }

  it('gives a whole map, or null', async () => {
    const { gm, map } = await campaignWithMap();
    await gm.update(map.id, { walls: [wall] });
    const read = readMap();
    expect(await read(map.id)).toMatchObject({ id: map.id, walls: [{ id: wall.id }] });
    expect(await read(randomUUID())).toBeNull();
    expect(await read('not-an-id')).toBeNull();
  });

  it('only answers other services', async () => {
    const { map } = await campaignWithMap();
    const res = await request(app).get(`/internal/maps/${map.id}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
