import { Router } from 'express';
import type pg from 'pg';
import { z } from 'zod';
import { MAX_USER_IDS, type UserNames } from '../../lib/users';
import { parseBody } from '../../lib/validate';
import { findDisplayNames } from './users';

// "?ids=a,b,c": the user ids, comma separated
const UserNamesQuery = z.object({
  ids: z
    .string()
    .transform((ids) => ids.split(',').filter(Boolean))
    .pipe(z.array(z.uuid()).min(1).max(MAX_USER_IDS)),
});

// Routes for the other services only (mounted behind requireInternal)
export function internalRoutes(pool: pg.Pool): Router {
  const router = Router();

  // Names to show next to user ids: campaign members, who rolled...
  router.get('/users', async (req, res) => {
    const { ids } = parseBody(UserNamesQuery, req.query);
    res.json({ users: await findDisplayNames(pool, ids) } satisfies UserNames);
  });

  return router;
}
