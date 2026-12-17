import { describe, expect, it } from 'vitest';
import type { Monster } from 'juanderer-shared';
import { readDataFile } from './importer';
import { parseMonsters, spellsCastByMonsters } from './monsters';
import { scope } from './scope';

const raw = readDataFile('monsters.json');
const monsters = parseMonsters(raw, undefined, scope);
const monster = Object.fromEntries(monsters.map((m) => [m.index, m])) as Record<string, Monster>;

describe('SRD monsters (up to CR 8)', () => {
  it('keeps the 278 monsters up to CR 8, and all 341 without a limit', () => {
    expect(monsters).toHaveLength(278);
    expect(Math.max(...monsters.map((m) => m.challengeRating))).toBe(8);
    expect(parseMonsters(raw, undefined, { ...scope, maxChallengeRating: 30 })).toHaveLength(341);
  });

  it('reads the stat block (Goblin Warrior)', () => {
    expect(monster['goblin-warrior']).toMatchObject({
      sizes: ['Small'],
      creatureType: 'fey',
      armorClass: 15,
      armor: ['leather-armor', 'shield'],
      hitPoints: 10,
      hitDice: '3d6',
      speed: { walk: 30 },
      abilities: { str: 8, dex: 15, con: 10, int: 10, wis: 8, cha: 8 },
      skills: { stealth: 6 },
      senses: { passivePerception: 9, darkvision: 60 },
      languages: 'Common, Goblin',
      challengeRating: 0.25,
      xp: 50,
    });
  });

  it('reads attacks with their bonus, reach or range and damage', () => {
    const [scimitar, shortbow] = monster['goblin-warrior'].actions;
    expect(scimitar).toMatchObject({
      attack: { kind: 'melee', bonus: 4, reach: 5 },
      damage: [
        { dice: '1d6+2', type: 'slashing' },
        { dice: '1d4', type: 'slashing' },
      ],
    });
    expect(shortbow.attack).toEqual({ kind: 'ranged', bonus: 4, range: { normal: 80, long: 320 } });
  });

  it('reads saves, areas and recharges (Half-Dragon breath)', () => {
    const breath = monster['half-dragon'].actions.find((a) => a.name === 'Dragon’s Breath');
    expect(breath).toMatchObject({
      save: { ability: 'dex', dc: 14, onSuccess: 'half' },
      areas: [{ shape: 'cone', size: 30 }],
      uses: { recharge: 5 },
    });
  });

  it('reads multiattacks and the conditions an action gives', () => {
    const cloaker = monster.cloaker.actions;
    expect(cloaker[0].multiattack).toEqual({
      attacks: [
        { action: 'Attach', count: 1 },
        { action: 'Tail', count: 2 },
      ],
    });
    expect(cloaker.find((a) => a.name === 'Attach')?.conditions).toEqual(['blinded']);
  });

  it('reads multiattacks with free combinations or alternative routines', () => {
    expect(monster.assassin.actions[0].multiattack).toEqual({
      choose: 3,
      from: ['Shortsword', 'Light Crossbow'],
    });
    expect(monster['barbed-devil'].actions[0].multiattack).toEqual({
      routines: [
        [
          { action: 'Claws', count: 1 },
          { action: 'Tail', count: 1 },
        ],
        [{ action: 'Hurl Flame', count: 2 }],
      ],
    });
  });

  it('reads attacks counted per head, and saves whose DC changes', () => {
    expect(monster.hydra.actions[0].multiattack).toEqual({
      attacks: [{ action: 'Bite', count: 'heads' }],
    });
    // Undead Fortitude: DC 5 plus the damage taken
    expect(monster.zombie.traits[0].save).toEqual({ ability: 'con', onSuccess: 'none' });
  });

  it('reads swarms, flying and senses with notes', () => {
    expect(monster['swarm-of-bats']).toMatchObject({
      sizes: ['Large'],
      creatureType: 'beast',
      swarmOf: 'Tiny',
      speed: { walk: 5, fly: 30 },
    });
    const withNote = monsters.find((m) => m.senses.notes);
    expect(withNote?.senses.notes).toEqual(['unimpeded by magical darkness']);
  });

  it('lists the spells monsters cast, with their usage', () => {
    const couatl = monster.couatl.actions.find((a) => a.spellcasting);
    expect(couatl?.spellcasting).toMatchObject({ ability: 'wis', dc: 15 });
    expect(couatl?.spellcasting?.spells).toContainEqual({
      spell: 'detect-magic',
      usage: 'at-will',
    });
    expect(couatl?.spellcasting?.spells).toContainEqual({ spell: 'dream', usage: { perDay: 1 } });
    expect(spellsCastByMonsters(raw, scope).has('dream')).toBe(true);
  });
});
