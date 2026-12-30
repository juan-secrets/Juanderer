import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { BEARER_TRANSPORT, BearerAuthResponse, User } from 'juanderer-shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { databaseUrl } from '../../config';
import { migrate } from '../../db/migrations';
import { createGateway } from '../../gateway/app';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../../lib/access-tokens';
import { createPool } from '../../lib/db';
import { INTERNAL_TOKEN_HEADER } from '../../lib/identity';
import { createUserDirectory } from '../../lib/users';
import { createApp } from './app';

// Runs against a real PostgreSQL: the one of DATABASE_URL (set by the CI, or in backend/.env),
// otherwise the local database of `npm run setup`
const testDatabaseUrl = databaseUrl;

const jwtSecret = 'test-jwt-secret';
const internalToken = 'test-internal-token';
const pool = createPool(testDatabaseUrl);
const authApp = createApp({ pool, jwtSecret, internalToken, secureCookies: false });

// The gateway in front of the auth service, as the browser and the phone reach it. It trusts
// one proxy, so a test can call from another IP with X-Forwarded-For.
let authServer: Server | undefined;
let gateway: ReturnType<typeof createGateway>;

beforeAll(async () => {
  await migrate('auth', testDatabaseUrl, () => {});
  const server = await new Promise<Server>((resolve) => {
    const listening = authApp.listen(0, '127.0.0.1', () => resolve(listening));
  });
  authServer = server;
  const { port } = server.address() as AddressInfo;
  gateway = createGateway({
    targets: { auth: `http://127.0.0.1:${port}` },
    jwtSecret,
    internalToken,
    trustProxy: 1,
  });
});

// Also runs when beforeAll failed (no database): the server may not exist
afterAll(async () => {
  authServer?.close();
  await pool.end();
});

// A new account per test: tests share the database and can run in any order
function newAccount() {
  const id = randomUUID().slice(0, 8);
  return { displayName: `Lyra ${id}`, email: `lyra-${id}@example.com`, password: 'correct horse' };
}

function setCookies(res: request.Response): string[] {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  return header ?? [];
}

function cookie(res: request.Response, name: string): string | undefined {
  return setCookies(res).find((c) => c.startsWith(`${name}=`));
}

function cookieValue(res: request.Response, name: string): string | undefined {
  return cookie(res, name)
    ?.split(';')[0]
    .slice(name.length + 1);
}

async function registered() {
  const account = newAccount();
  const agent = request.agent(gateway);
  const res = await agent.post('/api/auth/register').send(account);
  expect(res.status).toBe(201);
  return { account, agent, res, user: User.parse(res.body.user) };
}

