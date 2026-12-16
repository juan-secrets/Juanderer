import { timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { HttpError } from './errors';

// Headers the gateway sets on every request it forwards. Services never read the access
// token themselves: they trust x-user-id, but only next to a valid internal token, which
// proves the request went through the gateway (or comes from another service).
export const USER_ID_HEADER = 'x-user-id';
export const INTERNAL_TOKEN_HEADER = 'x-internal-token';
// IP of the caller, as the gateway saw it: services are behind the gateway, so their own
// req.ip is always the gateway's
export const CLIENT_IP_HEADER = 'x-client-ip';

// Constant-time comparison, so the answer time does not leak how much of a secret matched
export function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// Sets req.userId and req.clientIp from the headers the gateway vouches for
export function identify(internalToken: string): RequestHandler {
  return (req, _res, next) => {
    const token = req.get(INTERNAL_TOKEN_HEADER);
    const trusted = Boolean(token && sameSecret(token, internalToken));
    req.userId = trusted ? req.get(USER_ID_HEADER) : undefined;
    // Without the gateway's word, the caller is whoever opened the connection
    req.clientIp = (trusted && req.get(CLIENT_IP_HEADER)) || req.ip;
    next();
  };
}

// For routes that need a signed-in user: their id, or a 401 the frontend answers by refreshing
export function requireUserId(req: Request): string {
  if (!req.userId) throw new HttpError(401, 'not_signed_in', 'Sign in to continue.');
  return req.userId;
}
