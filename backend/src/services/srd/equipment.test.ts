import { describe, expect, it } from 'vitest';
import type { Equipment } from 'juanderer-shared';
import { parseEquipment, parseEquipmentCategories, parseProficiencies } from './equipment';
import { readDataFile } from './importer';

const equipment = parseEquipment(readDataFile('equipment.json'));
const categories = parseEquipmentCategories(readDataFile('equipment-categories.json'));
const proficiencies = parseProficiencies(readDataFile('proficiencies.json'));
const item = Object.fromEntries(equipment.map((e) => [e.index, e])) as Record<string, Equipment>;

describe('SRD equipment', () => {
  it('has the 182 items, 38 of them weapons and 13 armor', () => {
    expect(equipment).toHaveLength(182);
    expect(equipment.filter((e) => e.weapon)).toHaveLength(38);
    expect(equipment.filter((e) => e.armor)).toHaveLength(13);
  });

  it('reads weapons', () => {
    expect(item.longsword.weapon).toEqual({
      category: 'martial',
      kind: 'melee',
      damage: { dice: '1d8', type: 'slashing' },
      versatileDamage: { dice: '1d10', type: 'slashing' },
      properties: ['versatile'],
      mastery: 'sap',
    });
    expect(item.longbow.weapon).toMatchObject({
      kind: 'ranged',
      range: { normal: 150, long: 600 },
      ammunition: 'arrows',
    });
    expect(item.dagger.weapon?.throwRange).toEqual({ normal: 20, long: 60 });
    expect(item.blowgun.weapon?.damage.dice).toBe('1');
    expect(item.lance.weapon?.note).toBe('Two-handed unless mounted');
  });

  it('uses the SRD 5.2 stats for the Sling and the Trident', () => {
    expect(item.sling.weapon?.damage).toEqual({ dice: '1d4', type: 'bludgeoning' });
    expect(item.trident.weapon).toMatchObject({
      damage: { dice: '1d8', type: 'piercing' },
      versatileDamage: { dice: '1d10', type: 'piercing' },
    });
  });

  it('reads armor and shields', () => {
    expect(item['leather-armor'].armor).toMatchObject({
      category: 'light',
      baseAc: 11,
      addDex: true,
    });
    expect(item['leather-armor'].armor).not.toHaveProperty('maxDex');
    expect(item.breastplate.armor).toMatchObject({ category: 'medium', baseAc: 14, maxDex: 2 });
    expect(item['plate-armor'].armor).toMatchObject({
      category: 'heavy',
      baseAc: 18,
      addDex: false,
      strengthMinimum: 15,
      stealthDisadvantage: true,
    });
    expect(item.shield.armor).toMatchObject({ category: 'shield', baseAc: 2 });
    // The source files Hide Armor under Light Armor too
    expect(item['hide-armor'].armor).toMatchObject({ category: 'medium', baseAc: 12, maxDex: 2 });
  });

  it('reads tools, packs and prices', () => {
    expect(item['thieves-tools'].tool).toEqual({
      ability: 'dex',
      uses: [
        { action: 'Pick a lock', dc: 15 },
        { action: 'Disarm a trap', dc: 15 },
      ],
      crafts: [],
    });
    expect(item['explorers-pack'].contents).toContainEqual({ item: 'rations', quantity: 10 });
    expect(item.arrows).toMatchObject({ bundleSize: 20, storage: 'quiver' });
    expect(item.club).toMatchObject({ cost: { amount: 1, unit: 'sp' }, costInCp: 10 });
    expect(item['plate-armor'].costInCp).toBe(150000);
  });

  it('leaves out the magic item categories (magic items store their kind)', () => {
    expect(categories).toHaveLength(25);
    expect(categories.map((c) => c.index)).not.toContain('potions');
  });

  it('reads proficiencies and what they cover', () => {
    expect(proficiencies).toHaveLength(74);
    const byIndex = Object.fromEntries(proficiencies.map((p) => [p.index, p]));
    expect(byIndex['light-armor']).toMatchObject({
      type: 'armor',
      grants: { category: 'equipment-categories', index: 'light-armor' },
    });
    expect(byIndex.longswords.grants).toEqual({ category: 'equipment', index: 'longsword' });
    expect(byIndex['saving-throw-dex'].grants).toEqual({
      category: 'ability-scores',
      index: 'dex',
    });
    expect(byIndex['herbalism-kit'].type).toBe('tool');
  });

  it('rejects unknown prices and dice', () => {
    const base = { index: 'x', name: 'X', equipment_categories: [], weight: 1 };
    expect(() => parseEquipment([{ ...base, cost: { quantity: 1, unit: 'pp' } }])).toThrow(
      'unknown coin "pp"',
    );
    const weapon = {
      ...base,
      cost: { quantity: 1, unit: 'gp' },
      equipment_categories: [{ index: 'simple-weapons' }],
      damage: { damage_dice: 'd6', damage_type: { index: 'fire' } },
      mastery: { index: 'vex' },
    };
    expect(() => parseEquipment([weapon])).toThrow('invalid damage dice "d6"');
  });
});
