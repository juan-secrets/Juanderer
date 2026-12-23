import { randomUUID } from 'node:crypto';
import { seededRandom } from 'juanderer-rules';
import { DiceProbabilities, RollEntry, RollHistory, StoredRoll } from 'juanderer-shared';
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
// Seeded: the same dice on every run
const app = createApp({ pool, internalToken, random: seededRandom(1) });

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

// A new campaign and new people per test: tests share the database
const newId = () => randomUUID();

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
  it('shows public rolls to everyone, private ones to their roller only', async () => {
    const campaignId = newId();
    const [lyra, thorin] = [newId(), newId()];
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

    const seenByLyra = RollHistory.parse((await as(lyra).history({ campaignId })).body);
    expect(seenByLyra.rolls.map((r) => r.shown)).toEqual([true, true]);
  });

  it('hides a hidden roll even from its roller, until they are the GM', async () => {
    const campaignId = newId();
    const lyra = newId();
    const res = await as(lyra).roll({ expression: '1d20', campaignId, visibility: 'hidden' });
    expect(res.status).toBe(201);
    const entry = RollEntry.parse(res.body);
    expect(entry).toMatchObject({ shown: false, visibility: 'hidden' });
    expect(res.body).not.toHaveProperty('total');

    const history = RollHistory.parse((await as(lyra).history({ campaignId })).body);
    expect(history.rolls).toEqual([entry]);
  });
});

describe('history', () => {
  it('lists your own rolls from every campaign, newest first', async () => {
    const lyra = newId();
    await as(lyra).roll({ expression: '1d4' });
    await as(lyra).roll({ expression: '1d6', campaignId: newId() });
    await as(newId()).roll({ expression: '1d8' });

    const { rolls } = RollHistory.parse((await as(lyra).history()).body);
    expect(rolls.map((r) => r.shown && r.expression)).toEqual(['1d6', '1d4']);
  });

  it('filters a campaign by person', async () => {
    const campaignId = newId();
    const [lyra, thorin] = [newId(), newId()];
    await as(lyra).roll({ expression: '1d4', campaignId });
    await as(thorin).roll({ expression: '1d6', campaignId });

    const { rolls } = RollHistory.parse(
      (await as(lyra).history({ campaignId, userId: thorin })).body,
    );
    expect(rolls.map((r) => r.userId)).toEqual([thorin]);
  });

  it('pages through older rolls', async () => {
    const campaignId = newId();
    const lyra = newId();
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
