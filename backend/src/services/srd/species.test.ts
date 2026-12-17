import { describe, expect, it } from 'vitest';
import type { Species, Trait } from 'juanderer-shared';
import { readDataFile } from './importer';
import { parseSpecies, parseSubspecies, parseTraits } from './species';

const species = parseSpecies(readDataFile('species.json'));
const subspecies = parseSubspecies(readDataFile('subspecies.json'));
const traits = parseTraits(readDataFile('traits.json'), readDataFile('trait-effects.json'));
const speciesBy = Object.fromEntries(species.map((s) => [s.index, s])) as Record<string, Species>;
const traitBy = Object.fromEntries(traits.map((t) => [t.index, t])) as Record<string, Trait>;

describe('SRD species', () => {
  it('has the 9 species, 24 subspecies and 67 traits', () => {
    expect(species.map((s) => s.name)).toEqual([
      'Dragonborn',
      'Dwarf',
      'Elf',
      'Gnome',
      'Goliath',
      'Halfling',
      'Human',
      'Orc',
      'Tiefling',
    ]);
    expect(subspecies).toHaveLength(24);
    expect(traits).toHaveLength(67);
  });

  it('reads size and speed, with a choice of size for Humans and Tieflings', () => {
    expect(speciesBy.goliath).toMatchObject({ sizes: ['Medium'], speed: 35 });
    expect(speciesBy.halfling.sizes).toEqual(['Small']);
    expect(speciesBy.human.sizes).toEqual(['Small', 'Medium']);
    expect(speciesBy.tiefling.sizes).toEqual(['Small', 'Medium']);
  });

  it('adds the missing Draconic Ancestry trait to Dragonborns', () => {
    expect(speciesBy.dragonborn.traits).toContain('draconic-ancestry');
  });

  it('gives lineage spells at character levels 1, 3 and 5', () => {
    const drow = subspecies.find((s) => s.index === 'elven-lineage-drow');
    expect(drow?.traits).toEqual([
      { index: 'darkvision-120', level: 1 },
      { index: 'lineage-spell-dancing-lights', level: 1 },
      { index: 'lineage-spell-faerie-fire', level: 3 },
      { index: 'lineage-spell-darkness', level: 5 },
    ]);
    expect(traitBy['lineage-spell-faerie-fire'].effects).toEqual([
      { type: 'innate-spell', spell: 'faerie-fire' },
    ]);
  });

  it('describes passive traits as effects', () => {
    expect(traitBy['darkvision-60'].effects).toEqual([
      { type: 'sense', sense: 'darkvision', range: 60 },
    ]);
    expect(traitBy['dwarven-toughness'].effects).toEqual([{ type: 'hit-points', perLevel: 1 }]);
    expect(traitBy.brave.effects).toEqual([
      {
        type: 'roll-mode',
        roll: 'saving-throw',
        mode: 'advantage',
        who: 'self',
        condition: 'frightened',
      },
    ]);
    expect(traitBy['keen-senses'].effects[0]).toMatchObject({
      type: 'proficiency-choice',
      from: ['insight', 'perception', 'survival'],
    });
  });

  it('describes Breath Weapon as an action', () => {
    expect(traitBy['draconic-breath-weapon-fire'].action).toEqual({
      save: { ability: 'dex', dcAbility: 'con', onSuccess: 'half' },
      areas: [
        { shape: 'cone', size: 15 },
        { shape: 'line', size: 30, width: 5 },
      ],
      damage: [{ dice: '1d10', type: 'fire' }],
      scaling: { by: 'character-level', levels: [5, 11, 17], damage: '1d10' },
      uses: { count: 'proficiency-bonus', per: 'long-rest' },
    });
  });

  // Activated abilities not described yet: the GM applies their text
  it('keeps only these traits as text for now', () => {
    const textOnly = traits.filter((t) => t.effects.length === 0 && !t.action).map((t) => t.index);
    expect(textOnly).toEqual([
      'adrenaline-rush',
      'draconic-ancestry',
      'draconic-flight',
      'giant-ancestry',
      'giant-ancestry-clouds-jaunt',
      'giant-ancestry-fires-burn',
      'giant-ancestry-frosts-chill',
      'giant-ancestry-hills-tumble',
      'giant-ancestry-stones-endurance',
      'giant-ancestry-storms-thunder',
      'halfling-nimbleness',
      'large-form',
      'naturally-stealthy',
      'relentless-endurance',
      'stonecunning',
      'trance',
    ]);
  });

  it('rejects effects for a trait that does not exist', () => {
    expect(() => parseTraits([], { wings: { effects: [] } })).toThrow('unknown trait "wings"');
  });
});
