import { randomUUID } from 'node:crypto';
import { seededRandom } from 'juanderer-rules';
import { type CampaignRole, DiceProbabilities, RollHistory, StoredRoll } from 'juanderer-shared';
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
// Stands in for the campaigns service: the role of each person in the campaigns tests make up
const roles = new Map<string, CampaignRole>();
const app = createApp({
  pool,
  internalToken,
  campaigns: async (campaignId, userId) => roles.get(`${campaignId}/${userId}`) ?? null,
  // Seeded: the same dice on every run
  random: seededRandom(1),
});

beforeAll(async () => {
  await migrate('dice', databaseUrl, () => {});
});

afterAll(async () => {
  await pool.end();
});

// Requests as the gateway forwards them for a signed-in user
function as(userId: string) {
  const headers = { [USER_ID_HEADER]: userId, [INTERNAL_TOKEN_HEADER]: internalToken };
  return {
    roll: (body: object) => request(app).post('/rolls').set(headers).send(body),
    history: (query: Record<string, string | number> = {}) =>
      request(app).get('/rolls').set(headers).query(query),
    probabilities: (expression: string) =>
      request(app).get('/probabilities').set(headers).query({ expression }),
  };
}

// New people and a new campaign per test: tests share the database
const newId = () => randomUUID();

// A campaign with its GM and `count` players
function newCampaign(count: number) {
  const campaignId = newId();
  const gm = newId();
  const players = Array.from({ length: count }, newId);
  roles.set(`${campaignId}/${gm}`, 'gm');
  for (const player of players) roles.set(`${campaignId}/${player}`, 'player');
  return { campaignId, gm, players };
}

describe('rolling', () => {
  it('rolls on the server and stores the roll', async () => {
    const userId = newId();
    const res = await as(userId).roll({ expression: 'd20 + 5', label: 'Perception' });
    expect(res.status).toBe(201);
    const roll = StoredRoll.parse(res.body);
    expect(roll).toMatchObject({
      userId,
      campaignId: null,
      label: 'Perception',
      visibility: 'public',
      expression: '1d20+5',
    });
    const [die] = roll.groups[0].dice;
    expect(roll.total).toBe(die.value + 5);
    expect(roll.detail).toBe(`[${die.value}]+5`);

    const history = RollHistory.parse((await as(userId).history()).body);
    expect(history.rolls).toEqual([roll]);
  });

  it('explains an invalid expression', async () => {
    const res = await as(newId()).roll({ expression: '4d6kh5' });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'invalid_expression',
      message: "You can't keep 5 dice out of 4.",
      fields: { expression: "You can't keep 5 dice out of 4." },
    });
  });

  it('refuses a hidden roll outside a campaign, and treats an empty label as none', async () => {
    const hidden = await as(newId()).roll({ expression: '1d6', visibility: 'hidden' });
    expect(hidden.status).toBe(400);
    expect(hidden.body.error.fields).toEqual({
      visibility: 'Hidden rolls are for the GM of a campaign: choose a campaign first.',
    });
    const unlabelled = await as(newId()).roll({ expression: '1d6', label: '  ' });
    expect(unlabelled.status).toBe(201);
    expect(unlabelled.body.label).toBeNull();
  });

  it('checks the other fields', async () => {
    const res = await as(newId()).roll({
      expression: '1d6',
      visibility: 'secret',
      campaignId: 'x',
    });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['campaignId', 'visibility']);
  });

  it('needs a signed-in user', async () => {
    expect((await request(app).post('/rolls').send({ expression: '1d6' })).status).toBe(401);
    expect((await request(app).get('/rolls')).status).toBe(401);
    expect((await request(app).get('/probabilities?expression=1d6')).status).toBe(401);
    // The user id only counts next to the gateway's token
    const forged = await request(app)
      .post('/rolls')
      .set(USER_ID_HEADER, newId())
      .send({ expression: '1d6' });
    expect(forged.status).toBe(401);
  });
});

