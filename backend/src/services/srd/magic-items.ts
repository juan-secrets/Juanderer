// Magic items, from the 5e-bits format. Simple bonuses are read from the text with fixed patterns
// (+1 weapons, Cloak of Protection, Amulet of Health...), except for items whose rarity varies:
// their types differ (Ioun Stone), so their text is left to the GM. items that come in several forms with
// different rarities (Potions of Healing) are described in data/magic-item-effects.json (ours).
// Pure functions only.
import { validateAction, type Action } from './actions';
import type { AbilityScore } from './backgrounds';
import { validateEffects, type Effect } from './effects';
import { rarities, rarityInScope, type Rarity, type Scope } from './scope';
import { cleanText } from './text';

export type MagicItemKind =
  'armor' | 'potion' | 'ring' | 'rod' | 'scroll' | 'staff' | 'wand' | 'weapon' | 'wondrous-item';

export interface MagicItemForm {
  name: string;
  rarity: Rarity;
  effects?: Effect[];
  action?: Action;
}

export interface MagicItem {
  index: string;
  name: string;
  kind: MagicItemKind;
  // Which mundane items it can be: "Any Simple or Martial", "Shield", "Plate Armor"
  appliesTo?: string;
  // `varies`: the item comes in forms of different rarities (see `forms`)
  rarity: Rarity | 'varies';
  attunement: boolean;
  attunementBy?: string; // "Paladin", "Spellcaster"
  // +1/+2/+3 items: the generic item lists its variants, each variant points back to it
  variants?: string[];
  variantOf?: string;
  description: string[];
  effects: Effect[];
  forms?: MagicItemForm[];
}

interface RawItem {
  index: string;
  name: string;
  rarity: { name: string };
  variants: { index: string }[];
  variant: boolean;
  attunement: boolean;
  desc: string;
  'limited-to'?: string;
}

const kinds: Record<string, MagicItemKind> = {
  Armor: 'armor',
  Potion: 'potion',
  Ring: 'ring',
  Rod: 'rod',
  Scroll: 'scroll',
  Staff: 'staff',
  Wand: 'wand',
  Weapon: 'weapon',
  'Wondrous Item': 'wondrous-item',
};

const rarityNames: Record<string, Rarity> = {
  Common: 'common',
  Uncommon: 'uncommon',
  Rare: 'rare',
  'Very Rare': 'very-rare',
  Legendary: 'legendary',
  Artifact: 'artifact',
};

// "Rare", "Uncommon (+1)", "Rare (Brass)" -> the rarity; sentences listing several -> varies
function toRarity(text: string): Rarity | 'varies' {
  const match = /^(Common|Uncommon|Rare|Very Rare|Legendary|Artifact)(?: \([^)]*\))?$/.exec(
    text.trim(),
  );
  return match ? rarityNames[match[1]] : 'varies';
}

const abilities: Record<string, AbilityScore> = {
  Strength: 'str',
  Dexterity: 'dex',
  Constitution: 'con',
  Intelligence: 'int',
  Wisdom: 'wis',
  Charisma: 'cha',
};

// Reads the simple, always-on bonuses of an item from its text
export function deriveEffects(text: string): Effect[] {
  const effects: Effect[] = [];
  const weapon = /\+(\d) bonus to attack rolls and damage rolls/.exec(text);
  if (weapon) {
    effects.push({ type: 'bonus', to: 'attack', value: Number(weapon[1]) });
    effects.push({ type: 'bonus', to: 'damage', value: Number(weapon[1]) });
  }
  const acAndSaves = /\+(\d) bonus to Armor Class and saving throws/.exec(text);
  const ac = /\+(\d) bonus to Armor Class/.exec(text);
  if (ac) effects.push({ type: 'bonus', to: 'armor-class', value: Number(ac[1]) });
  if (acAndSaves) effects.push({ type: 'bonus', to: 'saving-throw', value: Number(acAndSaves[1]) });
  const spellAttack = /\+(\d) bonus to spell attack rolls/.exec(text);
  if (spellAttack)
    effects.push({ type: 'bonus', to: 'spell-attack', value: Number(spellAttack[1]) });
  // "Your Constitution is 19 while you wear this amulet"
  const score =
    /Your (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)(?: score)? is (\d+) while/.exec(
      text,
    );
  if (score)
    effects.push({
      type: 'set-ability-score',
      ability: abilities[score[1]],
      value: Number(score[2]),
    });
  return effects;
}

