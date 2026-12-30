import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Campaign, CampaignList, formatJoinCode } from 'juanderer-shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { databaseUrl } from '../../config';
import { migrate } from '../../db/migrations';
import { createCampaignAccess } from '../../lib/campaign-access';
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

let server: Server | undefined;

beforeAll(async () => {
  await migrate('campaigns', databaseUrl, () => {});
  server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
});

afterAll(async () => {
  server?.close();
  await pool.end();
});

// A new person per test: tests share the database
function person(name: string) {
  const id = randomUUID();
  names.set(id, name);
  const headers = { [USER_ID_HEADER]: id, [INTERNAL_TOKEN_HEADER]: internalToken };
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string) =>
    request(app)[method](path).set(headers);
  return {
    id,
    create: (body: object) => call('post', '/').send(body),
    list: () => call('get', '/'),
    get: (campaignId: string) => call('get', `/${campaignId}`),
    rename: (campaignId: string, body: object) => call('patch', `/${campaignId}`).send(body),
    remove: (campaignId: string) => call('delete', `/${campaignId}`),
    newCode: (campaignId: string) => call('post', `/${campaignId}/join-code`),
    join: (code: string) => call('post', '/join').send({ code }),
    removeMember: (campaignId: string, userId: string) =>
      call('delete', `/${campaignId}/members/${userId}`),
  };
}

// A GM with a campaign, and a player in it
async function party() {
  const gm = person('Mira');
  const player = person('Lyra');
  const created = Campaign.parse((await gm.create({ name: 'The Forgotten Crypt' })).body);
  expect((await player.join(created.joinCode!)).status).toBe(201);
  return { gm, player, campaign: created };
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
    expect((await request(app).post('/join').send({ code: 'K7PQ2M' })).status).toBe(401);
  });
});

describe('joining with the code', () => {
  it('adds the player, whatever way the code is typed', async () => {
    const gm = person('Mira');
    const { joinCode } = Campaign.parse((await gm.create({ name: 'Crypt' })).body);
    const lyra = person('Lyra');

    const res = await lyra.join(` ${formatJoinCode(joinCode!).toLowerCase()} `);
    expect(res.status).toBe(201);
    const seen = Campaign.parse(res.body);
    expect(seen).toMatchObject({ role: 'player', players: 1, joinCode: null });
    expect(seen.members.map((m) => [m.displayName, m.role])).toEqual([
      ['Mira', 'gm'],
      ['Lyra', 'player'],
    ]);
  });

  it('does nothing when already in the campaign', async () => {
    const { gm, player, campaign } = await party();
    expect((await player.join(campaign.joinCode!)).status).toBe(200);
    // The GM typing their own code stays the GM
    const asGm = await gm.join(campaign.joinCode!);
    expect(asGm.status).toBe(200);
    expect(asGm.body.role).toBe('gm');
    expect(Campaign.parse((await gm.get(campaign.id)).body).players).toBe(1);
  });

  it('explains a wrong code', async () => {
    const res = await person('Lyra').join('ZZZ-ZZZ');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({
      code: 'unknown_code',
      fields: { code: 'No campaign uses this code. Check it with your GM.' },
    });
    const typo = await person('Lyra').join('K7PQ2');
    expect(typo.status).toBe(400);
    expect(typo.body.error.fields.code).toBe('A code has 6 letters and digits, like K7P-Q2M.');
  });

  it('stops someone trying codes one after the other', async () => {
    const guesser = person('Guesser');
    for (let i = 0; i < 10; i++) expect((await guesser.join('ZZZZZZ')).status).toBe(404);
    const blocked = await guesser.join('ZZZZZZ');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('too_many_attempts');
    // Counted per person: someone else can still join
    const { joinCode } = Campaign.parse((await person('Mira').create({ name: 'Crypt' })).body);
    expect((await person('Lyra').join(joinCode!)).status).toBe(201);
  });
});

