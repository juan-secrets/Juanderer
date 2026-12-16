import { z } from 'zod';
import { Rarity } from './common';
import {
  Background,
  ClassEntry,
  ClassFeature,
  ClassLevel,
  Feat,
  Species,
  Subclass,
  Subspecies,
  Trait,
} from './character';
import { Equipment, EquipmentCategory } from './equipment';
import { MagicItem } from './magic-items';
import { Monster } from './monsters';
import {
  AbilityScoreEntry,
  Alignment,
  Condition,
  DescribedEntry,
  Language,
  Proficiency,
  Skill,
} from './rules';
import { Spell } from './spells';

// The schema of each SRD category, by its name in the API (/api/srd/<name>). The import
// checks every entry against it, so what the API serves always matches these types.
export const srdSchemas = {
  'ability-scores': AbilityScoreEntry,
  skills: Skill,
  'damage-types': DescribedEntry,
  'magic-schools': DescribedEntry,
  languages: Language,
  alignments: Alignment,
  conditions: Condition,
  feats: Feat,
  species: Species,
  subspecies: Subspecies,
  traits: Trait,
  'weapon-properties': DescribedEntry,
  'weapon-masteries': DescribedEntry,
  'equipment-categories': EquipmentCategory,
  proficiencies: Proficiency,
  equipment: Equipment,
  spells: Spell,
  classes: ClassEntry,
  subclasses: Subclass,
  'class-levels': ClassLevel,
  'class-features': ClassFeature,
  'magic-items': MagicItem,
  monsters: Monster,
  backgrounds: Background,
};
export type SrdCategoryName = keyof typeof srdSchemas;
// The entry type of a category: SrdEntryOf<'spells'> is Spell
export type SrdEntryOf<C extends SrdCategoryName> = z.infer<(typeof srdSchemas)[C]>;

// GET /api/srd/version: which SRD data the database holds
export const SrdVersion = z.strictObject({
  srdVersion: z.string(),
  source: z.string(),
  sourceCommit: z.string(),
  counts: z.record(z.string(), z.number().int()),
  // What part of the SRD was imported; null for imports made before scopes existed
  scope: z
    .strictObject({
      maxCharacterLevel: z.number().int(),
      maxMagicItemRarity: Rarity.optional(),
      maxChallengeRating: z.number().optional(),
    })
    .nullable(),
  importedAt: z.iso.datetime(),
});
export type SrdVersion = z.infer<typeof SrdVersion>;

// GET /api/srd/categories: every category with its number of entries
export const SrdCategory = z.strictObject({
  name: z.string(),
  label: z.string(),
  count: z.number().int().nonnegative(),
});
export type SrdCategory = z.infer<typeof SrdCategory>;
