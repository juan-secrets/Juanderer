import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, signAccessToken } from '../lib/access-tokens';
import { createGateway } from './app';

const jwtSecret = 'test-jwt-secret';
const internalToken = 'test-internal-token';
const userId = '00000000-0000-4000-8000-000000000001';

// Stands in for a service: answers with the path and identity headers it received
let upstream: Server;
let gateway: ReturnType<typeof createGateway>;

beforeAll(async () => {
  const echo = express();
  echo.use((req, res) => {
    res.json({
      path: req.url,
      userId: req.get('x-user-id') ?? null,
      internalToken: req.get('x-internal-token') ?? null,
    });
  });
  upstream = await new Promise<Server>((resolve) => {
    const server = echo.listen(0, '127.0.0.1', () => resolve(server));
  });
  const { port } = upstream.address() as AddressInfo;
  gateway = createGateway({
    targets: { echo: `http://127.0.0.1:${port}` },
    jwtSecret,
    internalToken,
  });
});

afterAll(() => {
  upstream.close();
});

describe('gateway', () => {
  it('forwards /api/<service>/* to the service without the prefix', async () => {
    const res = await request(gateway).get('/api/echo/campaigns/12');
    expect(res.status).toBe(200);
    expect(res.body.path).toBe('/campaigns/12');
  });

  it('always adds the internal token, so services know the gateway sent the request', async () => {
    const res = await request(gateway).get('/api/echo/x');
    expect(res.body.internalToken).toBe(internalToken);
  });

  it('identifies the user from the access cookie (web)', async () => {
    const token = await signAccessToken(userId, jwtSecret);
    const res = await request(gateway)
      .get('/api/echo/x')
      .set('Cookie', `${ACCESS_COOKIE}=${token}`);
    expect(res.body.userId).toBe(userId);
  });

  it('identifies the user from a bearer token (mobile)', async () => {
    const token = await signAccessToken(userId, jwtSecret);
    const res = await request(gateway).get('/api/echo/x').set('Authorization', `Bearer ${token}`);
    expect(res.body.userId).toBe(userId);
  });

  it('drops a x-user-id header sent by the client', async () => {
    const res = await request(gateway).get('/api/echo/x').set('x-user-id', userId);
    expect(res.body.userId).toBeNull();
  });

  it('replaces a x-user-id header sent by the client with the real user', async () => {
    const token = await signAccessToken(userId, jwtSecret);
    const res = await request(gateway)
      .get('/api/echo/x')
      .set('Authorization', `Bearer ${token}`)
      .set('x-user-id', '00000000-0000-4000-8000-000000000666');
    expect(res.body.userId).toBe(userId);
  });

  it('replaces an internal token sent by the client', async () => {
    const res = await request(gateway).get('/api/echo/x').set('x-internal-token', 'guess');
    expect(res.body.internalToken).toBe(internalToken);
  });

  it('ignores a token signed with another secret', async () => {
    const forged = await signAccessToken(userId, 'not-the-secret');
    const res = await request(gateway).get('/api/echo/x').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(200);
    expect(res.body.userId).toBeNull();
  });

  it('ignores a malformed token', async () => {
    const res = await request(gateway).get('/api/echo/x').set('Cookie', `${ACCESS_COOKIE}=nope`);
    expect(res.body.userId).toBeNull();
  });

  it('never forwards /internal routes', async () => {
    const res = await request(gateway).post('/api/echo/internal/rolls');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });

  it('answers its health check without calling any service', async () => {
    const res = await request(gateway).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('answers unknown services with a JSON 404', async () => {
    const res = await request(gateway).get('/api/nothing/here');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
