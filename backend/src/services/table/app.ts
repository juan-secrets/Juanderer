import { type Express, Router } from 'express';
import type pg from 'pg';
import { createServiceApp } from '../../lib/service-app';

export interface TableAppOptions {
  pool: pg.Pool;
  internalToken: string;
}

// Live games: scenes copied from maps, tokens, fog, initiative, combat log
export function createApp({ pool, internalToken }: TableAppOptions): Express {
  const routes = Router();

  routes.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ service: 'table', database: 'connected' });
    } catch {
      res.json({ service: 'table', database: 'disconnected' });
    }
  });

  return createServiceApp(routes, { internalToken });
}
