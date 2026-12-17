import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CLIENT_IP_HEADER, identify, INTERNAL_TOKEN_HEADER, USER_ID_HEADER } from './identity';

const internalToken = 'test-internal-token';
const userId = '00000000-0000-4000-8000-000000000001';

// A service that answers with what identify() decided
const service = express();
service.use(identify(internalToken));
service.get('/', (req, res) => {
  res.json({ userId: req.userId ?? null, clientIp: req.clientIp ?? null });
});

describe('identify', () => {
  it('trusts the user and the IP that come with the internal token', async () => {
    const res = await request(service)
      .get('/')
      .set(INTERNAL_TOKEN_HEADER, internalToken)
      .set(USER_ID_HEADER, userId)
      .set(CLIENT_IP_HEADER, '203.0.113.9');
    expect(res.body).toEqual({ userId, clientIp: '203.0.113.9' });
  });

  it('ignores them without the internal token, and uses the connection IP', async () => {
    const res = await request(service)
      .get('/')
      .set(INTERNAL_TOKEN_HEADER, 'guessed-token')
      .set(USER_ID_HEADER, userId)
      .set(CLIENT_IP_HEADER, '203.0.113.9');
    expect(res.body.userId).toBeNull();
    expect(res.body.clientIp).toMatch(/127\.0\.0\.1$/);
  });

  it('uses the connection IP when another service calls without forwarding one', async () => {
    const res = await request(service).get('/').set(INTERNAL_TOKEN_HEADER, internalToken);
    expect(res.body.clientIp).toMatch(/127\.0\.0\.1$/);
  });
});
