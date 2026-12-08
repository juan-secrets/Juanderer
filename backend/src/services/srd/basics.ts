// Parsers for the small SRD 5.2 reference lists, from the 5e-bits/5e-database format.
// Pure functions only: no file or database access.
import { abilityScoreIndexes, type AbilityScore } from './backgrounds';

export interface AbilityScoreEntry {
  index: AbilityScore;
  name: string; // "Strength"
  abbreviation: string; // "STR"
  description: string;
  skills: string[]; // skill indexes using this ability
}

export interface Skill {
  index: string;
  name: string;
  ability: AbilityScore;
  description: string;
}

// Damage types and magic schools share this shape
export interface DescribedEntry {
  index: string;
  name: string;
  description: string;
}

export interface Language {
  index: string;
  name: string;
  // Standard languages can be picked at character creation; rare ones need a feature
  rare: boolean;
  note?: string;
}

export interface Alignment {
  index: string;
  name: string;
  abbreviation: string;
  description: string;
}

interface RawRef {
  index: string;
  name: string;
}

function asArray<T>(raw: unknown, what: string): T[] {
  if (!Array.isArray(raw)) throw new Error(`${what} file must contain an array`);
  return raw as T[];
}

function toAbility(index: string): AbilityScore {
  if (!abilityScoreIndexes.includes(index as AbilityScore)) {
    throw new Error(`unknown ability score "${index}"`);
  }
  return index as AbilityScore;
}

export function parseAbilityScores(raw: unknown): AbilityScoreEntry[] {
  type Raw = {
    index: string;
    name: string;
    full_name: string;
    description: string;
    skills: RawRef[];
  };
  return asArray<Raw>(raw, 'ability scores').map((a) => ({
    index: toAbility(a.index),
    name: a.full_name,
    abbreviation: a.name,
    description: a.description,
    skills: a.skills.map((s) => s.index),
  }));
}

export function parseSkills(raw: unknown): Skill[] {
  type Raw = { index: string; name: string; description: string; ability_score: RawRef };
  return asArray<Raw>(raw, 'skills').map((s) => ({
    index: s.index,
    name: s.name,
    ability: toAbility(s.ability_score.index),
    description: s.description,
  }));
}

export function parseDescribed(what: string) {
  return (raw: unknown): DescribedEntry[] =>
    asArray<DescribedEntry>(raw, what).map(({ index, name, description }) => ({
      index,
      name,
      description,
    }));
}

// The SRD 5.2 lists Druidic with the rare languages; the source marks it as standard
const rareLanguageFixes = new Set(['druidic']);

export function parseLanguages(raw: unknown): Language[] {
  type Raw = { index: string; name: string; is_rare: boolean; note: string };
  return asArray<Raw>(raw, 'languages').map((l) => ({
    index: l.index,
    name: l.name,
    rare: l.is_rare || rareLanguageFixes.has(l.index),
    ...(l.note && { note: l.note }),
  }));
}

export function parseAlignments(raw: unknown): Alignment[] {
  return asArray<Alignment>(raw, 'alignments').map(
    ({ index, name, abbreviation, description }) => ({
      index,
      name,
      abbreviation,
      description,
    }),
  );
}
