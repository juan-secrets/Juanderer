import { z } from 'zod';
import { AbilityScore, positiveInt, Rule } from './common';
import { Effect } from './effects';

// Rules reference entries: conditions, ability scores, skills, languages...

export const Condition = z.strictObject({
  index: z.string(),
  name: z.string(),
  rules: z.array(Rule),
  effects: z.array(Effect),
  // Only for conditions that stack (Exhaustion)
  levels: z
    .strictObject({ max: positiveInt(), deathAt: positiveInt(), longRestRemoves: positiveInt() })
    .optional(),
});
export type Condition = z.infer<typeof Condition>;

export const AbilityScoreEntry = z.strictObject({
  index: AbilityScore,
  name: z.string(), // "Strength"
  abbreviation: z.string(), // "STR"
  description: z.string(),
  skills: z.array(z.string()), // skill indexes using this ability
});
export type AbilityScoreEntry = z.infer<typeof AbilityScoreEntry>;

export const Skill = z.strictObject({
  index: z.string(),
  name: z.string(),
  ability: AbilityScore,
  description: z.string(),
});
export type Skill = z.infer<typeof Skill>;

// Damage types and magic schools share this shape
export const DescribedEntry = z.strictObject({
  index: z.string(),
  name: z.string(),
  description: z.string(),
});
export type DescribedEntry = z.infer<typeof DescribedEntry>;

export const Language = z.strictObject({
  index: z.string(),
  name: z.string(),
  // Standard languages can be picked at character creation; rare ones need a feature
  rare: z.boolean(),
  note: z.string().optional(),
});
export type Language = z.infer<typeof Language>;

export const Alignment = z.strictObject({
  index: z.string(),
  name: z.string(),
  abbreviation: z.string(),
  description: z.string(),
});
export type Alignment = z.infer<typeof Alignment>;

export const Proficiency = z.strictObject({
  index: z.string(),
  name: z.string(),
  type: z.enum(['armor', 'weapon', 'tool', 'skill', 'saving-throw']),
  // What the proficiency covers: an item, a whole category, a skill or a saving throw
  grants: z.strictObject({
    category: z.enum(['equipment', 'equipment-categories', 'skills', 'ability-scores']),
    index: z.string(),
  }),
});
export type Proficiency = z.infer<typeof Proficiency>;
