import { timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { HttpError } from './errors';

// Headers the gateway sets on every request it forwards. Services never read the access
// token themselves: they trust x-user-id, but only next to a valid internal token, which
// proves the request went through the gateway (or comes from another service).
export const USER_ID_HEADER = 'x-user-id';
export const INTERNAL_TOKEN_HEADER = 'x-internal-token';

// Constant-time comparison, so the answer time does not leak how much of a secret matched
export function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// Sets req.userId when the gateway vouches for the user
export function identify(internalToken: string): RequestHandler {
  return (req, _res, next) => {
    const token = req.get(INTERNAL_TOKEN_HEADER);
    req.userId = token && sameSecret(token, internalToken) ? req.get(USER_ID_HEADER) : undefined;
    next();
  };
}

// For routes that need a signed-in user: their id, or a 401 the frontend answers by refreshing
export function requireUserId(req: Request): string {
  if (!req.userId) throw new HttpError(401, 'not_signed_in', 'Sign in to continue.');
  return req.userId;
}
