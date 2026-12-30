import { type Express, Router } from 'express';
import {
  DiceError,
  diceProbabilities,
  parseDice,
  type RandomSource,
  rollDice,
} from 'juanderer-rules';
import {
  type CampaignRole,
  ProbabilitiesQuery,
  RollHistoryQuery,
  RollInput,
} from 'juanderer-shared';
import type pg from 'pg';
import type { CampaignAccess } from '../../lib/campaign-access';
import { HttpError } from '../../lib/errors';
import { requireUserId } from '../../lib/identity';
import { createServiceApp } from '../../lib/service-app';
import { parseBody } from '../../lib/validate';
import { secureRandom } from './random';
import { insertRoll, listRolls } from './rolls';
import { shownTo } from './visibility';

export interface DiceAppOptions {
  pool: pg.Pool;
  internalToken: string;
  // Who someone is in a campaign, from the campaigns service
  campaigns: CampaignAccess;
  // Tests pass a scripted or seeded source; real rolls use the secure one
  random?: RandomSource;
}

// Reads an expression, or answers 400 with the rules package's explanation
function parse(expression: string) {
  try {
    return parseDice(expression);
  } catch (err) {
    if (!(err instanceof DiceError)) throw err;
    throw new HttpError(400, 'invalid_expression', err.message, { expression: err.message });
  }
}

// Dice rolls made by the server, their history, and the probabilities of an expression
export function createApp({
  pool,
  internalToken,
  campaigns,
  random = secureRandom,
}: DiceAppOptions): Express {
  // The user's role in the campaign. Outsiders get the answer of the campaigns service, as if
  // the campaign did not exist.
  async function roleIn(campaignId: string, userId: string): Promise<CampaignRole> {
    const role = await campaigns(campaignId, userId);
    if (!role) {
      throw new HttpError(
        404,
        'campaign_not_found',
        'This campaign does not exist, or you are not part of it.',
      );
    }
    return role;
  }

  const routes = Router();

  routes.post('/rolls', async (req, res) => {
    const userId = requireUserId(req);
    const input = parseBody(RollInput, req.body);
    const dice = parse(input.expression);
    if (input.campaignId) {
      const role = await roleIn(input.campaignId, userId);
      if (input.visibility === 'hidden' && role !== 'gm') {
        const message = 'Only the GM can make hidden rolls.';
        throw new HttpError(403, 'not_gm', message, { visibility: message });
      }
    }
    const roll = await insertRoll(pool, { ...input, userId, result: rollDice(dice, random) });
    // The roller always sees their own roll
    res.status(201).json(roll);
  });

  // With campaignId: that campaign's rolls, other people's private ones redacted and hidden
  // ones left out for the players. Without: your own rolls, from every campaign.
  routes.get('/rolls', async (req, res) => {
    const userId = requireUserId(req);
    const query = parseBody(RollHistoryQuery, req.query);
    // Your own rolls are all yours to see: only a campaign's history needs a role
    const isGm = query.campaignId ? (await roleIn(query.campaignId, userId)) === 'gm' : false;
    const viewer = { userId, isGm };
    const { rolls, nextBefore } = await listRolls(pool, {
      ...query,
      userId: query.campaignId ? query.userId : userId,
      viewer,
    });
    res.json({ rolls: rolls.map((roll) => shownTo(roll, viewer)), nextBefore });
  });

  routes.get('/probabilities', (req, res) => {
    requireUserId(req);
    const { expression } = parseBody(ProbabilitiesQuery, req.query);
    res.json(diceProbabilities(parse(expression)));
  });

  return createServiceApp(routes, { internalToken });
}
