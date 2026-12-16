import { z } from 'zod';
import { AbilityScore, Dice, positiveInt } from './common';

// The structured format for actions: things a creature does that need rolls (a spell, a Breath
// Weapon...). Read by the rules engine; anything it does not describe stays text for the GM.

export const AreaShape = z.enum(['sphere', 'cone', 'cube', 'line', 'cylinder', 'emanation']);
export type AreaShape = z.infer<typeof AreaShape>;

export const Area = z.strictObject({
  shape: AreaShape,
  size: positiveInt(), // feet: radius (sphere, cylinder, emanation), length (cone, line) or side (cube)
  width: positiveInt().optional(), // lines
});
export type Area = z.infer<typeof Area>;

export const ActionDamage = z
  .strictObject({
    dice: Dice,
    // Damage type index; or `typeChoices` when the user picks it (Chromatic Orb)
    type: z.string().optional(),
    typeChoices: z.array(z.string()).optional(),
    addModifier: z.boolean().optional(), // plus the spellcasting ability modifier (Spiritual Weapon)
  })
  .refine((d) => (d.type === undefined) !== (d.typeChoices === undefined), {
    message: 'damage needs either a type or typeChoices',
  });
export type ActionDamage = z.infer<typeof ActionDamage>;

export const Scaling = z.discriminatedUnion('by', [
  // Cast with a higher spell slot: add this for each slot level above the spell's level
  z.strictObject({
    by: z.literal('slot-level'),
    damage: Dice.optional(),
    healing: Dice.optional(),
    targets: positiveInt().optional(),
    projectiles: positiveInt().optional(),
  }),
  // Cantrips and Breath Weapon: add this at each of these character levels
  z
    .strictObject({
      by: z.literal('character-level'),
      levels: z.array(positiveInt()),
      damage: Dice.optional(),
      projectiles: positiveInt().optional(),
    })
    .refine((s) => s.damage !== undefined || s.projectiles !== undefined, {
      message: 'character-level scaling needs damage or projectiles',
    }),
]);
export type Scaling = z.infer<typeof Scaling>;

export const Action = z.strictObject({
  attack: z.enum(['melee', 'ranged']).optional(),
  // Beams, rays or darts, each with its own attack or damage roll (Magic Missile: 3)
  projectiles: positiveInt().optional(),
  save: z
    .strictObject({
      ability: AbilityScore,
      // Who sets the DC: absent for spells (the caster's spell save DC); an ability for
      // 8 + that ability's modifier + Proficiency Bonus (Breath Weapon: Constitution)
      dcAbility: AbilityScore.optional(),
      // On a successful save: half damage, or nothing happens
      onSuccess: z.enum(['half', 'none']),
    })
    .optional(),
  // More than one: the user chooses (Breath Weapon: Cone or Line)
  areas: z.array(Area).min(1).optional(),
  damage: z.array(ActionDamage).optional(),
  healing: z.strictObject({ dice: Dice, addModifier: z.boolean() }).optional(),
  // Conditions given on a failed save or a hit
  conditions: z.array(z.string()).optional(),
  scaling: Scaling.optional(),
  uses: z
    .strictObject({
      count: z.union([positiveInt(), z.literal('proficiency-bonus')]),
      per: z.literal('long-rest'),
    })
    .optional(),
});
export type Action = z.infer<typeof Action>;
