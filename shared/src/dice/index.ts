import { z } from 'zod';

// Dice rolls: the dice service, reached at /api/dice/*. The server rolls every die, with a
// cryptographically secure generator, and keeps each roll in the history.

// public: everyone sees it. private: the roller and the GM. hidden: the GM's secret rolls, only
// the GM can make one and see it.
export const RollVisibility = z.enum(['public', 'private', 'hidden']);
export type RollVisibility = z.infer<typeof RollVisibility>;

// Checked in full by the rules package (juanderer-rules), which explains what is wrong
export const DiceExpression = z
  .string()
  .trim()
  .min(1, 'Enter a dice expression, like 1d20+5.')
  .max(100, 'Use at most 100 characters.');

export const RollInput = z
  .object({
    expression: DiceExpression,
    visibility: RollVisibility.default('public'),
    // The campaign the roll belongs to; none for a roll of your own
    campaignId: z.uuid().optional(),
    // What the roll is for, shown in the history: "Perception", "Fireball damage". Empty: none.
    label: z
      .string()
      .trim()
      .max(60, 'Use at most 60 characters.')
      .optional()
      .transform((label) => label || undefined),
  })
  // Outside a campaign there is no GM, so nobody could ever see it
  .refine((roll) => roll.visibility !== 'hidden' || roll.campaignId, {
    path: ['visibility'],
    message: 'Hidden rolls are for the GM of a campaign: choose a campaign first.',
  });
export type RollInput = z.input<typeof RollInput>;

export const RolledDie = z.object({
  value: z.number().int(),
  // Counted in the total: "4d6kh3" drops the lowest die
  kept: z.boolean(),
  // Faces shown before being rolled again ("r1"), oldest first
  rerolled: z.array(z.number().int()).optional(),
  // Added because another die exploded ("!")
  exploded: z.boolean().optional(),
});
export type RolledDie = z.infer<typeof RolledDie>;

export const RolledGroup = z.object({
  text: z.string(), // "4d6kh3"
  faces: z.number().int(),
  dice: z.array(RolledDie),
  subtotal: z.number().int(),
});
export type RolledGroup = z.infer<typeof RolledGroup>;

// A roll the viewer may see in full
export const StoredRoll = z.object({
  shown: z.literal(true),
  id: z.uuid(),
  userId: z.uuid(),
  campaignId: z.uuid().nullable(),
  label: z.string().nullable(),
  visibility: RollVisibility,
  expression: z.string(), // normalized: "d20+5" is stored as "1d20+5"
  total: z.number().int(),
  // The expression with each dice group replaced by its dice: "[14]+5", dropped dice in
  // parentheses: "[6, 5, 3, (1)]"
  detail: z.string(),
  groups: z.array(RolledGroup),
  createdAt: z.iso.datetime(),
});
export type StoredRoll = z.infer<typeof StoredRoll>;

// Someone else's private roll: the history shows that it happened, not what it gave.
// A hidden roll is never sent to the players, not even like this.
export const RedactedRoll = z.object({
  shown: z.literal(false),
  id: z.uuid(),
  userId: z.uuid(),
  campaignId: z.uuid().nullable(),
  visibility: z.literal('private'),
  createdAt: z.iso.datetime(),
});
export type RedactedRoll = z.infer<typeof RedactedRoll>;

export const RollEntry = z.discriminatedUnion('shown', [StoredRoll, RedactedRoll]);
export type RollEntry = z.infer<typeof RollEntry>;

// GET /rolls: with campaignId, the history of that campaign; without, your own rolls.
// Newest first. For the next page, pass the nextBefore of the answer as `before`.
export const RollHistoryQuery = z.object({
  campaignId: z.uuid().optional(),
  // Only the rolls of this person, within a campaign (ignored without campaignId)
  userId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.uuid().optional(),
});
export type RollHistoryQuery = z.input<typeof RollHistoryQuery>;

export const RollHistory = z.object({
  rolls: z.array(RollEntry),
  // null: no older rolls
  nextBefore: z.uuid().nullable(),
});
export type RollHistory = z.infer<typeof RollHistory>;

// GET /probabilities?expression=2d6%2B3 (a "+" in a URL must be written %2B)
export const ProbabilitiesQuery = z.object({ expression: DiceExpression });

export const DiceProbabilities = z.object({
  expression: z.string(),
  // null: no limit (an exploding die can keep exploding)
  min: z.number().int().nullable(),
  max: z.number().int().nullable(),
  mean: z.number(),
  // false: estimated from `samples` rolls, to label "approx."
  exact: z.boolean(),
  samples: z.number().int().nullable(),
  // One bar per total, or per range of totals (from–to) when there are too many to chart
  distribution: z.array(
    z.object({ from: z.number().int(), to: z.number().int(), probability: z.number() }),
  ),
});
export type DiceProbabilities = z.infer<typeof DiceProbabilities>;
