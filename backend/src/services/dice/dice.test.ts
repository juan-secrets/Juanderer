import { randomUUID } from 'node:crypto';
import { seededRandom } from 'juanderer-rules';
import { RollEntry, StoredRoll } from 'juanderer-shared';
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
    // The user id only counts next to the gateway's token
    const forged = await request(app)
      .post('/rolls')
      .set(USER_ID_HEADER, newId())
      .send({ expression: '1d6' });
    expect(forged.status).toBe(401);
  });
});

describe('visibility', () => {
  it('hides a hidden roll even from its roller, until they are the GM', async () => {
    const campaignId = newId();
    const lyra = newId();
    const res = await as(lyra).roll({ expression: '1d20', campaignId, visibility: 'hidden' });
    expect(res.status).toBe(201);
    const entry = RollEntry.parse(res.body);
    expect(entry).toMatchObject({ shown: false, visibility: 'hidden' });
    expect(res.body).not.toHaveProperty('total');
  });
});
