import { z } from 'zod';
import { Area } from './actions';
import { AbilityScore, count, positiveInt } from './common';

export const MonsterSize = z.enum(['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan']);
export type MonsterSize = z.infer<typeof MonsterSize>;

export const AttackCount = z.strictObject({
  action: z.string(),
  // `heads`: one attack per head the creature has left (Hydra)
  count: z.union([positiveInt(), z.literal('heads')]),
});
export type AttackCount = z.infer<typeof AttackCount>;

const Range = z.strictObject({ normal: positiveInt(), long: positiveInt().optional() });

export const MonsterAction = z.strictObject({
  name: z.string(),
  text: z.string(),
  attack: z
    .strictObject({
      kind: z.enum(['melee', 'ranged', 'melee-or-ranged']),
      bonus: z.number().int(),
      reach: positiveInt().optional(), // feet
      range: Range.optional(),
    })
    .optional(),
  save: z
    .strictObject({
      ability: AbilityScore,
      // Absent when the DC changes each time (Undead Fortitude: 5 plus the damage taken)
      dc: positiveInt().optional(),
      onSuccess: z.enum(['half', 'none']),
    })
    .optional(),
  escapeDc: positiveInt().optional(), // grapples: DC to escape
  damage: z.array(z.strictObject({ dice: z.string(), type: z.string() })).optional(),
  areas: z.array(Area).optional(),
  conditions: z.array(z.string()).optional(),
  // Recharge 5–6: { recharge: 5 }; 2/Day: { perDay: 2 }; after a Short or Long Rest
  uses: z
    .union([
      z.strictObject({ recharge: positiveInt() }),
      z.strictObject({ perDay: positiveInt() }),
      z.strictObject({ rest: z.literal('short-or-long') }),
    ])
    .optional(),
  // Multiattack: one fixed routine, a total to split freely between actions ("three attacks,
  // using Shortsword or Light Crossbow in any combination"), or one routine among several
  multiattack: z
    .union([
      z.strictObject({ attacks: z.array(AttackCount) }),
      z.strictObject({ choose: positiveInt(), from: z.array(z.string()) }),
      z.strictObject({ routines: z.array(z.array(AttackCount)) }),
    ])
    .optional(),
  spellcasting: z
    .strictObject({
      ability: AbilityScore,
      dc: positiveInt().optional(),
      attackBonus: z.number().int().optional(),
      spells: z.array(
        z.strictObject({
          spell: z.string(),
          // Absent: as often as the action itself allows
          usage: z
            .union([z.literal('at-will'), z.strictObject({ perDay: positiveInt() })])
            .optional(),
          note: z.string().optional(),
        }),
      ),
    })
    .optional(),
});
export type MonsterAction = z.infer<typeof MonsterAction>;

export const Monster = z.strictObject({
  index: z.string(),
  name: z.string(),
  sizes: z.array(MonsterSize).min(1), // more than one: the GM picks
  creatureType: z.string(), // "beast", "fiend"...
  swarmOf: MonsterSize.optional(), // swarms: size of the creatures in it
  alignment: z.string(),
  armorClass: positiveInt(),
  armor: z.array(z.string()).optional(), // equipment indexes
  hitPoints: positiveInt(),
  hitDice: z.string(), // "6d8+6"
  speed: z.strictObject({
    walk: count(),
    fly: positiveInt().optional(),
    swim: positiveInt().optional(),
    climb: positiveInt().optional(),
    burrow: positiveInt().optional(),
    hover: z.boolean().optional(),
  }),
  abilities: z.record(AbilityScore, positiveInt()),
  savingThrows: z.partialRecord(AbilityScore, z.number().int()), // only the proficient ones
  skills: z.record(z.string(), z.number().int()),
  damageResistances: z.array(z.string()),
  damageVulnerabilities: z.array(z.string()),
  damageImmunities: z.array(z.string()),
  conditionImmunities: z.array(z.string()),
  senses: z.strictObject({
    passivePerception: positiveInt(),
    darkvision: positiveInt().optional(),
    blindsight: positiveInt().optional(),
    tremorsense: positiveInt().optional(),
    truesight: positiveInt().optional(),
    notes: z.array(z.string()).optional(), // "unimpeded by magical darkness"
  }),
  languages: z.string(),
  challengeRating: z.number().nonnegative(), // 0.125 for CR 1/8
  xp: count(),
  proficiencyBonus: positiveInt(),
  gear: z.string().optional(),
  traits: z.array(MonsterAction),
  actions: z.array(MonsterAction),
  bonusActions: z.array(MonsterAction),
  reactions: z.array(MonsterAction),
  legendaryActions: z.array(MonsterAction),
  forms: z.array(z.string()).optional(), // other stat blocks of the same creature (Werebear)
});
export type Monster = z.infer<typeof Monster>;
