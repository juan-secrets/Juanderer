// Shapes of the SRD entries served by /api/srd: the contracts of juanderer-shared.
// Type-only imports: no schema code ends up in the browser bundle.
export type {
  AbilityScore,
  Action,
  ClassEntry,
  ClassFeature,
  ClassLevel,
  Equipment,
  MagicItem,
  Monster,
  MonsterAction,
  Species,
  Spell,
  Subclass,
  Subspecies,
  Trait,
} from 'juanderer-shared';

// Fields every entry has, for pages that show any category
export interface Entry {
  index: string;
  name: string;
  [field: string]: unknown;
}
