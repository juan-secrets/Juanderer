import { describe, expect, it } from 'vitest';
import type { Spell } from 'juanderer-shared';
import { readDataFile } from './importer';
import { scope } from './scope';
import { parseSpells } from './spells';

const raw = readDataFile('spells.json');
const overrides = readDataFile('spell-actions.json');
const spells = parseSpells(raw, overrides, scope);
const spell = Object.fromEntries(spells.map((s) => [s.index, s])) as Record<string, Spell>;

describe('SRD spells (levels 1 to 5)', () => {
  it('keeps the 183 cantrips and spells up to 3rd level', () => {
    expect(spells).toHaveLength(183);
    expect(Math.max(...spells.map((s) => s.level))).toBe(3);
  });

  it('also keeps the spells monsters cast, flagged as monster-only', () => {
    const withMonsters = parseSpells(raw, overrides, scope, new Set(['dream', 'fireball']));
    expect(withMonsters).toHaveLength(184);
    expect(withMonsters.find((s) => s.index === 'dream')).toMatchObject({
      level: 5,
      monsterOnly: true,
    });
    expect(withMonsters.find((s) => s.index === 'fireball')).not.toHaveProperty('monsterOnly');
  });

  it('imports all 339 spells once the scope reaches level 20', () => {
    expect(parseSpells(raw, overrides, { ...scope, maxCharacterLevel: 20 })).toHaveLength(339);
  });

  it('reads casting time, range, components and duration', () => {
    expect(spell.fireball).toMatchObject({
      level: 3,
      school: 'evocation',
      classes: ['sorcerer', 'wizard'],
      castingTime: { unit: 'action', amount: 1 },
      range: { kind: 'distance', feet: 150 },
      components: { verbal: true, somatic: true, material: 'a ball of bat guano and sulfur' },
      duration: 'Instantaneous',
      concentration: false,
    });
    expect(spell.shield.castingTime).toMatchObject({
      unit: 'reaction',
      trigger: expect.stringMatching(/^which you take when you are hit/),
    });
    expect(spell['hold-person']).toMatchObject({ duration: '1 minute', concentration: true });
  });

  it('cleans the components glued to some ranges in the source', () => {
    for (const s of spells) expect(JSON.stringify(s.range)).not.toMatch(/Component/);
  });

  it('reads damage, save, area and slot scaling (Fireball)', () => {
    expect(spell.fireball.action).toEqual({
      save: { ability: 'dex', onSuccess: 'half' },
      areas: [{ shape: 'sphere', size: 20 }],
      damage: [{ dice: '8d6', type: 'fire' }],
      scaling: { by: 'slot-level', damage: '1d6' },
    });
  });

  it('reads cantrip scaling by character level (Fire Bolt)', () => {
    expect(spell['fire-bolt'].action).toEqual({
      attack: 'ranged',
      damage: [{ dice: '1d10', type: 'fire' }],
      scaling: { by: 'character-level', levels: [5, 11, 17], damage: '1d10' },
    });
    expect(spell['fire-bolt'].description.join(' ')).not.toMatch(/Cantrip Upgrade/);
    expect(spell['fire-bolt'].cantripUpgrade).toMatch(/^The damage increases by 1d10/);
  });

  it('reads healing, conditions and extra targets', () => {
    expect(spell['cure-wounds'].action).toEqual({
      healing: { dice: '2d8', addModifier: true },
      scaling: { by: 'slot-level', healing: '2d8' },
    });
    expect(spell['hold-person'].action).toEqual({
      save: { ability: 'wis', onSuccess: 'none' },
      conditions: ['paralyzed'],
      scaling: { by: 'slot-level', targets: 1 },
    });
  });

  it('reads a damage type chosen by the caster', () => {
    expect(spell['chromatic-orb'].action?.damage).toEqual([
      { dice: '3d8', typeChoices: ['acid', 'cold', 'fire', 'lightning', 'poison', 'thunder'] },
    ]);
  });

  it('does not mistake an advantage on saves for a save to make (Haste)', () => {
    expect(spell.haste.action).toBeUndefined();
  });

  it('applies the corrections of spell-actions.json', () => {
    expect(spell['magic-missile'].action).toMatchObject({
      projectiles: 3,
      scaling: { by: 'slot-level', projectiles: 1 },
    });
    expect(spell['heat-metal'].action).not.toHaveProperty('save');
    expect(spell['see-invisibility'].action).toBeUndefined();
  });

  it('rejects a correction for a spell that is not imported, or an invalid one', () => {
    expect(() => parseSpells(raw, { wish: null }, scope)).toThrow(
      '"wish" is not an imported spell',
    );
    expect(() =>
      parseSpells(raw, { fireball: { areas: [{ shape: 'star', size: 5 }] } }, scope),
    ).toThrow('fireball: invalid action (areas.0.shape)');
  });
});
