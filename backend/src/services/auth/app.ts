import type { Express } from 'express';
import { createServiceApp } from '../../lib/service-app';
import { type AuthRoutesOptions, authRoutes } from './routes';

export interface AuthAppOptions extends AuthRoutesOptions {
  internalToken: string;
}

// Accounts and sessions: register, login, refresh, logout, and who is signed in (GET /me)
export function createApp(options: AuthAppOptions): Express {
  return createServiceApp(authRoutes(options), { internalToken: options.internalToken });
}
