import { type Express, type Request, Router } from 'express';
import {
  CreateMapInput,
  type GameMap,
  type MapList,
  MapListQuery,
  UpdateMapInput,
} from 'juanderer-shared';
import type pg from 'pg';
import { z } from 'zod';
import type { CampaignAccess } from '../../lib/campaign-access';
import { HttpError } from '../../lib/errors';
import { requireUserId } from '../../lib/identity';
import { requireInternal } from '../../lib/internal';
import { createServiceApp } from '../../lib/service-app';
import { parseBody } from '../../lib/validate';
import { createMap, deleteMap, findMap, listMaps, updateMap } from './store';

export interface MapsAppOptions {
  pool: pg.Pool;
  internalToken: string;
  // Who someone is in a campaign, from the campaigns service
  campaigns: CampaignAccess;
}

// Outsiders get the same answer as for an id that does not exist, so they cannot
// confirm that a campaign or a map exists
function campaignNotFound() {
  return new HttpError(
    404,
    'campaign_not_found',
    'This campaign does not exist, or you are not part of it.',
  );
}

function mapNotFound() {
  return new HttpError(404, 'map_not_found', 'This map does not exist, or you cannot see it.');
}

// Players see a map only through a scene, filtered (table service): the map itself shows
// what they must not see yet (gm layer, rooms under the fog...)
function notGm() {
  return new HttpError(403, 'not_gm', 'Only the GM of this campaign can do this.');
}

const uuid = z.uuid();

// Maps as the GM draws them: grid, background, layers, walls, doors
export function createApp({ pool, internalToken, campaigns }: MapsAppOptions): Express {
  // Passes when the signed-in user is the GM of the campaign
  async function requireGm(campaignId: string, userId: string): Promise<void> {
    const role = await campaigns(campaignId, userId);
    if (!role) throw campaignNotFound();
    if (role !== 'gm') throw notGm();
  }

  // The map of the URL, when the signed-in user is the GM of its campaign
  async function gmMap(req: Request): Promise<GameMap> {
    const userId = requireUserId(req);
    const id = req.params.id;
    if (typeof id !== 'string' || !uuid.safeParse(id).success) throw mapNotFound();
    const map = await findMap(pool, id);
    if (!map) throw mapNotFound();
    const role = await campaigns(map.campaignId, userId);
    if (!role) throw mapNotFound();
    if (role !== 'gm') throw notGm();
    return map;
  }

  const routes = Router();

  // For the table service, which copies a map when the GM starts a scene (see lib/maps.ts).
  // The table service checks that the GM asked for it.
  const internal = Router();
  internal.get('/maps/:id', async (req, res) => {
    const id = req.params.id;
    const map = uuid.safeParse(id).success ? await findMap(pool, id) : null;
    if (!map) throw mapNotFound();
    res.json(map);
  });
  routes.use('/internal', requireInternal(internalToken), internal);

  routes.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ service: 'maps', database: 'connected' });
    } catch {
      res.json({ service: 'maps', database: 'disconnected' });
    }
  });

  routes.get('/', async (req, res) => {
    const userId = requireUserId(req);
    const { campaignId } = parseBody(MapListQuery, req.query);
    await requireGm(campaignId, userId);
    res.json({ maps: await listMaps(pool, campaignId) } satisfies MapList);
  });

  routes.post('/', async (req, res) => {
    const userId = requireUserId(req);
    const input = parseBody(CreateMapInput, req.body);
    await requireGm(input.campaignId, userId);
    res.status(201).json(await createMap(pool, input));
  });

  routes.get('/:id', async (req, res) => {
    res.json(await gmMap(req));
  });

  routes.patch('/:id', async (req, res) => {
    const map = await gmMap(req);
    const changes = parseBody(UpdateMapInput, req.body);
    // Deleted between the check and the update
    const updated = await updateMap(pool, map.id, changes);
    if (!updated) throw mapNotFound();
    res.json(updated);
  });

  routes.delete('/:id', async (req, res) => {
    const map = await gmMap(req);
    await deleteMap(pool, map.id);
    res.status(204).end();
  });

  return createServiceApp(routes, { internalToken });
}
