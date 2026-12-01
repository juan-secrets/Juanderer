import { describe, expect, it } from 'vitest';
import {
  parseAbilityScores,
  parseAlignments,
  parseDescribed,
  parseLanguages,
  parseSkills,
} from './basics';
import { readDataFile } from './importer';

const abilityScores = parseAbilityScores(readDataFile('ability-scores.json'));
const skills = parseSkills(readDataFile('skills.json'));
const damageTypes = parseDescribed('damage types')(readDataFile('damage-types.json'));
const magicSchools = parseDescribed('magic schools')(readDataFile('magic-schools.json'));
const languages = parseLanguages(readDataFile('languages.json'));
const alignments = parseAlignments(readDataFile('alignments.json'));

describe('SRD basic lists', () => {
  it('has the six ability scores with full names', () => {
    expect(abilityScores.map((a) => a.index)).toEqual(['str', 'dex', 'con', 'int', 'wis', 'cha']);
    expect(abilityScores.find((a) => a.index === 'str')).toMatchObject({
      name: 'Strength',
      abbreviation: 'STR',
      skills: ['athletics'],
    });
  });

  it('has the 18 skills, each tied to an ability', () => {
    expect(skills).toHaveLength(18);
    expect(skills.find((s) => s.index === 'stealth')?.ability).toBe('dex');
  });

  it('has the 13 damage types and 8 schools of magic', () => {
    expect(damageTypes).toHaveLength(13);
    expect(damageTypes.map((d) => d.index)).toContain('radiant');
    expect(magicSchools).toHaveLength(8);
    expect(magicSchools.map((d) => d.index)).toContain('evocation');
  });

  it('splits languages into 10 standard and 9 rare, as in the SRD', () => {
    expect(languages.filter((l) => !l.rare)).toHaveLength(10);
    expect(languages.filter((l) => l.rare).map((l) => l.index)).toContain('druidic');
    expect(languages.find((l) => l.index === 'primordial')?.note).toMatch(/Aquan/);
    expect(languages.find((l) => l.index === 'common')).not.toHaveProperty('note');
  });

  it('has the 9 alignments plus unaligned', () => {
    expect(alignments).toHaveLength(10);
    expect(alignments.find((a) => a.index === 'lawful-good')?.abbreviation).toBe('LG');
  });

  it('rejects a skill tied to an unknown ability', () => {
    const broken = [{ index: 'x', name: 'X', description: '', ability_score: { index: 'luck' } }];
    expect(() => parseSkills(broken)).toThrow('unknown ability score "luck"');
  });
});
