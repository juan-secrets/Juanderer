import { randomUUID } from 'node:crypto';
import { Campaign, CampaignList } from 'juanderer-shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { databaseUrl } from '../../config';
import { migrate } from '../../db/migrations';
import { createPool } from '../../lib/db';
import { INTERNAL_TOKEN_HEADER, USER_ID_HEADER } from '../../lib/identity';
import { createApp } from './app';

// Runs against a real PostgreSQL, like the auth tests: DATABASE_URL, or the local database
const internalToken = 'test-internal-token';
const pool = createPool(databaseUrl);

// Stands in for the auth service: the name of each user the tests create
const names = new Map<string, string>();
const app = createApp({
  pool,
  internalToken,
  users: async (ids) => new Map(ids.flatMap((id) => (names.has(id) ? [[id, names.get(id)!]] : []))),
});

beforeAll(async () => {
  await migrate('campaigns', databaseUrl, () => {});
});

afterAll(async () => {
  await pool.end();
});

// A new person per test: tests share the database
function person(name: string) {
  const id = randomUUID();
  names.set(id, name);
  const headers = { [USER_ID_HEADER]: id, [INTERNAL_TOKEN_HEADER]: internalToken };
  const call = (method: 'get' | 'post', path: string) => request(app)[method](path).set(headers);
  return {
    id,
    create: (body: object) => call('post', '/').send(body),
    list: () => call('get', '/'),
    get: (campaignId: string) => call('get', `/${campaignId}`),
  };
}

describe('creating a campaign', () => {
  it('makes its creator the GM and gives a join code', async () => {
    const gm = person('Mira');
    const res = await gm.create({ name: '  The Forgotten Crypt ' });
    expect(res.status).toBe(201);
    const campaign = Campaign.parse(res.body);
    expect(campaign).toMatchObject({ name: 'The Forgotten Crypt', role: 'gm', players: 0 });
    expect(campaign.joinCode).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(campaign.members).toEqual([
      { userId: gm.id, displayName: 'Mira', role: 'gm', joinedAt: expect.any(String) },
    ]);
  });

  it('explains a missing name', async () => {
    const res = await person('Mira').create({ name: ' ' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toEqual({ name: 'Give your campaign a name.' });
  });

  it('needs a signed-in user', async () => {
    expect((await request(app).post('/').send({ name: 'Crypt' })).status).toBe(401);
    expect((await request(app).get('/')).status).toBe(401);
  });
});

describe('seeing campaigns', () => {
  it('lists the campaigns you run, newest first', async () => {
    const gm = person('Mira');
    const first = Campaign.parse((await gm.create({ name: 'First' })).body);
    await gm.create({ name: 'Second' });
    const { campaigns } = CampaignList.parse((await gm.list()).body);
    expect(campaigns.map((c) => [c.name, c.role, c.players])).toEqual([
      ['Second', 'gm', 0],
      ['First', 'gm', 0],
    ]);
    expect(campaigns[1].id).toBe(first.id);
  });

  it("hides other people's campaigns as if they did not exist", async () => {
    const campaign = Campaign.parse((await person('Mira').create({ name: 'Crypt' })).body);
    const outsider = person('Outsider');
    for (const id of [campaign.id, randomUUID(), 'not-an-id']) {
      const res = await outsider.get(id);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('campaign_not_found');
    }
  });
});
