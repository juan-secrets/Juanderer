import { type Express, Router } from 'express';
import type pg from 'pg';
import { HttpError } from '../../lib/errors';
import { createServiceApp } from '../../lib/service-app';
import { categories, findCategory } from './categories';
import { countEntries, getEntry, latestImport, listEntries } from './store';

export interface SrdAppOptions {
  pool: pg.Pool;
  internalToken: string;
}

// Read-only SRD reference data, filled by `npm run setup` / `npm run srd:import`
export function createApp({ pool, internalToken }: SrdAppOptions): Express {
  const routes = Router();

  // Which SRD version is in the database, and when it was imported
  routes.get('/version', async (_req, res) => {
    const current = await latestImport(pool);
    if (!current)
      throw new HttpError(404, 'not_imported', 'SRD not imported yet: run `npm run setup`');
    res.json(current);
  });

  // Every category with the number of entries stored in the database
  routes.get('/categories', async (_req, res) => {
    const counts = await countEntries(pool);
    res.json(categories.map(({ name, label }) => ({ name, label, count: counts[name] ?? 0 })));
  });

  routes.get('/:category', async (req, res) => {
    if (!findCategory(req.params.category)) {
      throw new HttpError(404, 'unknown_category', 'Unknown SRD category.');
    }
    res.json(await listEntries(pool, req.params.category));
  });

  routes.get('/:category/:slug', async (req, res) => {
    const entry = await getEntry(pool, req.params.category, req.params.slug);
    if (!entry) throw new HttpError(404, 'not_found', 'SRD entry not found.');
    res.json(entry);
  });

  return createServiceApp(routes, { internalToken });
}
