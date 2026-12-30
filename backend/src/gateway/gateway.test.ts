import http, { type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, signAccessToken } from '../lib/access-tokens';
import { createGateway, forwardWebSockets } from './app';

const jwtSecret = 'test-jwt-secret';
const internalToken = 'test-internal-token';
const userId = '00000000-0000-4000-8000-000000000001';

// Stands in for a service: answers with the path and identity headers it received
let upstream: Server;
let upstreamUrl: string;
let gateway: ReturnType<typeof createGateway>;

beforeAll(async () => {
  const echo = express();
  echo.use((req, res) => {
    res.json({
      path: req.url,
      userId: req.get('x-user-id') ?? null,
      internalToken: req.get('x-internal-token') ?? null,
      clientIp: req.get('x-client-ip') ?? null,
    });
  });
  upstream = await new Promise<Server>((resolve) => {
    const server = echo.listen(0, '127.0.0.1', () => resolve(server));
  });
  const { port } = upstream.address() as AddressInfo;
  upstreamUrl = `http://127.0.0.1:${port}`;
  gateway = createGateway({
    targets: { echo: upstreamUrl },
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

  it("passes the caller's IP to the service", async () => {
    const res = await request(gateway).get('/api/echo/x');
    expect(res.body.clientIp).toMatch(/127\.0\.0\.1$/);
  });

  it('ignores a client IP sent by the client when no proxy is trusted', async () => {
    const res = await request(gateway)
      .get('/api/echo/x')
      .set('x-client-ip', '198.51.100.1')
      .set('X-Forwarded-For', '198.51.100.2');
    expect(res.body.clientIp).toMatch(/127\.0\.0\.1$/);
  });

  it('reads the client IP that the trusted proxy added', async () => {
    const behindProxy = createGateway({
      targets: { echo: upstreamUrl },
      jwtSecret,
      internalToken,
      trustProxy: 1,
    });
    // The client wrote the first address, the proxy added the last one
    const res = await request(behindProxy)
      .get('/api/echo/x')
      .set('X-Forwarded-For', '198.51.100.1, 203.0.113.9');
    expect(res.body.clientIp).toBe('203.0.113.9');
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

describe('gateway WebSockets', () => {
  // Stands in for the table service: accepts the upgrade and sends back, as response headers,
  // the path and identity headers it received
  let table: Server;
  let running: Server;
  let port: number;

  beforeAll(async () => {
    table = http.createServer();
    table.on('upgrade', (req, socket) => {
      socket.end(
        'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
          `x-seen-path: ${req.url}\r\n` +
          `x-seen-user: ${req.headers['x-user-id'] ?? 'none'}\r\n` +
          `x-seen-token: ${req.headers['x-internal-token'] ?? 'none'}\r\n\r\n`,
      );
    });
    await new Promise<void>((resolve) => table.listen(0, '127.0.0.1', resolve));
    const options = {
      targets: {
        table: `http://127.0.0.1:${(table.address() as AddressInfo).port}`,
        echo: upstreamUrl,
      },
      jwtSecret,
      internalToken,
    };
    running = await new Promise<Server>((resolve) => {
      const server = createGateway(options).listen(0, '127.0.0.1', () => resolve(server));
    });
    forwardWebSockets(running, options);
    port = (running.address() as AddressInfo).port;
  });

  afterAll(() => {
    running.close();
    table.close();
  });

  // Opens a WebSocket through the gateway: 101 when it reaches the service
  function open(path: string, headers: Record<string, string> = {}) {
    return new Promise<{ status: number; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
      const req = http.request({
        host: '127.0.0.1',
        port,
        path,
        headers: { Connection: 'Upgrade', Upgrade: 'websocket', ...headers },
      });
      req.on('upgrade', (res, socket) => {
        socket.destroy();
        resolve({ status: 101, headers: res.headers });
      });
      req.on('response', (res) => {
        res.resume();
        resolve({ status: res.statusCode ?? 0, headers: res.headers });
      });
      req.on('error', reject);
      req.end();
    });
  }

  it('forwards /api/table/* to the table service without the prefix', async () => {
    const res = await open('/api/table/socket.io/?EIO=4&transport=websocket');
    expect(res.status).toBe(101);
    expect(res.headers['x-seen-path']).toBe('/socket.io/?EIO=4&transport=websocket');
    expect(res.headers['x-seen-token']).toBe(internalToken);
  });

  it('identifies the user from the access cookie (web)', async () => {
    const token = await signAccessToken(userId, jwtSecret);
    const res = await open('/api/table/socket.io/', {
      Cookie: `theme=dark; ${ACCESS_COOKIE}=${token}`,
    });
    expect(res.headers['x-seen-user']).toBe(userId);
  });

  it('identifies the user from a bearer token (mobile)', async () => {
    const token = await signAccessToken(userId, jwtSecret);
    const res = await open('/api/table/socket.io/', { Authorization: `Bearer ${token}` });
    expect(res.headers['x-seen-user']).toBe(userId);
  });

  it('replaces the identity headers sent by the client', async () => {
    const res = await open('/api/table/socket.io/', {
      'x-user-id': userId,
      'x-internal-token': 'guess',
    });
    expect(res.headers['x-seen-user']).toBe('none');
    expect(res.headers['x-seen-token']).toBe(internalToken);
  });

  it('ignores a forged token', async () => {
    const forged = await signAccessToken(userId, 'not-the-secret');
    const res = await open('/api/table/socket.io/', { Cookie: `${ACCESS_COOKIE}=${forged}` });
    expect(res.headers['x-seen-user']).toBe('none');
  });

  it('refuses the services that hold no WebSockets', async () => {
    expect((await open('/api/echo/socket.io/')).status).toBe(404);
    expect((await open('/api/nothing/socket.io/')).status).toBe(404);
    expect((await open('/elsewhere')).status).toBe(404);
  });

  it('never forwards /internal routes, however they are written', async () => {
    for (const path of ['/internal', '/internal/x', '/INTERNAL/x', '/%69nternal/x', '//internal']) {
      expect((await open(`/api/table${path}`)).status).toBe(404);
    }
  });
});