describe('visibility', () => {
  it('shows public rolls to everyone, private ones to their roller and the GM', async () => {
    const {
      campaignId,
      gm,
      players: [lyra, thorin],
    } = newCampaign(2);
    await as(lyra).roll({ expression: '1d20', campaignId });
    await as(lyra).roll({ expression: '2d6', campaignId, visibility: 'private' });

    const seenByThorin = RollHistory.parse((await as(thorin).history({ campaignId })).body);
    expect(seenByThorin.rolls.map((r) => r.shown)).toEqual([false, true]);
    expect(seenByThorin.rolls[0]).toEqual({
      shown: false,
      id: expect.any(String),
      userId: lyra,
      campaignId,
      visibility: 'private',
      createdAt: expect.any(String),
    });

    for (const viewer of [lyra, gm]) {
      const seen = RollHistory.parse((await as(viewer).history({ campaignId })).body);
      expect(seen.rolls.map((r) => r.shown)).toEqual([true, true]);
    }
  });

  // Subject, block 03: hidden rolls never reach the players, even in the data they receive
  it('keeps hidden rolls for the GM, and sends the players nothing of them', async () => {
    const {
      campaignId,
      gm,
      players: [lyra],
    } = newCampaign(1);
    const res = await as(gm).roll({ expression: '1d20', campaignId, visibility: 'hidden' });
    expect(res.status).toBe(201);
    const roll = StoredRoll.parse(res.body);

    const seenByGm = RollHistory.parse((await as(gm).history({ campaignId })).body);
    expect(seenByGm.rolls).toEqual([roll]);
    const seenByLyra = (await as(lyra).history({ campaignId })).body;
    expect(seenByLyra).toEqual({ rolls: [], nextBefore: null });
    const byTheGm = (await as(lyra).history({ campaignId, userId: gm })).body;
    expect(byTheGm).toEqual({ rolls: [], nextBefore: null });
  });

  it('fills the pages of a player around the hidden rolls', async () => {
    const {
      campaignId,
      gm,
      players: [lyra],
    } = newCampaign(1);
    const hidden: string[] = [];
    for (const faces of [4, 6, 8, 10, 12]) {
      await as(lyra).roll({ expression: `1d${faces}`, campaignId });
      const res = await as(gm).roll({ expression: '1d20', campaignId, visibility: 'hidden' });
      hidden.push(res.body.id);
    }

    const pages: string[][] = [];
    const bodies: string[] = [];
    let before: string | null | undefined;
    do {
      const query: Record<string, string | number> = { campaignId, limit: 2 };
      if (before) query.before = before;
      const res = await as(lyra).history(query);
      bodies.push(JSON.stringify(res.body));
      const page = RollHistory.parse(res.body);
      pages.push(page.rolls.map((r) => (r.shown ? r.expression : '?')));
      before = page.nextBefore;
    } while (before);
    expect(pages).toEqual([['1d12', '1d10'], ['1d8', '1d6'], ['1d4']]);
    // Not even the id of a hidden roll, as a roll or as nextBefore
    for (const id of hidden) expect(bodies.join()).not.toContain(id);
  });

  it('lets only the GM make a hidden roll', async () => {
    const {
      campaignId,
      players: [lyra],
    } = newCampaign(1);
    const res = await as(lyra).roll({ expression: '1d20', campaignId, visibility: 'hidden' });
    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({
      code: 'not_gm',
      message: 'Only the GM can make hidden rolls.',
      fields: { visibility: 'Only the GM can make hidden rolls.' },
    });
  });

  it('answers people outside the campaign as if it did not exist', async () => {
    const { campaignId } = newCampaign(0);
    const outsider = as(newId());
    for (const res of [
      await outsider.roll({ expression: '1d20', campaignId }),
      await outsider.history({ campaignId }),
      await outsider.history({ campaignId: newId() }),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('campaign_not_found');
    }
  });
});

describe('history', () => {
  it('lists your own rolls from every campaign, newest first', async () => {
    const {
      campaignId,
      players: [lyra],
    } = newCampaign(1);
    await as(lyra).roll({ expression: '1d4' });
    await as(lyra).roll({ expression: '1d6', campaignId });
    await as(newId()).roll({ expression: '1d8' });

    const { rolls } = RollHistory.parse((await as(lyra).history()).body);
    expect(rolls.map((r) => r.shown && r.expression)).toEqual(['1d6', '1d4']);
  });

  it('filters a campaign by person', async () => {
    const {
      campaignId,
      players: [lyra, thorin],
    } = newCampaign(2);
    await as(lyra).roll({ expression: '1d4', campaignId });
    await as(thorin).roll({ expression: '1d6', campaignId });

    const { rolls } = RollHistory.parse(
      (await as(lyra).history({ campaignId, userId: thorin })).body,
    );
    expect(rolls.map((r) => r.userId)).toEqual([thorin]);
  });

  it('pages through older rolls', async () => {
    const {
      campaignId,
      players: [lyra],
    } = newCampaign(1);
    for (const faces of [4, 6, 8, 10, 12]) {
      await as(lyra).roll({ expression: `1d${faces}`, campaignId });
    }
    const pages: string[][] = [];
    let before: string | null | undefined;
    do {
      const query: Record<string, string | number> = { campaignId, limit: 2 };
      if (before) query.before = before;
      const page = RollHistory.parse((await as(lyra).history(query)).body);
      pages.push(page.rolls.map((r) => (r.shown ? r.expression : '?')));
      before = page.nextBefore;
    } while (before);
    expect(pages).toEqual([['1d12', '1d10'], ['1d8', '1d6'], ['1d4']]);
  });

  it('refuses a page size over 100', async () => {
    const res = await as(newId()).history({ limit: 101 });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('limit');
  });
});

describe('probabilities', () => {
  it('gives min, max, mean and the distribution', async () => {
    const res = await as(newId()).probabilities('2d6+3');
    expect(res.status).toBe(200);
    const result = DiceProbabilities.parse(res.body);
    expect(result).toMatchObject({ expression: '2d6+3', min: 5, max: 15, exact: true });
    expect(result.mean).toBeCloseTo(10);
    expect(result.distribution.find((b) => b.from === 10)?.probability).toBeCloseTo(6 / 36);
  });

  it('explains an invalid expression', async () => {
    const res = await as(newId()).probabilities('2d');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Missing number of faces after "d" (e.g. 2d6).');
  });
});
