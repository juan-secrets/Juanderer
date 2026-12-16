import { z } from 'zod';
import { AbilityScore, count, positiveInt } from './common';

// Mundane equipment: weapons, armor, tools, gear

export const EquipmentCategory = z.strictObject({
  index: z.string(),
  name: z.string(),
  items: z.array(z.string()),
});
export type EquipmentCategory = z.infer<typeof EquipmentCategory>;

export const CoinUnit = z.enum(['cp', 'sp', 'gp']);
export type CoinUnit = z.infer<typeof CoinUnit>;

export const Damage = z.strictObject({
  dice: z.string(), // "1d8", or a flat number like "1" (Blowgun)
  type: z.string(), // damage type index
});
export type Damage = z.infer<typeof Damage>;

export const Weapon = z.strictObject({
  category: z.enum(['simple', 'martial']),
  kind: z.enum(['melee', 'ranged']),
  damage: Damage,
  versatileDamage: Damage.optional(), // held in two hands
  // Ranged weapons, in feet
  range: z.strictObject({ normal: positiveInt(), long: positiveInt().optional() }).optional(),
  // Thrown property
  throwRange: z.strictObject({ normal: positiveInt(), long: positiveInt() }).optional(),
  properties: z.array(z.string()),
  mastery: z.string(),
  ammunition: z.string().optional(), // equipment index ("arrows")
  note: z.string().optional(), // "Two-handed unless mounted"
});
export type Weapon = z.infer<typeof Weapon>;

export const Armor = z.strictObject({
  category: z.enum(['light', 'medium', 'heavy', 'shield']),
  // Armor Class: base, plus the Dexterity modifier when addDex (capped by maxDex). A shield adds
  // its base to the AC instead
  baseAc: positiveInt(),
  addDex: z.boolean(),
  maxDex: count().optional(),
  strengthMinimum: positiveInt().optional(),
  stealthDisadvantage: z.boolean(),
  donTime: z.string().optional(),
  doffTime: z.string().optional(),
});
export type Armor = z.infer<typeof Armor>;

export const Tool = z.strictObject({
  ability: AbilityScore,
  uses: z.array(z.strictObject({ action: z.string(), dc: positiveInt() })),
  crafts: z.array(z.string()), // equipment indexes
});
export type Tool = z.infer<typeof Tool>;

export const Equipment = z.strictObject({
  index: z.string(),
  name: z.string(),
  categories: z.array(z.string()),
  cost: z.strictObject({ amount: z.number().nonnegative(), unit: CoinUnit }),
  costInCp: z.number().nonnegative(), // to compare and add prices
  weight: z.number().nonnegative().optional(), // pounds
  description: z.string().optional(),
  weapon: Weapon.optional(),
  armor: Armor.optional(),
  tool: Tool.optional(),
  // Equipment packs
  contents: z.array(z.strictObject({ item: z.string(), quantity: positiveInt() })).optional(),
  bundleSize: positiveInt().optional(), // sold by 20 (arrows)
  storage: z.string().optional(), // equipment index ("quiver")
});
export type Equipment = z.infer<typeof Equipment>;