// Variants whose text only says "the bonus is determined by the rarity" (Ammunition, +1):
// the bonus comes from the name
function withVariantBonus(raw: RawItem, kind: MagicItemKind, effects: Effect[]): Effect[] {
  const bonus = /, \+(\d)$|\+(\d)$/.exec(raw.name);
  if (!raw.variant || effects.length > 0 || !bonus) return effects;
  const value = Number(bonus[1] ?? bonus[2]);
  if (kind === 'weapon') {
    return [
      { type: 'bonus', to: 'attack', value },
      { type: 'bonus', to: 'damage', value },
    ];
  }
  if (kind === 'armor') return [{ type: 'bonus', to: 'armor-class', value }];
  if (kind === 'wand') return [{ type: 'bonus', to: 'spell-attack', value }];
  return effects;
}

type ExtraFile = Record<
  string,
  { forms?: { name: string; rarity: string; effects?: unknown; action?: unknown }[] }
>;

function toForms(
  index: string,
  extra: ExtraFile[string] | undefined,
  scope: Scope,
): MagicItemForm[] | undefined {
  if (!extra?.forms) return undefined;
  return extra.forms
    .map((f) => {
      if (!rarities.includes(f.rarity as Rarity))
        throw new Error(`${index}: unknown rarity "${f.rarity}"`);
      return {
        name: f.name,
        rarity: f.rarity as Rarity,
        ...(f.effects !== undefined && { effects: validateEffects(f.effects, index) }),
        ...(f.action !== undefined && { action: validateAction(f.action, index) }),
      };
    })
    .filter((f) => rarityInScope(f.rarity, scope));
}

export function parseMagicItem(
  raw: RawItem,
  parent: RawItem | undefined,
  extra: ExtraFile[string] | undefined,
  scope: Scope,
): MagicItem {
  const lines = cleanText(raw.desc)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  // First line: "Weapon (Any Simple or Martial)", "Wondrous Item", or "Weapon (Rare)" on variants
  const head = /^([A-Za-z ]+?)(?: \((.+)\))?$/.exec(lines[0]);
  const kind = head && kinds[head[1]];
  if (!kind) throw new Error(`${raw.index}: unknown item kind "${lines[0]}"`);
  const parentHead = parent && /\((.+)\)/.exec(cleanText(parent.desc).split('\n')[0]);
  const detail = head[2] && toRarity(head[2]) === 'varies' ? head[2] : parentHead?.[1];

  // Variants repeat their rarity on the second line ("Rare (+2)"): not description
  const description = lines.slice(1).filter((l) => toRarity(l) === 'varies');
  const rarity = toRarity(raw.rarity.name);

  return {
    index: raw.index,
    name: raw.name,
    kind,
    ...(detail && { appliesTo: detail }),
    rarity,
    attunement: raw.attunement,
    ...(raw['limited-to'] && { attunementBy: raw['limited-to'] }),
    ...(raw.variants.length > 0 && { variants: raw.variants.map((v) => v.index) }),
    ...(parent && { variantOf: parent.index }),
    description,
    effects:
      rarity === 'varies' ? [] : withVariantBonus(raw, kind, deriveEffects(description.join('\n'))),
    ...(extra?.forms && { forms: toForms(raw.index, extra, scope) }),
  };
}

// Keeps the items up to the scope's rarity. Items with forms keep the forms in scope; generic
// items (Weapon, +1/+2/+3) keep the variants in scope.
export function parseMagicItems(raw: unknown, extraFile: unknown, scope: Scope): MagicItem[] {
  if (!Array.isArray(raw)) throw new Error('magic items file must contain an array');
  const items = raw as RawItem[];
  const extra = extraFile as ExtraFile;
  const parentOf = new Map(items.flatMap((p) => p.variants.map((v) => [v.index, p] as const)));

  const parsed = items.map((i) => parseMagicItem(i, parentOf.get(i.index), extra[i.index], scope));
  const kept = new Set(
    parsed
      .filter((i) =>
        i.rarity === 'varies' ? !i.forms || i.forms.length > 0 : rarityInScope(i.rarity, scope),
      )
      .map((i) => i.index),
  );
  // A generic item is kept when one of its variants is
  for (const i of parsed) if (i.variants?.some((v) => kept.has(v))) kept.add(i.index);

  for (const index of Object.keys(extra)) {
    if (!items.some((i) => i.index === index))
      throw new Error(`magic-item-effects.json: unknown item "${index}"`);
  }
  return parsed
    .filter((i) => kept.has(i.index))
    .map((i) => (i.variants ? { ...i, variants: i.variants.filter((v) => kept.has(v)) } : i));
}
