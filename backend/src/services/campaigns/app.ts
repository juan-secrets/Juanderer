import { type Express, type Request, Router } from 'express';
import {
  type Campaign,
  type CampaignList,
  type CampaignRole,
  CreateCampaignInput,
} from 'juanderer-shared';
import type pg from 'pg';
import { z } from 'zod';
import { HttpError } from '../../lib/errors';
import { requireUserId } from '../../lib/identity';
import { createServiceApp } from '../../lib/service-app';
import type { UserDirectory } from '../../lib/users';
import { parseBody } from '../../lib/validate';
import {
  type CampaignRow,
  createCampaign,
  findCampaign,
  findRole,
  listCampaigns,
  listMembers,
} from './store';

export interface CampaignsAppOptions {
  pool: pg.Pool;
  internalToken: string;
  // Display names of the members, from the auth service
  users: UserDirectory;
}

// Shown when someone outside the campaign asks for it: the same answer as for an id that does
// not exist, so ids of other people's campaigns cannot be confirmed
function campaignNotFound() {
  return new HttpError(
    404,
    'campaign_not_found',
    'This campaign does not exist, or you are not part of it.',
  );
}

const uuid = z.uuid();

// An id from the URL. Anything else cannot be a campaign (and would be refused by PostgreSQL).
function idParam(value: string | string[] | undefined): string {
  if (typeof value !== 'string' || !uuid.safeParse(value).success) throw campaignNotFound();
  return value;
}

// Campaigns, their members and their join codes
export function createApp({ pool, internalToken, users }: CampaignsAppOptions): Express {
  // The signed-in user's role in the campaign of the URL; 404 if they are not in it
  async function memberOf(req: Request): Promise<{ campaign: CampaignRow; role: CampaignRole }> {
    const userId = requireUserId(req);
    const id = idParam(req.params.id);
    const [campaign, role] = await Promise.all([
      findCampaign(pool, id),
      findRole(pool, id, userId),
    ]);
    if (!campaign || !role) throw campaignNotFound();
    return { campaign, role };
  }

  // The campaign as `role` sees it
  async function view(campaign: CampaignRow, role: CampaignRole): Promise<Campaign> {
    const members = await listMembers(pool, campaign.id);
    const names = await users(members.map((member) => member.userId));
    return {
      id: campaign.id,
      name: campaign.name,
      role,
      players: members.filter((member) => member.role === 'player').length,
      createdAt: campaign.createdAt,
      joinCode: role === 'gm' ? campaign.joinCode : null,
      members: members.map((member) => ({
        ...member,
        // The account was deleted: its place in the campaign stays until the GM removes it
        displayName: names.get(member.userId) ?? 'Former member',
      })),
    };
  }

  const routes = Router();

  routes.get('/', async (req, res) => {
    const campaigns = await listCampaigns(pool, requireUserId(req));
    res.json({ campaigns } satisfies CampaignList);
  });

  routes.post('/', async (req, res) => {
    const gmId = requireUserId(req);
    const { name } = parseBody(CreateCampaignInput, req.body);
    const campaign = await createCampaign(pool, { name, gmId });
    res.status(201).json(await view(campaign, 'gm'));
  });

  routes.get('/:id', async (req, res) => {
    const { campaign, role } = await memberOf(req);
    res.json(await view(campaign, role));
  });

  return createServiceApp(routes, { internalToken });
}
