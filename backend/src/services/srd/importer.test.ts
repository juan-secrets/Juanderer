import { describe, expect, it } from 'vitest';
import type { Background } from './backgrounds';
import type { AbilityScoreEntry, Skill } from './basics';
import { categories } from './categories';
import type { Effect } from './effects';
import type { Feat } from './feats';
import type { Species, Subspecies } from './species';
import { parseAll } from './importer';

const all = parseAll();
const parsed = Object.fromEntries(all.map((c) => [c.name, c.entries]));
const indexes = (category: string) => new Set(parsed[category].map((e) => e.index));

describe('every SRD data file', () => {
  it('leaves out only what is outside the scope (the 7 Epic Boons)', () => {
    const skipped = Object.fromEntries(
      all.filter((c) => c.skipped).map((c) => [c.name, c.skipped]),
    );
    expect(skipped).toEqual({ feats: 7 });
  });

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
    const feats = new Map((parsed.feats as Feat[]).map((f) => [f.index, f]));
    for (const b of parsed.backgrounds as Background[]) {
      for (const ability of b.abilityScores) expect(abilities).toContain(ability);
      for (const skill of b.skillProficiencies) expect(skills).toContain(skill);

      // A background gives an origin feat; Magic Initiate (Cleric) must offer the Cleric list
      const feat = feats.get(b.feat.index);
      expect(feat?.category).toBe('origin');
      if (b.feat.note) {
        const spells = feat?.effects.find((e) => e.type === 'learn-spells');
        expect(spells?.lists).toContain(b.feat.note.toLowerCase());
      }
    }
  });

  it('links species, subspecies and traits both ways', () => {
    const traits = indexes('traits');
    const used = new Set<string>();
    const speciesList = parsed.species as Species[];

    for (const s of speciesList) {
      for (const t of s.traits) {
        expect(traits).toContain(t);
        used.add(t);
      }
    }
    for (const sub of parsed.subspecies as Subspecies[]) {
      const species = speciesList.find((s) => s.index === sub.species);
      expect(species?.subspecies).toContain(sub.index);
      if (sub.damageType) expect(indexes('damage-types')).toContain(sub.damageType);
      for (const t of sub.traits) {
        expect(traits).toContain(t.index);
        used.add(t.index);
      }
    }
    // No trait is left unused
    expect([...traits].filter((t) => !used.has(t))).toEqual([]);
  });

  it('only has effects that point to existing entries', () => {
    const effects = Object.values(parsed)
      .flat()
      .flatMap((e) => ('effects' in e ? (e.effects as Effect[]) : []));
    const conditions = indexes('conditions');
    const damageTypes = indexes('damage-types');
    const skills = indexes('skills');

    for (const e of effects) {
      if (e.type === 'includes' || e.type === 'condition-immunity') {
        expect(conditions).toContain(e.condition);
      }
      if (e.type === 'roll-mode' && e.condition) expect(conditions).toContain(e.condition);
      if (e.type === 'resistance' && e.damage !== 'all') expect(damageTypes).toContain(e.damage);
      if (e.type === 'proficiency-choice' && e.from) {
        for (const skill of e.from) expect(skills).toContain(skill);
      }
    }
  });
});
