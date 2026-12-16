import { describe, expect, it } from 'vitest';
import type { ClassEntry, ClassFeature, ClassLevel } from 'juanderer-shared';
import { parseClasses, parseClassFeatures, parseClassLevels } from './classes';
import { readDataFile } from './importer';
import { scope } from './scope';

const classes = parseClasses(readDataFile('classes.json'));
const levels = parseClassLevels(readDataFile('class-levels.json'), undefined, scope);
const features = parseClassFeatures(
  readDataFile('class-features.json'),
  readDataFile('class-feature-effects.json'),
  scope,
);
const cls = Object.fromEntries(classes.map((c) => [c.index, c])) as Record<string, ClassEntry>;
const level = Object.fromEntries(levels.map((l) => [l.index, l])) as Record<string, ClassLevel>;
const feature = Object.fromEntries(features.map((f) => [f.index, f])) as Record<
  string,
  ClassFeature
>;

describe('SRD classes (levels 1 to 5)', () => {
  it('has the 12 classes, their tables for levels 1 to 5 and the level 3 subclass rows', () => {
    expect(classes).toHaveLength(12);
    expect(levels.filter((l) => !l.subclass)).toHaveLength(60);
    expect(levels.filter((l) => l.subclass)).toHaveLength(12);
    expect(features).toHaveLength(121);
  });

  it('imports every level and feature once the scope reaches level 20', () => {
    const all = { ...scope, maxCharacterLevel: 20 };
    expect(parseClassLevels(readDataFile('class-levels.json'), undefined, all)).toHaveLength(287);
    expect(
      parseClassFeatures(
        readDataFile('class-features.json'),
        readDataFile('class-feature-effects.json'),
        all,
      ),
    ).toHaveLength(232);
  });

  it('reads hit die, abilities, saving throws and proficiencies', () => {
    expect(cls.fighter).toMatchObject({
      hitDie: 10,
      primaryAbilities: { abilities: ['str', 'dex'], need: 'one' },
      savingThrows: ['str', 'con'],
    });
    expect(cls.monk.primaryAbilities).toEqual({ abilities: ['dex', 'wis'], need: 'all' });
    expect(cls.wizard.proficiencies).toEqual(['simple-weapons']);
    expect(cls.wizard.proficiencyChoices[0]).toMatchObject({
      choose: 2,
      from: expect.arrayContaining(['skill-arcana']),
    });
  });

  it('reads spellcasting and its kind', () => {
    expect(cls.wizard.spellcasting).toEqual({ ability: 'int', kind: 'full', fromLevel: 1 });
    expect(cls.paladin.spellcasting?.kind).toBe('half');
    expect(cls.warlock.spellcasting?.kind).toBe('pact');
    expect(cls.fighter.spellcasting).toBeUndefined();
  });

  it('reads multiclass prerequisites', () => {
    expect(cls.fighter.multiclass).toMatchObject({
      prerequisites: [
        { ability: 'str', min: 13 },
        { ability: 'dex', min: 13 },
      ],
      need: 'one',
    });
    expect(cls.paladin.multiclass.need).toBe('all');
  });

  it('reads starting equipment, with the Monk choosing a tool or an instrument', () => {
    expect(cls.fighter.startingEquipment.packages).toHaveLength(3);
    expect(cls.fighter.startingEquipment.packages[0].items).toContainEqual({
      kind: 'item',
      index: 'dungeoneer-pack',
      name: "Dungeoneer's Pack",
      count: 1,
    });
    expect(cls.monk.startingEquipment.packages[0].items).toContainEqual({
      kind: 'any-category',
      categories: [
        { index: 'artisans-tools', name: "Artisan's Tools" },
        { index: 'musical-instruments', name: 'Musical Instruments' },
      ],
      count: 1,
    });
    expect(cls.monk.proficiencyChoices[1].from).not.toContain('disguise-kit');
  });

  it('reads the class tables', () => {
    expect(level['rogue-3']).toMatchObject({
      proficiencyBonus: 2,
      columns: { sneakAttack: '2d6' },
    });
    expect(level['monk-2'].columns).toEqual({
      martialArtsDie: '1d6',
      focusPoints: 2,
      unarmoredMovementBonus: 10,
    });
    expect(level['wizard-5'].spellcasting).toEqual({ cantrips: 4, prepared: 9, slots: [4, 3, 2] });
    // Pact Magic: 2 slots, all of level 3
    expect(level['warlock-5'].spellcasting?.slots).toEqual([0, 0, 2]);
    expect(level['champion-3']).toMatchObject({ class: 'fighter', subclass: 'champion', level: 3 });
  });

  it('repairs the line breaks of the source text', () => {
    const text = feature['barbarian-unarmored-defense'].rules.map((r) => r.text).join(' ');
    expect(text).toMatch(/base Armor Class equals 10/);
    expect(JSON.stringify(features)).not.toMatch(/[a-z]- [a-z]/);
  });

  it('describes the choices of character creation and level-up', () => {
    expect(feature['wizard-subclass'].effects).toEqual([{ type: 'subclass-choice' }]);
    expect(feature['fighter-ability-score-improvement'].effects).toEqual([
      { type: 'feat-choice', category: 'general' },
    ]);
    expect(feature['fighter-weapon-mastery'].effects).toEqual([
      { type: 'weapon-mastery-choice', count: { column: 'weaponMastery' } },
    ]);
    expect(feature['cleric-divine-order'].effects[0]).toMatchObject({
      type: 'option-choice',
      options: [{ name: 'Protector' }, { name: 'Thaumaturge' }],
    });
  });

  it('describes passive features', () => {
    expect(feature['barbarian-unarmored-defense'].effects).toEqual([
      { type: 'armor-class-formula', base: 10, abilities: ['dex', 'con'], shield: true },
    ]);
    expect(feature['fighter-extra-attack'].effects).toEqual([{ type: 'extra-attack', attacks: 2 }]);
    expect(feature['champion-improved-critical'].effects).toEqual([
      { type: 'critical-range', min: 19 },
    ]);
  });

  it('keeps only the always-prepared spells reachable within the scope', () => {
    expect(feature['life-domain-spells'].effects).toEqual([
      {
        type: 'always-prepared',
        level: 3,
        spells: ['aid', 'bless', 'cure-wounds', 'lesser-restoration'],
      },
      { type: 'always-prepared', level: 5, spells: ['mass-healing-word', 'revivify'] },
    ]);
  });

  it('rejects effects for a feature that is not imported', () => {
    expect(() =>
      parseClassFeatures(
        readDataFile('class-features.json'),
        { 'wizard-wish': { effects: [] } },
        scope,
      ),
    ).toThrow('"wizard-wish" is not an imported class feature');
  });
});