describe('POST /register', () => {
  it('creates the account and signs it in with HttpOnly cookies', async () => {
    const { account, res, user } = await registered();
    expect(user).toMatchObject({ email: account.email, displayName: account.displayName });

    const access = cookie(res, ACCESS_COOKIE);
    expect(access).toMatch(/HttpOnly/i);
    expect(access).toMatch(/SameSite=Lax/i);
    expect(access).toMatch(/Path=\/(;|$)/);
    // The refresh token only travels to the auth service
    expect(cookie(res, REFRESH_COOKIE)).toMatch(/Path=\/api\/auth/);
    expect(cookie(res, REFRESH_COOKIE)).toMatch(/HttpOnly/i);
  });

  it('stores an argon2id hash, never the password', async () => {
    const { account, res, user } = await registered();
    expect(JSON.stringify(res.body)).not.toContain(account.password);
    const { rows } = await pool.query('SELECT password_hash FROM auth.users WHERE id = $1', [
      user.id,
    ]);
    expect(rows[0].password_hash).toMatch(/^\$argon2id\$/);
  });

  it('refuses an email that already has an account, whatever its case', async () => {
    const { account } = await registered();
    const res = await request(gateway)
      .post('/api/auth/register')
      .send({ ...newAccount(), email: account.email.toUpperCase() });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('email_taken');
    expect(res.body.error.fields.email).toMatch(/already uses this email/);
  });

  it('explains every invalid field', async () => {
    const res = await request(gateway)
      .post('/api/auth/register')
      .send({ displayName: '', email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_input');
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['displayName', 'email', 'password']);
  });

  it('answers malformed JSON with a 400', async () => {
    const res = await request(gateway)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_json');
  });
});

describe('POST /login', () => {
  it('signs in with the right password, whatever the case of the email', async () => {
    const { account, user } = await registered();
    const res = await request(gateway)
      .post('/api/auth/login')
      .send({ email: account.email.toUpperCase(), password: account.password });
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
    expect(cookie(res, ACCESS_COOKIE)).toBeDefined();
    expect(cookie(res, REFRESH_COOKIE)).toBeDefined();
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { account } = await registered();
    const wrongPassword = await request(gateway)
      .post('/api/auth/login')
      .send({ email: account.email, password: 'wrong password' });
    const unknownEmail = await request(gateway)
      .post('/api/auth/login')
      .send({ email: newAccount().email, password: account.password });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.error.code).toBe('invalid_credentials');
    expect(cookie(wrongPassword, ACCESS_COOKIE)).toBeUndefined();
  });

  it('blocks an email after 10 failed attempts, even with the right password', async () => {
    const { account } = await registered();
    for (let i = 0; i < 10; i++) {
      const res = await request(gateway)
        .post('/api/auth/login')
        .send({ email: account.email, password: `wrong ${i}` });
      expect(res.status).toBe(401);
    }
    const blocked = await request(gateway).post('/api/auth/login').send(account);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('too_many_attempts');

    // Other accounts can still sign in
    const other = await registered();
    const res = await request(gateway).post('/api/auth/login').send(other.account);
    expect(res.status).toBe(200);
  });

  it('does not use the email limit for a body without a text email', async () => {
    const ip = '203.0.113.10';
    for (const email of [{}, ['a'], 42, null]) {
      for (let i = 0; i < 11; i++) {
        const res = await request(gateway)
          .post('/api/auth/login')
          .set('X-Forwarded-For', ip)
          .send({ email, password: 'whatever' });
        expect(res.status).toBe(400);
      }
    }
  });

  it('blocks an IP after 100 sign-ins and registrations', async () => {
    const { account } = await registered();
    const ip = '203.0.113.20';
    for (let i = 0; i < 100; i++) {
      // Malformed, so the test does not wait for 100 password checks: they count all the same
      const res = await request(gateway)
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({});
      expect(res.status).toBe(400);
    }
    const login = await request(gateway)
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send(account);
    expect(login.status).toBe(429);
    expect(login.body.error.code).toBe('too_many_requests');
    const register = await request(gateway)
      .post('/api/auth/register')
      .set('X-Forwarded-For', ip)
      .send(newAccount());
    expect(register.status).toBe(429);

    // The same account from another network is not blocked
    const elsewhere = await request(gateway)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.21')
      .send(account);
    expect(elsewhere.status).toBe(200);
  });

  it('does not count successful sign-ins as attempts', async () => {
    const { account } = await registered();
    for (let i = 0; i < 12; i++) {
      const res = await request(gateway).post('/api/auth/login').send(account);
      expect(res.status).toBe(200);
    }
  });
});

describe('GET /me', () => {
  it('returns the signed-in user, identified by the gateway from the cookie', async () => {
    const { agent, user } = await registered();
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual(user);
  });

  it('answers 401 without a session', async () => {
    const res = await request(gateway).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('not_signed_in');
  });

  it('ignores a x-user-id header that does not come with the internal token', async () => {
    const { user } = await registered();
    const res = await request(authApp).get('/me').set('x-user-id', user.id);
    expect(res.status).toBe(401);
  });

  it('trusts x-user-id next to the internal token (a call from the gateway)', async () => {
    const { user } = await registered();
    const res = await request(authApp)
      .get('/me')
      .set('x-user-id', user.id)
      .set('x-internal-token', internalToken);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
  });
});

describe('POST /refresh', () => {
  it('replaces both cookies and keeps the user signed in', async () => {
    const { agent, res: registration } = await registered();
    const res = await agent.post('/api/auth/refresh');
    expect(res.status).toBe(200);
    expect(cookieValue(res, REFRESH_COOKIE)).toBeDefined();
    expect(cookieValue(res, REFRESH_COOKIE)).not.toBe(cookieValue(registration, REFRESH_COOKIE));
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  it('answers 401 without a refresh cookie', async () => {
    const res = await request(gateway).post('/api/auth/refresh');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('session_expired');
  });

  it('refuses a token used twice, but keeps the session of a tab that refreshed at the same time', async () => {
    const { agent, res: registration } = await registered();
    const first = cookieValue(registration, REFRESH_COOKIE)!;
    expect((await agent.post('/api/auth/refresh')).status).toBe(200);

    // A second tab sends the same, already replaced token a moment later
    const late = await request(gateway)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE}=${first}`);
    expect(late.status).toBe(401);
    // ...which must not sign out the first tab
    expect((await agent.post('/api/auth/refresh')).status).toBe(200);
  });

  it('revokes the whole session when an old token comes back later (a stolen cookie)', async () => {
    const { agent, user, res: registration } = await registered();
    const stolen = cookieValue(registration, REFRESH_COOKIE)!;
    expect((await agent.post('/api/auth/refresh')).status).toBe(200);
    // Move the replacement out of the window of concurrent refreshes
    await pool.query(
      `UPDATE auth.refresh_tokens SET revoked_at = now() - interval '1 minute'
       WHERE user_id = $1 AND revoked_at IS NOT NULL`,
      [user.id],
    );

    const thief = await request(gateway)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE}=${stolen}`);
    expect(thief.status).toBe(401);
    // The legitimate holder is signed out too: both have to sign in again
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
  });

  it('keeps the sessions of other devices independent', async () => {
    const { account, agent: laptop } = await registered();
    const phone = request.agent(gateway);
    expect((await phone.post('/api/auth/login').send(account)).status).toBe(200);
    expect((await phone.post('/api/auth/logout')).status).toBe(204);
    expect((await laptop.post('/api/auth/refresh')).status).toBe(200);
  });
});

