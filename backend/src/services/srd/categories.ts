// Every SRD category the import knows, in import order.
// To add one: put its source file in data/, write its parser, and add it here.
import { parseBackgrounds } from './backgrounds';
import {
  parseAbilityScores,
  parseAlignments,
  parseDescribed,
  parseLanguages,
  parseSkills,
} from './basics';

// Every parsed entry has at least these two fields
export interface SrdEntry {
  index: string;
  name: string;
}

export interface Category {
  name: string; // used in the database and the API: /api/srd/<name>
  label: string; // shown in the interface
  file: string; // in data/
  parse: (raw: unknown) => SrdEntry[];
}

export const categories: Category[] = [
  {
    name: 'ability-scores',
    label: 'Ability scores',
    file: 'ability-scores.json',
    parse: parseAbilityScores,
  },
  { name: 'skills', label: 'Skills', file: 'skills.json', parse: parseSkills },
  {
    name: 'damage-types',
    label: 'Damage types',
    file: 'damage-types.json',
    parse: parseDescribed('damage types'),
  },
  {
    name: 'magic-schools',
    label: 'Magic schools',
    file: 'magic-schools.json',
    parse: parseDescribed('magic schools'),
  },
  { name: 'languages', label: 'Languages', file: 'languages.json', parse: parseLanguages },
  { name: 'alignments', label: 'Alignments', file: 'alignments.json', parse: parseAlignments },
  { name: 'backgrounds', label: 'Backgrounds', file: 'backgrounds.json', parse: parseBackgrounds },
];

export function findCategory(name: string): Category | undefined {
  return categories.find((c) => c.name === name);
}
