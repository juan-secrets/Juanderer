import cookieParser from 'cookie-parser';
import express, { type Express, type Request, type RequestHandler } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { ACCESS_COOKIE, verifyAccessToken } from '../lib/access-tokens';
import { errorBody, notFound } from '../lib/errors';
import { CLIENT_IP_HEADER, INTERNAL_TOKEN_HEADER, USER_ID_HEADER } from '../lib/identity';

export interface GatewayOptions {
  // Base URL of each service, by name: /api/<name>/* is forwarded there
  targets: Record<string, string>;
  jwtSecret: string;
  internalToken: string;
  // Proxies in front of the gateway whose X-Forwarded-For can be believed (see config.ts)
  trustProxy?: number;
}

function bearerToken(req: Request): string | undefined {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
}

// Replaces whatever identity headers the client sent with the ones the gateway can vouch for:
// the user its access token proves, and the IP it calls from. No valid token is not an error
// here: each service decides which routes need a user.
function identifyCaller(jwtSecret: string, internalToken: string): RequestHandler {
  return async (req, _res, next) => {
    delete req.headers[USER_ID_HEADER];
    req.headers[INTERNAL_TOKEN_HEADER] = internalToken;
    if (req.ip) req.headers[CLIENT_IP_HEADER] = req.ip;
    else delete req.headers[CLIENT_IP_HEADER];
    // The mobile app sends a bearer token, the web sends its cookie
    const token = bearerToken(req) ?? req.cookies?.[ACCESS_COOKIE];
    const userId = typeof token === 'string' ? await verifyAccessToken(token, jwtSecret) : null;
    if (userId) req.headers[USER_ID_HEADER] = userId;
    next();
  };
}

// Single entry point of the API: checks who is calling, then forwards to the right service
export function createGateway({
  targets,
  jwtSecret,
  internalToken,
  trustProxy = 0,
}: GatewayOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  // req.ip is then the caller's IP, not the proxy's, and a client cannot fake it
  app.set('trust proxy', trustProxy);

  // Answered by the gateway itself: lets the host (or docker compose) check the server is up
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // /internal routes are for calls between services, never for browsers or phones
  app.use('/api/:service/internal', (_req, res) => {
    res.status(404).json(errorBody('not_found', 'This route does not exist.'));
  });

  app.use('/api', cookieParser(), identifyCaller(jwtSecret, internalToken));

  // /api/auth/login is forwarded to the auth service as /login
  for (const [name, target] of Object.entries(targets)) {
    app.use(`/api/${name}`, createProxyMiddleware({ target }));
  }

  app.use(notFound);
  return app;
}
