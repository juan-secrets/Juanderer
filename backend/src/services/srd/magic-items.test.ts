import { describe, expect, it } from 'vitest';
import type { MagicItem } from 'juanderer-shared';
import { readDataFile } from './importer';
import { parseMagicItems } from './magic-items';
import { scope } from './scope';

const raw = readDataFile('magic-items.json');
const extra = readDataFile('magic-item-effects.json');
const items = parseMagicItems(raw, extra, scope);
const item = Object.fromEntries(items.map((i) => [i.index, i])) as Record<string, MagicItem>;

describe('SRD magic items (up to Rare)', () => {
  it('keeps the 175 items up to Rare, and all 262 without a limit', () => {
    expect(items).toHaveLength(175);
    expect(items.some((i) => i.rarity === 'very-rare' || i.rarity === 'legendary')).toBe(false);
    expect(parseMagicItems(raw, extra, { ...scope, maxMagicItemRarity: 'artifact' })).toHaveLength(
      262,
    );
  });

  it('reads kind, what the item applies to, rarity and attunement', () => {
    expect(item['cloak-of-protection']).toMatchObject({
      kind: 'wondrous-item',
      rarity: 'uncommon',
      attunement: true,
    });
    expect(item['adamantine-armor'].appliesTo).toBe('Any Medium or Heavy, Except Hide Armor');
    expect(item['pearl-of-power']).toMatchObject({ attunement: true, attunementBy: 'Spellcaster' });
  });

  it('links generic items and their variants, keeping the variants in scope', () => {
    expect(item.weapon).toMatchObject({ rarity: 'varies', variants: ['weapon-1', 'weapon-2'] });
    expect(item['weapon-2']).toMatchObject({
      rarity: 'rare',
      variantOf: 'weapon',
      appliesTo: 'Any Simple or Martial',
    });
    expect(item['weapon-3']).toBeUndefined();
    // Variants repeat their rarity on a line of their own: not part of the description
    expect(item['wand-of-the-war-mage-2'].description[0]).toMatch(/^While holding this wand/);
  });

  it('reads simple bonuses from the text', () => {
    expect(item['weapon-1'].effects).toEqual([
      { type: 'bonus', to: 'attack', value: 1 },
      { type: 'bonus', to: 'damage', value: 1 },
    ]);
    expect(item['cloak-of-protection'].effects).toEqual([
      { type: 'bonus', to: 'armor-class', value: 1 },
      { type: 'bonus', to: 'saving-throw', value: 1 },
    ]);
    expect(item['amulet-of-health'].effects).toEqual([
      { type: 'set-ability-score', ability: 'con', value: 19 },
    ]);
    // "The bonus is determined by the rarity": taken from the name
    expect(item['ammunition-1'].effects).toContainEqual({ type: 'bonus', to: 'attack', value: 1 });
  });

  it('gives no effects to items whose types differ (Ioun Stone)', () => {
    expect(item['ioun-stone'].effects).toEqual([]);
  });

  it('keeps the forms of an item that fit the scope (Potions of Healing)', () => {
    expect(item['potions-of-healing'].forms).toEqual([
      {
        name: 'Potion of Healing',
        rarity: 'common',
        action: { healing: { dice: '2d4+2', addModifier: false } },
      },
      {
        name: 'Potion of Healing (Greater)',
        rarity: 'uncommon',
        action: { healing: { dice: '4d4+4', addModifier: false } },
      },
      {
        name: 'Potion of Healing (Superior)',
        rarity: 'rare',
        action: { healing: { dice: '8d4+8', addModifier: false } },
      },
    ]);
  });

  it('repairs lost spaces in the text', () => {
    const all = parseMagicItems(raw, extra, { ...scope, maxMagicItemRarity: 'artifact' });
    const holy = all.find((i) => i.index === 'holy-avenger')?.description.join(' ');
    expect(holy).toMatch(/Radiant damage\. While you hold/);
    expect(holy).toMatch(/creates a 10-foot Emanation/);
  });

  it('rejects forms of unknown items or rarities', () => {
    expect(() => parseMagicItems(raw, { 'bag-of-tricks-2': {} }, scope)).toThrow('unknown item');
    const bad = { 'potions-of-healing': { forms: [{ name: 'X', rarity: 'mythic' }] } };
    expect(() => parseMagicItems(raw, bad, scope)).toThrow('unknown rarity "mythic"');
  });
});
