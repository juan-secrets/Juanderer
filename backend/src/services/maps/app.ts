import { type Express, Router } from 'express';
import type pg from 'pg';
import { createServiceApp } from '../../lib/service-app';

export interface MapsAppOptions {
  pool: pg.Pool;
  internalToken: string;
}

// Maps as the GM draws them: grid, background, layers, walls, doors
export function createApp({ pool, internalToken }: MapsAppOptions): Express {
  const routes = Router();

  routes.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ service: 'maps', database: 'connected' });
    } catch {
      res.json({ service: 'maps', database: 'disconnected' });
    }
  });

  return createServiceApp(routes, { internalToken });
}
