import { type Express, type Request, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  type Campaign,
  type CampaignList,
  type CampaignRole,
  CreateCampaignInput,
  JoinCampaignInput,
  RenameCampaignInput,
} from 'juanderer-shared';
import type pg from 'pg';
import { z } from 'zod';
import { HttpError } from '../../lib/errors';
import { requireUserId } from '../../lib/identity';
import { requireInternal } from '../../lib/internal';
import { createServiceApp } from '../../lib/service-app';
import type { UserDirectory } from '../../lib/users';
import { parseBody } from '../../lib/validate';
import {
  addPlayer,
  type CampaignRow,
  createCampaign,
  deleteCampaign,
  findCampaign,
  findCampaignByCode,
  findRole,
  listCampaigns,
  listMembers,
  removePlayer,
  renameCampaign,
  replaceJoinCode,
} from './store';

export interface CampaignsAppOptions {
  pool: pg.Pool;
  internalToken: string;
  // Display names of the members, from the auth service
  users: UserDirectory;
}

// Wrong codes allowed per user in a window, before 429. A success does not count.
const JOIN_ATTEMPTS = 10;
const JOIN_WINDOW_MINUTES = 15;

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

  async function gmOf(req: Request): Promise<CampaignRow> {
    const { campaign, role } = await memberOf(req);
    if (role !== 'gm') {
      throw new HttpError(403, 'not_gm', 'Only the GM of this campaign can do this.');
    }
    return campaign;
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

  // For the other services: who is someone in a campaign? (see lib/campaign-access.ts)
  const internal = Router();
  internal.get('/:id/members/:userId', async (req, res) => {
    const id = idParam(req.params.id);
    const userId = idParam(req.params.userId);
    const role = await findRole(pool, id, userId);
    if (!role) throw new HttpError(404, 'not_member', 'Not in this campaign.');
    res.json({ role });
  });
  routes.use('/internal', requireInternal(internalToken), internal);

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

  // Counted per user, so codes cannot be tried one after the other. Guessing one of about
  // 887 million codes is hopeless anyway; this keeps it that way.
  const joinLimiter = rateLimit({
    windowMs: JOIN_WINDOW_MINUTES * 60 * 1000,
    limit: JOIN_ATTEMPTS,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    // Signed out: answered 401 by the route, nothing to count
    skip: (req) => !req.userId,
    keyGenerator: (req) => req.userId!,
    handler: (_req, _res, next) => {
      const message = `Too many wrong codes. Wait ${JOIN_WINDOW_MINUTES} minutes, then try again.`;
      next(new HttpError(429, 'too_many_attempts', message));
    },
  });

  // A player types the code their GM shows. 201: joined; 200: already in the campaign.
  routes.post('/join', joinLimiter, async (req, res) => {
    const userId = requireUserId(req);
    const { code } = parseBody(JoinCampaignInput, req.body);
    const campaign = await findCampaignByCode(pool, code);
    if (!campaign) {
      const message = 'No campaign uses this code. Check it with your GM.';
      throw new HttpError(404, 'unknown_code', message, { code: message });
    }
    const joined = await addPlayer(pool, campaign.id, userId);
    const role = (await findRole(pool, campaign.id, userId)) ?? 'player';
    res.status(joined ? 201 : 200).json(await view(campaign, role));
  });

  routes.get('/:id', async (req, res) => {
    const { campaign, role } = await memberOf(req);
    res.json(await view(campaign, role));
  });

  routes.patch('/:id', async (req, res) => {
    const campaign = await gmOf(req);
    const { name } = parseBody(RenameCampaignInput, req.body);
    await renameCampaign(pool, campaign.id, name);
    res.json(await view({ ...campaign, name }, 'gm'));
  });

  routes.delete('/:id', async (req, res) => {
    const campaign = await gmOf(req);
    await deleteCampaign(pool, campaign.id);
    res.status(204).end();
  });

  // A new code, for example after it was shown to the wrong people: the old one stops working
  routes.post('/:id/join-code', async (req, res) => {
    const campaign = await gmOf(req);
    await replaceJoinCode(pool, campaign.id);
    res.json(await view((await findCampaign(pool, campaign.id))!, 'gm'));
  });

  // The GM removes a player, or a player leaves
  routes.delete('/:id/members/:userId', async (req, res) => {
    const { campaign, role } = await memberOf(req);
    const target = idParam(req.params.userId);
    const leaving = target === req.userId;
    if (leaving && role === 'gm') {
      throw new HttpError(
        400,
        'gm_cannot_leave',
        'The GM cannot leave their campaign: delete it instead.',
      );
    }
    if (!leaving && role !== 'gm') {
      throw new HttpError(403, 'not_gm', 'Only the GM of this campaign can do this.');
    }
    if (!(await removePlayer(pool, campaign.id, target))) {
      throw new HttpError(404, 'not_a_player', 'This person is not a player of this campaign.');
    }
    res.status(204).end();
  });

  return createServiceApp(routes, { internalToken });
}