describe('seeing campaigns', () => {
  it('lists the campaigns you run or play in, newest first', async () => {
    const { gm, player, campaign } = await party();
    const second = Campaign.parse((await player.create({ name: 'Second' })).body);

    const { campaigns } = CampaignList.parse((await player.list()).body);
    expect(campaigns.map((c) => [c.name, c.role, c.players])).toEqual([
      ['Second', 'gm', 0],
      ['The Forgotten Crypt', 'player', 1],
    ]);
    expect(CampaignList.parse((await gm.list()).body).campaigns.map((c) => c.id)).toEqual([
      campaign.id,
    ]);
    expect(second.role).toBe('gm');
  });

  it("hides other people's campaigns as if they did not exist", async () => {
    const { campaign } = await party();
    const outsider = person('Outsider');
    for (const id of [campaign.id, randomUUID(), 'not-an-id']) {
      const res = await outsider.get(id);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('campaign_not_found');
    }
  });

  it('names a member whose account is gone', async () => {
    const { gm, player, campaign } = await party();
    names.delete(player.id);
    const { members } = Campaign.parse((await gm.get(campaign.id)).body);
    expect(members[1]).toMatchObject({ userId: player.id, displayName: 'Former member' });
  });
});

describe('what only the GM can do', () => {
  it('renames the campaign', async () => {
    const { gm, player, campaign } = await party();
    expect((await player.rename(campaign.id, { name: 'Mine now' })).status).toBe(403);
    const res = await gm.rename(campaign.id, { name: 'The Sunken Crypt' });
    expect(res.status).toBe(200);
    expect(Campaign.parse((await player.get(campaign.id)).body).name).toBe('The Sunken Crypt');
  });

  it('replaces the join code, and the old one stops working', async () => {
    const { gm, player, campaign } = await party();
    expect((await player.newCode(campaign.id)).status).toBe(403);
    const { joinCode } = Campaign.parse((await gm.newCode(campaign.id)).body);
    expect(joinCode).not.toBe(campaign.joinCode);
    expect((await person('Late').join(campaign.joinCode!)).status).toBe(404);
    expect((await person('Late').join(joinCode!)).status).toBe(201);
  });

  it('removes a player', async () => {
    const { gm, player, campaign } = await party();
    const other = person('Thorin');
    await other.join(campaign.joinCode!);
    expect((await player.removeMember(campaign.id, other.id)).status).toBe(403);
    expect((await gm.removeMember(campaign.id, other.id)).status).toBe(204);
    expect((await other.get(campaign.id)).status).toBe(404);
    expect((await gm.removeMember(campaign.id, other.id)).status).toBe(404);
  });

  it('deletes the campaign', async () => {
    const { gm, player, campaign } = await party();
    expect((await player.remove(campaign.id)).status).toBe(403);
    expect((await gm.remove(campaign.id)).status).toBe(204);
    expect((await gm.get(campaign.id)).status).toBe(404);
    expect(CampaignList.parse((await player.list()).body).campaigns).toEqual([]);
  });
});

describe('leaving', () => {
  it('lets a player leave, but not the GM', async () => {
    const { gm, player, campaign } = await party();
    expect((await player.removeMember(campaign.id, player.id)).status).toBe(204);
    expect((await player.get(campaign.id)).status).toBe(404);
    const res = await gm.removeMember(campaign.id, gm.id);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('gm_cannot_leave');
  });
});

describe('roles for the other services', () => {
  function access() {
    const { port } = server!.address() as AddressInfo;
    return createCampaignAccess(`http://127.0.0.1:${port}`, internalToken);
  }

  it('tells the role of someone in a campaign, or null', async () => {
    const { gm, player, campaign } = await party();
    const roleOf = access();
    expect(await roleOf(campaign.id, gm.id)).toBe('gm');
    expect(await roleOf(campaign.id, player.id)).toBe('player');
    expect(await roleOf(campaign.id, randomUUID())).toBeNull();
    expect(await roleOf(randomUUID(), gm.id)).toBeNull();
    expect(await roleOf('not-an-id', gm.id)).toBeNull();
  });

  it('only answers other services', async () => {
    const { gm, campaign } = await party();
    const res = await request(app).get(`/internal/${campaign.id}/members/${gm.id}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
