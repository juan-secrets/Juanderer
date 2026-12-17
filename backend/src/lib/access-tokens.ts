import { jwtVerify, SignJWT } from 'jose';

// Short-lived proof of who the user is. Signed by the auth service, checked by the gateway.
// It cannot be revoked, so it only lives 15 minutes; the refresh token renews it.
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

// Names of the web session cookies, set by the auth service and read by the gateway
export const ACCESS_COOKIE = 'juanderer_access';
export const REFRESH_COOKIE = 'juanderer_refresh';
// The refresh cookie only travels to the auth service, never to the other services
export const REFRESH_COOKIE_PATH = '/api/auth';

const ISSUER = 'juanderer';

function key(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export function signAccessToken(userId: string, secret: string): Promise<string> {
  return new SignJWT()
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(key(secret));
}

// User id of a valid access token; null when it is forged, expired or not a token at all
export async function verifyAccessToken(token: string, secret: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      algorithms: ['HS256'],
    });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
