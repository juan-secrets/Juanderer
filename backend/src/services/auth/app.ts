import { type Express, Router } from 'express';
import { requireInternal } from '../../lib/internal';
import { createServiceApp } from '../../lib/service-app';
import { internalRoutes } from './internal';
import { type AuthRoutesOptions, authRoutes } from './routes';

export interface AuthAppOptions extends AuthRoutesOptions {
  internalToken: string;
}

// Accounts and sessions: register, login, refresh, logout, and who is signed in (GET /me).
// Other services also ask it for display names (/internal/users).
export function createApp(options: AuthAppOptions): Express {
  const routes = Router();
  routes.use('/internal', requireInternal(options.internalToken), internalRoutes(options.pool));
  routes.use(authRoutes(options));
  return createServiceApp(routes, { internalToken: options.internalToken });
}
