// Every SRD category the import knows, in import order.
// To add one: add its source file to data/manifest.json, write its parser, and add it here.
import { parseBackgrounds } from './backgrounds';
import {
  parseAbilityScores,
  parseAlignments,
  parseDescribed,
  parseLanguages,
  parseSkills,
} from './basics';
import { parseClasses, parseClassFeatures, parseClassLevels, parseSubclasses } from './classes';
import { parseConditions } from './conditions';
import { readDataFile } from './data';
import { parseMagicItems } from './magic-items';
import { parseMonsters, spellsCastByMonsters } from './monsters';
import { parseEquipment, parseEquipmentCategories, parseProficiencies } from './equipment';
import { parseFeats } from './feats';
import type { Scope } from './scope';
import { parseSpecies, parseSubspecies, parseTraits } from './species';
import { parseSpells } from './spells';

// Every parsed entry has at least these two fields
export interface SrdEntry {
  index: string;
  name: string;
}

export interface Category {
  name: string; // used in the database and the API: /api/srd/<name>
  label: string; // shown in the interface
  file: string; // a source file of data/manifest.json
  // Our own file completing the source one (for example condition effects), also in data/
  extraFile?: string;
  // May leave out entries outside the scope (for example feats above level 5)
  parse: (raw: unknown, extra: unknown, scope: Scope) => SrdEntry[];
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
  {
    name: 'conditions',
    label: 'Conditions',
    file: 'conditions.json',
    extraFile: 'condition-effects.json',
    parse: (raw, extra) => parseConditions(raw, extra),
  },
  {
    name: 'feats',
    label: 'Feats',
    file: 'feats.json',
    extraFile: 'feat-effects.json',
    parse: parseFeats,
  },
  { name: 'species', label: 'Species', file: 'species.json', parse: parseSpecies },
  { name: 'subspecies', label: 'Subspecies', file: 'subspecies.json', parse: parseSubspecies },
  {
    name: 'traits',
    label: 'Species traits',
    file: 'traits.json',
    extraFile: 'trait-effects.json',
    parse: (raw, extra) => parseTraits(raw, extra),
  },
  {
    name: 'weapon-properties',
    label: 'Weapon properties',
    file: 'weapon-properties.json',
    parse: parseDescribed('weapon properties'),
  },
  {
    name: 'weapon-masteries',
    label: 'Weapon masteries',
    file: 'weapon-masteries.json',
    parse: parseDescribed('weapon masteries'),
  },
  {
    name: 'equipment-categories',
    label: 'Equipment categories',
    file: 'equipment-categories.json',
    parse: parseEquipmentCategories,
  },
  {
    name: 'proficiencies',
    label: 'Proficiencies',
    file: 'proficiencies.json',
    parse: parseProficiencies,
  },
  { name: 'equipment', label: 'Equipment', file: 'equipment.json', parse: parseEquipment },
  {
    name: 'spells',
    label: 'Spells',
    file: 'spells.json',
    extraFile: 'spell-actions.json',
    // Also the spells cast by the monsters in scope
    parse: (raw, extra, scope) =>
      parseSpells(raw, extra, scope, spellsCastByMonsters(readDataFile('monsters.json'), scope)),
  },
  { name: 'classes', label: 'Classes', file: 'classes.json', parse: parseClasses },
  { name: 'subclasses', label: 'Subclasses', file: 'subclasses.json', parse: parseSubclasses },
  {
    name: 'class-levels',
    label: 'Class levels',
    file: 'class-levels.json',
    parse: parseClassLevels,
  },
  {
    name: 'class-features',
    label: 'Class features',
    file: 'class-features.json',
    extraFile: 'class-feature-effects.json',
    parse: parseClassFeatures,
  },
  {
    name: 'magic-items',
    label: 'Magic items',
    file: 'magic-items.json',
    extraFile: 'magic-item-effects.json',
    parse: parseMagicItems,
  },
  { name: 'monsters', label: 'Monsters', file: 'monsters.json', parse: parseMonsters },
  { name: 'backgrounds', label: 'Backgrounds', file: 'backgrounds.json', parse: parseBackgrounds },
];

export function findCategory(name: string): Category | undefined {
  return categories.find((c) => c.name === name);
}
