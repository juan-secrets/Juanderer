import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { HttpError } from './errors';
import { INTERNAL_TOKEN_HEADER, sameSecret } from './identity';

// Guards a service's /internal routes: only other services, which know the internal token,
// may call them. The gateway never forwards /api/<service>/internal, so browsers and phones
// cannot reach them anyway; this also stops a caller that reaches the service directly.
export function requireInternal(internalToken: string): RequestHandler {
  return (req, _res, next) => {
    const token = req.get(INTERNAL_TOKEN_HEADER);
    // Answered like an unknown route: nothing tells an outsider these routes exist
    if (!token || !sameSecret(token, internalToken)) {
      next(new HttpError(404, 'not_found', 'This route does not exist.'));
      return;
    }
    next();
  };
}

// Calls another service's internal route. `null` when it answers 404; any other failure throws,
// so the calling route answers 500 instead of acting on missing data.
export async function internalGet<T extends z.ZodType>(
  url: string,
  internalToken: string,
  schema: T,
): Promise<z.infer<T> | null> {
  const res = await fetch(url, { headers: { [INTERNAL_TOKEN_HEADER]: internalToken } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return schema.parse(await res.json());
}
