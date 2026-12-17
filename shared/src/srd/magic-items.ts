import { z } from 'zod';
import { Action } from './actions';
import { Rarity } from './common';
import { Effect } from './effects';

export const MagicItemKind = z.enum([
  'armor',
  'potion',
  'ring',
  'rod',
  'scroll',
  'staff',
  'wand',
  'weapon',
  'wondrous-item',
]);
export type MagicItemKind = z.infer<typeof MagicItemKind>;

export const MagicItemForm = z.strictObject({
  name: z.string(),
  rarity: Rarity,
  effects: z.array(Effect).optional(),
  action: Action.optional(),
});
export type MagicItemForm = z.infer<typeof MagicItemForm>;

export const MagicItem = z.strictObject({
  index: z.string(),
  name: z.string(),
  kind: MagicItemKind,
  // Which mundane items it can be: "Any Simple or Martial", "Shield", "Plate Armor"
  appliesTo: z.string().optional(),
  // `varies`: the item comes in forms of different rarities (see `forms`)
  rarity: z.union([Rarity, z.literal('varies')]),
  attunement: z.boolean(),
  attunementBy: z.string().optional(), // "Paladin", "Spellcaster"
  // +1/+2/+3 items: the generic item lists its variants, each variant points back to it
  variants: z.array(z.string()).optional(),
  variantOf: z.string().optional(),
  description: z.array(z.string()),
  effects: z.array(Effect),
  forms: z.array(MagicItemForm).optional(),
});
export type MagicItem = z.infer<typeof MagicItem>;
