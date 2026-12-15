import cookieParser from 'cookie-parser';
import express, { type Express, type Request, type RequestHandler } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { ACCESS_COOKIE, verifyAccessToken } from '../lib/access-tokens';
import { errorBody, notFound } from '../lib/errors';
import { INTERNAL_TOKEN_HEADER, USER_ID_HEADER } from '../lib/identity';

export interface GatewayOptions {
  // Base URL of each service, by name: /api/<name>/* is forwarded there
  targets: Record<string, string>;
  jwtSecret: string;
  internalToken: string;
}

function bearerToken(req: Request): string | undefined {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
}

// Replaces whatever identity headers the client sent with the ones its access token proves.
// No valid token is not an error here: each service decides which routes need a user.
function identifyUser(jwtSecret: string, internalToken: string): RequestHandler {
  return async (req, _res, next) => {
    delete req.headers[USER_ID_HEADER];
    req.headers[INTERNAL_TOKEN_HEADER] = internalToken;
    // The mobile app sends a bearer token, the web sends its cookie
    const token = bearerToken(req) ?? req.cookies?.[ACCESS_COOKIE];
    const userId = typeof token === 'string' ? await verifyAccessToken(token, jwtSecret) : null;
    if (userId) req.headers[USER_ID_HEADER] = userId;
    next();
  };
}

// Single entry point of the API: checks who is calling, then forwards to the right service
export function createGateway({ targets, jwtSecret, internalToken }: GatewayOptions): Express {
  const app = express();
  app.disable('x-powered-by');

  // Answered by the gateway itself: lets the host (or docker compose) check the server is up
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // /internal routes are for calls between services, never for browsers or phones
  app.use('/api/:service/internal', (_req, res) => {
    res.status(404).json(errorBody('not_found', 'This route does not exist.'));
  });

  app.use('/api', cookieParser(), identifyUser(jwtSecret, internalToken));

  // /api/auth/login is forwarded to the auth service as /login
  for (const [name, target] of Object.entries(targets)) {
    app.use(`/api/${name}`, createProxyMiddleware({ target }));
  }

  app.use(notFound);
  return app;
}
