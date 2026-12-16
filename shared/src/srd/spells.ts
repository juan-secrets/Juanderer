import { z } from 'zod';
import { Action } from './actions';
import { count, positiveInt } from './common';

export const Spell = z.strictObject({
  index: z.string(),
  name: z.string(),
  level: count().max(9), // 0 for cantrips
  school: z.string(),
  classes: z.array(z.string()),
  castingTime: z.strictObject({
    unit: z.enum(['action', 'bonus-action', 'reaction', 'minute', 'hour']),
    amount: positiveInt(),
    trigger: z.string().optional(), // reactions: "which you take when you are hit by an attack roll..."
    text: z.string(),
  }),
  ritual: z.boolean(),
  concentration: z.boolean(),
  range: z.strictObject({
    kind: z.enum(['self', 'touch', 'distance', 'sight', 'unlimited', 'special']),
    feet: positiveInt().optional(),
  }),
  components: z.strictObject({
    verbal: z.boolean(),
    somatic: z.boolean(),
    material: z.string().optional(),
  }),
  duration: z.string(), // "Instantaneous", "1 minute", "Until dispelled"...
  description: z.array(z.string()), // paragraphs
  higherLevels: z.string().optional(), // "Using a Higher-Level Spell Slot" text
  cantripUpgrade: z.string().optional(),
  // Mechanics the rules engine can resolve; absent for spells only described in text
  action: Action.optional(),
  // Above the spell level characters reach in the scope: imported because a monster casts it
  monsterOnly: z.boolean().optional(),
});
export type Spell = z.infer<typeof Spell>;
