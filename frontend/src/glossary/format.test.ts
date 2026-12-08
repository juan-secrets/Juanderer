import { describe, expect, it } from 'vitest';
// The real parsed SRD data, so the wording is checked against what the glossary shows
import { parseEquipment } from '../../../backend/src/services/srd/equipment';
import { readDataFile } from '../../../backend/src/services/srd/importer';
import { scope } from '../../../backend/src/services/srd/scope';
import { parseSpells } from '../../../backend/src/services/srd/spells';
import {
  castingTime,
  challengeRating,
  components,
  entryLink,
  firstSentence,
  humanize,
  howItPlays,
  matchingEquipment,
  modifier,
  ordinal,
  signed,
  spellLevel,
  spellRange,
} from './format';

const spells = parseSpells(
  readDataFile('spells.json'),
  readDataFile('spell-actions.json'),
  scope,
  new Set(['fireball']),
);
const spell = (index: string) => spells.find((s) => s.index === index)!;
const equipment = parseEquipment(readDataFile('equipment.json'));
const names = (items: { name: string }[]) => items.map((i) => i.name);

describe('glossary numbers and labels', () => {
  it('writes ability modifiers with a real minus sign', () => {
    expect(modifier(15)).toBe('+2');
    expect(modifier(10)).toBe('+0');
    expect(modifier(8)).toBe('−1');
    expect(signed(-3)).toBe('−3');
  });

  it('writes fractional challenge ratings as fractions', () => {
    expect(challengeRating(0.125)).toBe('1/8');
    expect(challengeRating(0.5)).toBe('1/2');
    expect(challengeRating(3)).toBe('3');
  });

  it('writes levels and indexes in words', () => {
    expect([1, 2, 3, 4].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th']);
    expect(spellLevel(0)).toBe('Cantrip');
    expect(spellLevel(3)).toBe('3rd level');
    expect(humanize('simple-weapons')).toBe('Simple weapons');
    expect(entryLink('spells', 'fireball')).toBe('#/glossary/spells/fireball');
  });

  it('keeps the first sentence of a feature', () => {
    expect(firstSentence('You gain a bonus. It lasts 1 minute.')).toBe('You gain a bonus.');
    expect(firstSentence('No full stop')).toBe('No full stop');
  });
});

describe('spell facts', () => {
  it('describes range, casting time and components', () => {
    expect(spellRange(spell('fireball').range)).toBe('150 ft');
    expect(spellRange(spell('cure-wounds').range)).toBe('Touch');
    expect(castingTime(spell('fireball').castingTime)).toBe('Action');
    expect(castingTime(spell('shield').castingTime)).toBe('Reaction');
    expect(components(spell('fireball').components)).toMatch(/^V, S, M \(.+\)$/);
  });
});

describe('how a spell plays', () => {
  it('walks through a save spell with an area', () => {
    expect(howItPlays(spell('fireball'))).toEqual([
      'Every creature in a 20-ft sphere makes a Dexterity saving throw against your spell save DC.',
      'Failed save: 8d6 fire damage. Success: half as much.',
      'Higher spell slot: +1d6 damage for each slot level above 3rd.',
    ]);
  });

  it('walks through an attack cantrip that grows with level', () => {
    const steps = howItPlays(spell('fire-bolt'));
    expect(steps[0]).toBe('Make a ranged spell attack roll once against your target.');
    expect(steps[1]).toBe('On a hit: 1d10 fire damage.');
    expect(steps[2]).toMatch(
      /^Gets stronger as you level up: \+1d10 damage at levels 5, 11, 17\.$/,
    );
  });

  it('describes automatic projectiles and healing', () => {
    expect(howItPlays(spell('magic-missile'))[0]).toBe(
      'Send 3 projectiles; each hits automatically.',
    );
    expect(howItPlays(spell('cure-wounds')).join(' ')).toContain('regains');
  });

  it('has no steps for a spell without a structured action', () => {
    expect(howItPlays({ ...spell('fireball'), action: undefined })).toEqual([]);
  });
});

describe('what a magic item can be made from', () => {
  it('matches weapon families', () => {
    const melee = matchingEquipment('Any Melee Weapon', 'weapon', equipment);
    expect(names(melee)).toContain('Longsword');
    expect(names(melee)).not.toContain('Longbow');
    const simple = matchingEquipment('Any Simple Weapon', 'weapon', equipment);
    expect(names(simple)).toContain('Club');
    expect(names(simple)).not.toContain('Longsword');
  });

  it('matches named weapons and exclusions', () => {
    expect(
      names(matchingEquipment('Glaive, Greatsword, Longsword, or Scimitar', 'weapon', equipment)),
    ).toEqual(expect.arrayContaining(['Glaive', 'Greatsword', 'Longsword', 'Scimitar']));
    expect(names(matchingEquipment('Any Ammunition', 'weapon', equipment))).toContain('Arrows');
  });

  it('matches armor families and shields', () => {
    const armor = matchingEquipment('Any Medium or Heavy, Except Hide Armor', 'armor', equipment);
    expect(names(armor)).toContain('Plate Armor');
    expect(names(armor)).not.toContain('Hide Armor');
    expect(names(armor)).not.toContain('Leather Armor');
    expect(names(matchingEquipment('Shield', 'armor', equipment))).toEqual(['Shield']);
  });
});
