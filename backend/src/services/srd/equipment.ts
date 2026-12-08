// Equipment: items, their categories, weapon properties and masteries, and proficiencies.
// From the 5e-bits format. Pure functions only.
import { abilityScoreIndexes, type AbilityScore } from './backgrounds';

export type CoinUnit = 'cp' | 'sp' | 'gp';

export interface EquipmentCategory {
  index: string;
  name: string;
  items: string[];
}

export interface Proficiency {
  index: string;
  name: string;
  type: 'armor' | 'weapon' | 'tool' | 'skill' | 'saving-throw';
  // What the proficiency covers: an item, a whole category, a skill or a saving throw
  grants: {
    category: 'equipment' | 'equipment-categories' | 'skills' | 'ability-scores';
    index: string;
  };
}

export interface Damage {
  dice: string; // "1d8", or a flat number like "1" (Blowgun)
  type: string; // damage type index
}

export interface Weapon {
  category: 'simple' | 'martial';
  kind: 'melee' | 'ranged';
  damage: Damage;
  versatileDamage?: Damage; // held in two hands
  range?: { normal: number; long?: number }; // ranged weapons, in feet
  throwRange?: { normal: number; long: number }; // Thrown property
  properties: string[];
  mastery: string;
  ammunition?: string; // equipment index ("arrows")
  note?: string; // "Two-handed unless mounted"
}

export interface Armor {
  category: 'light' | 'medium' | 'heavy' | 'shield';
  // Armor Class: base, plus the Dexterity modifier when addDex (capped by maxDex). A shield adds
  // its base to the AC instead
  baseAc: number;
  addDex: boolean;
  maxDex?: number;
  strengthMinimum?: number;
  stealthDisadvantage: boolean;
  donTime?: string;
  doffTime?: string;
}

export interface Tool {
  ability: AbilityScore;
  uses: { action: string; dc: number }[];
  crafts: string[]; // equipment indexes
}

export interface Equipment {
  index: string;
  name: string;
  categories: string[];
  cost: { amount: number; unit: CoinUnit };
  costInCp: number; // to compare and add prices
  weight?: number; // pounds
  description?: string;
  weapon?: Weapon;
  armor?: Armor;
  tool?: Tool;
  contents?: { item: string; quantity: number }[]; // equipment packs
  bundleSize?: number; // sold by 20 (arrows)
  storage?: string; // equipment index ("quiver")
}

interface RawRef {
  index: string;
}

function asArray<T>(raw: unknown, what: string): T[] {
  if (!Array.isArray(raw)) throw new Error(`${what} file must contain an array`);
  return raw as T[];
}

// --- Equipment categories ---

// Magic item categories: magic items store their kind themselves (see magic-items.ts)
export const magicItemCategories = ['potions', 'rings', 'staffs', 'wands', 'wondrous-items'];

// The source's category lists and the items' own categories disagree in places. Both sides are
// fixed to match the SRD 5.2, and a test checks they agree.
const categoryItemFixes: Record<string, string[]> = {
  'adventuring-gear': ['entertainers-pack', 'explorers-pack', 'spellbook'],
  'equipment-packs': ['entertainers-pack'],
  'martial-melee-weapons': ['longsword'],
  tools: ['forgery-kit'],
};
const itemCategoryFixes: Record<string, string[]> = {
  'hide-armor': ['armor', 'medium-armor'], // the source says Light Armor
  'disguise-kit': ['other-tools', 'tools'], // a tool, not adventuring gear
  'entertainers-pack': ['adventuring-gear', 'equipment-packs'],
  'explorers-pack': ['adventuring-gear', 'equipment-packs'],
};

export function parseEquipmentCategories(raw: unknown): EquipmentCategory[] {
  type Raw = { index: string; name: string; equipment: RawRef[] };
  return asArray<Raw>(raw, 'equipment categories')
    .filter((c) => !magicItemCategories.includes(c.index))
    .map((c) => {
      const items = c.equipment.map((e) => e.index);
      for (const extra of categoryItemFixes[c.index] ?? []) {
        if (!items.includes(extra)) items.push(extra);
      }
      return { index: c.index, name: c.name, items };
    });
}

// --- Proficiencies ---

const proficiencyTypes: Record<string, Proficiency['type']> = {
  Armor: 'armor',
  Weapons: 'weapon',
  Tools: 'tool',
  "Artisan's Tools": 'tool',
  'Musical Instruments': 'tool',
  Other: 'tool', // Herbalism Kit
  Skills: 'skill',
  'Saving Throws': 'saving-throw',
};

const referenceCategories: Record<string, Proficiency['grants']['category']> = {
  equipment: 'equipment',
  'equipment-categories': 'equipment-categories',
  skills: 'skills',
  'ability-scores': 'ability-scores',
};

export function parseProficiencies(raw: unknown): Proficiency[] {
  type Raw = {
    index: string;
    name: string;
    type: string;
    reference: { index: string; url: string };
  };
  return asArray<Raw>(raw, 'proficiencies').map((p) => {
    const type = proficiencyTypes[p.type];
    // "/api/2024/equipment-categories/light-armor" -> "equipment-categories"
    const category = referenceCategories[p.reference.url.split('/')[3]];
    if (!type) throw new Error(`${p.index}: unknown proficiency type "${p.type}"`);
    if (!category) throw new Error(`${p.index}: unknown reference "${p.reference.url}"`);
    return { index: p.index, name: p.name, type, grants: { category, index: p.reference.index } };
  });
}

// --- Equipment ---

