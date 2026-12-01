import { describe, expect, it } from 'vitest';
import type { Background } from './backgrounds';
import type { AbilityScoreEntry, Skill } from './basics';
import { categories } from './categories';
import { parseAll } from './importer';

const parsed = Object.fromEntries(parseAll().map((c) => [c.name, c.entries]));
const indexes = (category: string) => new Set(parsed[category].map((e) => e.index));

describe('every SRD data file', () => {
  it('parses, with one file per category', () => {
    expect(Object.keys(parsed)).toEqual(categories.map((c) => c.name));
    for (const entries of Object.values(parsed)) expect(entries.length).toBeGreaterThan(0);
  });

  // Entries point to each other by index: a typo would break the rules engine silently
  it('only points to entries that exist', () => {
    const skills = indexes('skills');
    const abilities = indexes('ability-scores');

    for (const a of parsed['ability-scores'] as AbilityScoreEntry[]) {
      for (const skill of a.skills) expect(skills).toContain(skill);
    }
    for (const s of parsed.skills as Skill[]) expect(abilities).toContain(s.ability);
    for (const b of parsed.backgrounds as Background[]) {
      for (const ability of b.abilityScores) expect(abilities).toContain(ability);
      for (const skill of b.skillProficiencies) expect(skills).toContain(skill);
    }
  });
});