describe('POST /logout', () => {
  it('clears the cookies and ends the session', async () => {
    const { agent, res: registration } = await registered();
    const refreshToken = cookieValue(registration, REFRESH_COOKIE)!;
    const res = await agent.post('/api/auth/logout');
    expect(res.status).toBe(204);
    expect(cookie(res, ACCESS_COOKIE)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(cookie(res, REFRESH_COOKIE)).toMatch(/Expires=Thu, 01 Jan 1970/);

    expect((await agent.get('/api/auth/me')).status).toBe(401);
    // Even a copy of the refresh token kept somewhere no longer works
    const replay = await request(gateway)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE}=${refreshToken}`);
    expect(replay.status).toBe(401);
  });

  it('succeeds without a session', async () => {
    expect((await request(gateway).post('/api/auth/logout')).status).toBe(204);
  });
});

describe('bearer transport (mobile)', () => {
  const bearer = [BEARER_TRANSPORT.header, BEARER_TRANSPORT.value] as const;

  it('returns tokens in the body and sets no cookie', async () => {
    const res = await request(gateway)
      .post('/api/auth/register')
      .set(...bearer)
      .send(newAccount());
    expect(res.status).toBe(201);
    expect(setCookies(res)).toEqual([]);
    const { tokens } = BearerAuthResponse.parse(res.body);
    expect(tokens.expiresIn).toBe(15 * 60);
  });

  it('signs in, calls the API with the bearer token, refreshes and signs out', async () => {
    const { account, user } = await registered();
    const login = await request(gateway)
      .post('/api/auth/login')
      .set(...bearer)
      .send(account);
    const { tokens } = BearerAuthResponse.parse(login.body);

    const me = await request(gateway)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokens.accessToken}`);
    expect(me.body.user.id).toBe(user.id);

    const refresh = await request(gateway)
      .post('/api/auth/refresh')
      .set(...bearer)
      .send({ refreshToken: tokens.refreshToken });
    const renewed = BearerAuthResponse.parse(refresh.body).tokens;
    expect(renewed.refreshToken).not.toBe(tokens.refreshToken);

    const logout = await request(gateway)
      .post('/api/auth/logout')
      .set(...bearer)
      .send({ refreshToken: renewed.refreshToken });
    expect(logout.status).toBe(204);
    const after = await request(gateway)
      .post('/api/auth/refresh')
      .set(...bearer)
      .send({ refreshToken: renewed.refreshToken });
    expect(after.status).toBe(401);
  });

  it('asks for the refresh token in the body', async () => {
    const res = await request(gateway)
      .post('/api/auth/refresh')
      .set(...bearer)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.error.fields.refreshToken).toBeDefined();
  });
});

describe('display names for other services', () => {
  function authUrl() {
    const { port } = authServer!.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  it('gives the names of the accounts asked for', async () => {
    const [lyra, thorin] = [await registered(), await registered()];
    const unknown = randomUUID();
    const names = await createUserDirectory(
      authUrl(),
      internalToken,
    )([lyra.user.id, thorin.user.id, lyra.user.id, unknown]);
    expect(names).toEqual(
      new Map([
        [lyra.user.id, lyra.user.displayName],
        [thorin.user.id, thorin.user.displayName],
      ]),
    );
  });

  it('only answers other services', async () => {
    const { user } = await registered();
    // Without the internal token: as if the route did not exist
    expect((await request(authApp).get(`/internal/users?ids=${user.id}`)).status).toBe(404);
    // Through the gateway: never forwarded
    expect((await request(gateway).get(`/api/auth/internal/users?ids=${user.id}`)).status).toBe(
      404,
    );
  });

  it('checks the ids', async () => {
    const res = await request(authApp)
      .get('/internal/users?ids=not-an-id')
      .set(INTERNAL_TOKEN_HEADER, internalToken);
    expect(res.status).toBe(400);
  });
});
