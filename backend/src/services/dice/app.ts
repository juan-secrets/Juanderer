import { type Express, Router } from 'express';
import {
  DiceError,
  diceProbabilities,
  parseDice,
  type RandomSource,
  rollDice,
} from 'juanderer-rules';
import { ProbabilitiesQuery, RollHistoryQuery, RollInput } from 'juanderer-shared';
import type pg from 'pg';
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
export function createApp({ pool, internalToken, random = secureRandom }: DiceAppOptions): Express {
  const routes = Router();

  routes.post('/rolls', async (req, res) => {
    const userId = requireUserId(req);
    const input = parseBody(RollInput, req.body);
    const result = rollDice(parse(input.expression), random);
    const roll = await insertRoll(pool, { ...input, userId, result });
    // A hidden roll is hidden from its roller too, unless they are the GM
    res.status(201).json(shownTo(roll, { userId, isGm: false }));
  });

  // With campaignId: that campaign's rolls, other people's private and hidden ones redacted.
  // Without: your own rolls, from every campaign.
  routes.get('/rolls', async (req, res) => {
    const userId = requireUserId(req);
    const query = parseBody(RollHistoryQuery, req.query);
    const { rolls, nextBefore } = await listRolls(pool, {
      ...query,
      userId: query.campaignId ? query.userId : userId,
    });
    const viewer = { userId, isGm: false };
    res.json({ rolls: rolls.map((roll) => shownTo(roll, viewer)), nextBefore });
  });

  routes.get('/probabilities', (req, res) => {
    requireUserId(req);
    const { expression } = parseBody(ProbabilitiesQuery, req.query);
    res.json(diceProbabilities(parse(expression)));
  });

  return createServiceApp(routes, { internalToken });
}
