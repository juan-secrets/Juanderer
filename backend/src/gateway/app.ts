import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Socket } from 'node:net';
import type { Duplex } from 'node:stream';
import cookieParser from 'cookie-parser';
import express, { type Express, type RequestHandler } from 'express';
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

// Services that hold WebSockets (Socket.IO): only the live game
const WEBSOCKET_SERVICES = new Set(['table']);

function bearerToken(req: IncomingMessage): string | undefined {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
}

// Replaces whatever identity headers the client sent with the ones the gateway can vouch for:
// the user its access token proves, and the IP it calls from. No valid token is not an error
// here: each service decides which routes need a user.
async function vouchFor(
  req: IncomingMessage,
  { cookieToken, ip }: { cookieToken: unknown; ip: string | undefined },
  { jwtSecret, internalToken }: Pick<GatewayOptions, 'jwtSecret' | 'internalToken'>,
): Promise<void> {
  delete req.headers[USER_ID_HEADER];
  req.headers[INTERNAL_TOKEN_HEADER] = internalToken;
  if (ip) req.headers[CLIENT_IP_HEADER] = ip;
  else delete req.headers[CLIENT_IP_HEADER];
  // The mobile app sends a bearer token, the web sends its cookie
  const token = bearerToken(req) ?? cookieToken;
  const userId = typeof token === 'string' ? await verifyAccessToken(token, jwtSecret) : null;
  if (userId) req.headers[USER_ID_HEADER] = userId;
}

function identifyCaller(jwtSecret: string, internalToken: string): RequestHandler {
  return async (req, _res, next) => {
    const caller = { cookieToken: req.cookies?.[ACCESS_COOKIE], ip: req.ip };
    await vouchFor(req, caller, { jwtSecret, internalToken });
    next();
  };
}

// One cookie of a Cookie header. The upgrade request of a WebSocket skips Express,
// so cookie-parser never sees it.
function cookieValue(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key !== name) continue;
    try {
      return decodeURIComponent(value.join('='));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function refuseUpgrade(socket: Duplex): void {
  socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
}

// Forwards the WebSockets of /api/<service>/* like the HTTP requests: same identity check,
// same prefix removed. A WebSocket opens with an "upgrade" request, which Express never
// sees, so it is handled on the HTTP server itself.
// The services get no client IP for a WebSocket: none of them needs it.
export function forwardWebSockets(server: HttpServer, options: GatewayOptions): void {
  const proxies = new Map(
    Object.entries(options.targets)
      .filter(([name]) => WEBSOCKET_SERVICES.has(name))
      .map(([name, target]) => [name, createProxyMiddleware({ target })]),
  );

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const match = /^\/api\/([^/?]+)(\/[^?]*)?(\?.*)?$/.exec(req.url ?? '');
    const proxy = match ? proxies.get(match[1]) : undefined;
    const path = match?.[2] ?? '/';
    if (!match || !proxy || isInternal(path)) {
      refuseUpgrade(socket);
      return;
    }
    const caller = {
      cookieToken: cookieValue(req.headers.cookie, ACCESS_COOKIE),
      ip: undefined,
    };
    vouchFor(req, caller, options)
      .then(() => {
        req.url = path + (match[3] ?? '');
        proxy.upgrade(req, socket as Socket, head);
      })
      .catch(() => socket.destroy());
  });
}

// /internal routes are for calls between services. Compared decoded and in lower case,
// as Express routes match /INTERNAL or /%69nternal too.
function isInternal(path: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(path).toLowerCase();
  } catch {
    return true;
  }
  return /^\/+internal(\/|$)/.test(decoded);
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
