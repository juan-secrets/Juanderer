import cookieParser from 'cookie-parser';
import { type CookieOptions, type Request, type Response, Router } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import {
  type AuthResponse,
  BEARER_TRANSPORT,
  type BearerAuthResponse,
  LoginInput,
  RefreshInput,
  RegisterInput,
  type User,
} from 'juanderer-shared';
import type pg from 'pg';
import {
  ACCESS_COOKIE,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
  signAccessToken,
} from '../../lib/access-tokens';
import { HttpError } from '../../lib/errors';
import { requireUserId } from '../../lib/identity';
import { parseBody } from '../../lib/validate';
import { hashPassword, verifyPassword } from './passwords';
import {
  issueRefreshToken,
  REFRESH_TOKEN_TTL_DAYS,
  revokeSession,
  rotateRefreshToken,
} from './refresh-tokens';
import { findUserByEmail, findUserById, insertUser } from './users';

export interface AuthRoutesOptions {
  pool: pg.Pool;
  jwtSecret: string;
  // true in production: cookies are then only sent over HTTPS
  secureCookies: boolean;
}

// Failed sign-ins allowed per email in a window; a success does not count
const LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MINUTES = 15;

// Sign-ins and registrations allowed per IP in a window, successful or not: each one costs a
// password hash. High enough for a classroom sharing one network.
const IP_REQUESTS = 100;
const IP_WINDOW_MINUTES = 15;

// The mobile app asks for its tokens in the body; the web gets HttpOnly cookies
function wantsBearer(req: Request): boolean {
  return req.get(BEARER_TRANSPORT.header) === BEARER_TRANSPORT.value;
}

export function authRoutes({ pool, jwtSecret, secureCookies }: AuthRoutesOptions): Router {
  const router = Router();
  router.use(cookieParser());

  // HttpOnly: page scripts cannot read them, so an XSS cannot steal the session.
  // SameSite=Lax: other sites cannot make the browser send them with a POST (CSRF).
  function cookie(path: string, maxAgeSeconds: number): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookies,
      path,
      maxAge: maxAgeSeconds * 1000,
    };
  }
  const accessCookie = cookie('/', ACCESS_TOKEN_TTL_SECONDS);
  const refreshCookie = cookie(REFRESH_COOKIE_PATH, REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60);

  // Answers with the user, and hands over the session as cookies or as tokens
  async function sendSession(
    req: Request,
    res: Response,
    status: number,
    user: User,
    refreshToken: string,
  ) {
    const accessToken = await signAccessToken(user.id, jwtSecret);
    if (wantsBearer(req)) {
      const tokens = { accessToken, refreshToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
      res.status(status).json({ user, tokens } satisfies BearerAuthResponse);
      return;
    }
    res.cookie(ACCESS_COOKIE, accessToken, accessCookie);
    res.cookie(REFRESH_COOKIE, refreshToken, refreshCookie);
    res.status(status).json({ user } satisfies AuthResponse);
  }

  // The refresh token comes from the body on mobile, from its cookie on the web
  function presentedRefreshToken(req: Request): string | undefined {
    if (wantsBearer(req)) return parseBody(RefreshInput, req.body).refreshToken;
    const token: unknown = req.cookies?.[REFRESH_COOKIE];
    return typeof token === 'string' && token ? token : undefined;
  }

  // Counted per IP, so sending many emails (or creating many accounts) does not get around the
  // email limit and cannot keep the server busy hashing passwords
  const ipLimiter = rateLimit({
    windowMs: IP_WINDOW_MINUTES * 60 * 1000,
    limit: IP_REQUESTS,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // The IP comes from the gateway (req.clientIp), not from X-Forwarded-For or req.ip
    validate: { xForwardedForHeader: false },
    // IPv6 addresses are grouped by /56 network: one home connection gets a whole block of them
    keyGenerator: (req) => ipKeyGenerator(req.clientIp ?? ''),
    handler: (_req, _res, next) => {
      const message = `Too many attempts from your network. Wait ${IP_WINDOW_MINUTES} minutes, then try again.`;
      next(new HttpError(429, 'too_many_requests', message));
    },
  });

  router.post('/register', ipLimiter, async (req, res) => {
    const input = parseBody(RegisterInput, req.body);
    const user = await insertUser(pool, {
      email: input.email,
      displayName: input.displayName,
      passwordHash: await hashPassword(input.password),
    });
    if (!user) {
      const message = 'An account already uses this email. Sign in instead?';
      throw new HttpError(409, 'email_taken', message, { email: message });
    }
    await sendSession(req, res, 201, user, await issueRefreshToken(pool, user.id));
  });

  // Counted per email, so guessing one account's password is slow whatever the attacker's IP
  const loginLimiter = rateLimit({
    windowMs: LOGIN_WINDOW_MINUTES * 60 * 1000,
    limit: LOGIN_ATTEMPTS,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Behind a proxy (nginx, Render) requests carry X-Forwarded-For. The library warns about it
    // because it would count per IP; this limiter counts per email, so the IP does not matter.
    validate: { xForwardedForHeader: false },
    // A body without a text email gets a 400 before any password check. Counting those would
    // put them all in one bucket, which anyone could fill to block the others.
    skip: (req) => typeof req.body?.email !== 'string',
    keyGenerator: (req) => (req.body.email as string).trim().toLowerCase(),
    handler: (_req, _res, next) => {
      const message = `Too many failed attempts for this email. Wait ${LOGIN_WINDOW_MINUTES} minutes, then try again.`;
      next(new HttpError(429, 'too_many_attempts', message));
    },
  });

  router.post('/login', ipLimiter, loginLimiter, async (req, res) => {
    const input = parseBody(LoginInput, req.body);
    const account = await findUserByEmail(pool, input.email);
    const valid = await verifyPassword(account?.passwordHash ?? null, input.password);
    // Same answer for an unknown email and a wrong password: it must not reveal accounts
    if (!account || !valid)
      throw new HttpError(401, 'invalid_credentials', 'Wrong email or password.');
    await sendSession(req, res, 200, account.user, await issueRefreshToken(pool, account.user.id));
  });

  // Renews an expired access token. Cookies are left alone on failure: another tab may have
  // just renewed them, and clearing them would sign that tab out too.
  router.post('/refresh', async (req, res) => {
    const token = presentedRefreshToken(req);
    const rotated = token ? await rotateRefreshToken(pool, token) : null;
    const user = rotated && (await findUserById(pool, rotated.userId));
    if (!rotated || !user) {
      throw new HttpError(401, 'session_expired', 'Your session has ended. Sign in again.');
    }
    await sendSession(req, res, 200, user, rotated.refreshToken);
  });

  router.post('/logout', async (req, res) => {
    const token = presentedRefreshToken(req);
    if (token) await revokeSession(pool, token);
    if (!wantsBearer(req)) {
      res.clearCookie(ACCESS_COOKIE, { ...accessCookie, maxAge: undefined });
      res.clearCookie(REFRESH_COOKIE, { ...refreshCookie, maxAge: undefined });
    }
    res.status(204).end();
  });

  router.get('/me', async (req, res) => {
    const user = await findUserById(pool, requireUserId(req));
    // The account was deleted while its access token was still valid
    if (!user) throw new HttpError(401, 'not_signed_in', 'Sign in to continue.');
    res.json({ user } satisfies AuthResponse);
  });

  return router;
}
