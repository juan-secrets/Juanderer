import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseBackgrounds } from './backgrounds';

const raw: unknown = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, 'data', 'backgrounds.json'), 'utf8'),
);
const backgrounds = parseBackgrounds(raw);
const byIndex = Object.fromEntries(backgrounds.map((b) => [b.index, b]));

describe('parseBackgrounds (SRD 5.2 data file)', () => {
  it('contains the four SRD 5.2 backgrounds', () => {
    expect(backgrounds.map((b) => b.name)).toEqual(['Acolyte', 'Criminal', 'Sage', 'Soldier']);
  });

  it('gives every background three ability scores, one feat and two skills', () => {
    for (const b of backgrounds) {
      expect(b.abilityScores).toHaveLength(3);
      expect(b.feat.index).toBeTruthy();
      expect(b.skillProficiencies).toHaveLength(2);
    }
  });

  it('reads Acolyte like the SRD', () => {
    expect(byIndex.acolyte).toMatchObject({
      abilityScores: ['int', 'wis', 'cha'],
      feat: { index: 'magic-initiate', note: 'Cleric' },
      skillProficiencies: ['insight', 'religion'],
      toolProficiencies: ['calligraphers-supplies'],
      toolProficiencyChoices: [],
    });
  });

  it('fills the Magic Initiate list missing from the Sage source entry', () => {
    expect(byIndex.sage.feat).toEqual({
      index: 'magic-initiate',
      name: 'Magic Initiate',
      note: 'Wizard',
    });
  });

  it('lets the Soldier choose a gaming set proficiency', () => {
    expect(byIndex.soldier.toolProficiencies).toEqual([]);
    expect(byIndex.soldier.toolProficiencyChoices).toEqual([
      expect.objectContaining({
        choose: 1,
        options: ['dice', 'dragonchess', 'playing-cards', 'three-dragon-ante'],
      }),
    ]);
  });

  it('offers an equipment package or 50 GP', () => {
    for (const b of backgrounds) {
      const [packageA, packageB] = b.equipment.packages;
      expect(b.equipment.packages).toHaveLength(2);
      expect(packageA.items.length).toBeGreaterThan(0);
      expect(packageB).toEqual({ items: [], gp: 50 });
    }
  });

  it('turns category references into a choice', () => {
    const acolyteItems = byIndex.acolyte.equipment.packages[0].items;
    expect(acolyteItems).toContainEqual({
      kind: 'category',
      index: 'holy-symbols',
      name: 'Holy Symbols',
      count: 1,
    });
    expect(acolyteItems).toContainEqual({
      kind: 'item',
      index: 'parchment',
      name: 'Parchment',
      count: 10,
    });
    expect(byIndex.acolyte.equipment.packages[0].gp).toBe(8);

    const soldierItems = byIndex.soldier.equipment.packages[0].items;
    expect(soldierItems).toContainEqual({
      kind: 'category',
      index: 'gaming-sets',
      name: 'Gaming Sets',
      count: 1,
    });
  });
});

describe('parseBackgrounds (bad input)', () => {
  it('rejects a file that is not an array', () => {
    expect(() => parseBackgrounds({})).toThrow('must contain an array');
  });

  it('rejects an unknown ability score', () => {
    const [acolyte] = raw as { ability_scores: { index: string }[] }[];
    const broken = structuredClone(acolyte);
    broken.ability_scores[0].index = 'luck';
    expect(() => parseBackgrounds([broken])).toThrow('unknown ability score "luck"');
  });
});