interface RawDamage {
  damage_dice: string;
  damage_type: RawRef;
}

interface RawEquipment {
  index: string;
  name: string;
  equipment_categories: RawRef[];
  cost: { quantity: number; unit: string };
  weight?: number;
  description?: string;
  damage?: RawDamage;
  two_handed_damage?: RawDamage;
  range?: { normal: number; long?: number };
  throw_range?: { normal: number; long: number };
  properties?: RawRef[];
  mastery?: RawRef;
  ammunition?: RawRef;
  notes?: string[];
  armor_class?: { base: number; dex_bonus: boolean; max_bonus?: number };
  str_minimum?: number;
  stealth_disadvantage?: boolean;
  don_time?: string;
  doff_time?: string;
  ability?: RawRef;
  utilize?: { name: string; dc: { dc_value: number } }[];
  craft?: RawRef[];
  contents?: { item: RawRef; quantity: number }[];
  quantity?: number;
  storage?: RawRef;
}

// Weapon stats that differ from the SRD 5.2 weapon table (the source kept the 2014 values)
const weaponFixes: Record<string, Partial<Weapon>> = {
  sling: { damage: { dice: '1d4', type: 'bludgeoning' } },
  trident: {
    damage: { dice: '1d8', type: 'piercing' },
    versatileDamage: { dice: '1d10', type: 'piercing' },
  },
};

const coinValues: Record<CoinUnit, number> = { cp: 1, sp: 10, gp: 100 };
const dicePattern = /^\d+(d\d+)?$/;

function toDamage(raw: RawDamage, where: string): Damage {
  if (!dicePattern.test(raw.damage_dice)) {
    throw new Error(`${where}: invalid damage dice "${raw.damage_dice}"`);
  }
  return { dice: raw.damage_dice, type: raw.damage_type.index };
}

function categoriesOf(e: RawEquipment): string[] {
  return itemCategoryFixes[e.index] ?? e.equipment_categories.map((c) => c.index);
}

function toWeapon(e: RawEquipment): Weapon {
  const categories = categoriesOf(e);
  const category = categories.includes('martial-weapons') ? 'martial' : 'simple';
  if (category === 'simple' && !categories.includes('simple-weapons')) {
    throw new Error(`${e.index}: weapon is neither simple nor martial`);
  }
  const kind = categories.includes('ranged-weapons') ? 'ranged' : 'melee';
  const weapon: Weapon = {
    category,
    kind,
    damage: toDamage(e.damage!, e.index),
    ...(e.two_handed_damage && { versatileDamage: toDamage(e.two_handed_damage, e.index) }),
    // Melee range is just reach (5 ft, 10 with Reach): only ranged weapons keep it
    ...(kind === 'ranged' && e.range && { range: e.range }),
    ...(e.throw_range && { throwRange: e.throw_range }),
    properties: (e.properties ?? []).map((p) => p.index),
    mastery: e.mastery?.index ?? '',
    ...(e.ammunition && { ammunition: e.ammunition.index }),
    ...(e.notes?.length && { note: e.notes.join(' ') }),
  };
  if (!weapon.mastery) throw new Error(`${e.index}: weapon without a mastery`);
  return { ...weapon, ...weaponFixes[e.index] };
}

function toArmor(e: RawEquipment): Armor {
  const categories = categoriesOf(e);
  const category = (['light', 'medium', 'heavy'] as const).find((c) =>
    categories.includes(`${c}-armor`),
  );
  const ac = e.armor_class!;
  return {
    category: category ?? 'shield',
    baseAc: ac.base,
    addDex: ac.dex_bonus,
    // Light armor has no cap; heavy armor's 0 is already said by addDex: false
    ...(ac.dex_bonus && ac.max_bonus !== undefined && { maxDex: ac.max_bonus }),
    ...(e.str_minimum && { strengthMinimum: e.str_minimum }),
    stealthDisadvantage: e.stealth_disadvantage ?? false,
    ...(e.don_time && { donTime: e.don_time }),
    ...(e.doff_time && { doffTime: e.doff_time }),
  };
}

function toTool(e: RawEquipment): Tool {
  const ability = e.ability!.index as AbilityScore;
  if (!abilityScoreIndexes.includes(ability)) {
    throw new Error(`${e.index}: unknown ability score "${e.ability!.index}"`);
  }
  return {
    ability,
    uses: (e.utilize ?? []).map((u) => ({ action: u.name, dc: u.dc.dc_value })),
    crafts: (e.craft ?? []).map((c) => c.index),
  };
}

export function parseEquipment(raw: unknown): Equipment[] {
  return asArray<RawEquipment>(raw, 'equipment').map((e) => {
    const unit = e.cost.unit as CoinUnit;
    if (!(unit in coinValues)) throw new Error(`${e.index}: unknown coin "${e.cost.unit}"`);
    return {
      index: e.index,
      name: e.name,
      categories: categoriesOf(e),
      cost: { amount: e.cost.quantity, unit },
      costInCp: e.cost.quantity * coinValues[unit],
      ...(e.weight !== undefined && { weight: e.weight }),
      ...(e.description && { description: e.description }),
      ...(e.damage && { weapon: toWeapon(e) }),
      ...(e.armor_class && { armor: toArmor(e) }),
      ...(e.ability && { tool: toTool(e) }),
      ...(e.contents && {
        contents: e.contents.map((c) => ({ item: c.item.index, quantity: c.quantity })),
      }),
      ...(e.quantity && { bundleSize: e.quantity }),
      ...(e.storage && { storage: e.storage.index }),
    };
  });
}
