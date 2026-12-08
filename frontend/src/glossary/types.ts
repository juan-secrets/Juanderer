// Shapes of the SRD entries served by /api/srd, taken from the backend parsers.
// Type-only imports: nothing from the backend ends up in the browser bundle.
// To move to the planned `shared` workspace once it exists.
export type { Action } from '../../../backend/src/services/srd/actions';
export type { AbilityScore } from '../../../backend/src/services/srd/backgrounds';
export type {
  ClassEntry,
  ClassFeature,
  ClassLevel,
  Subclass,
} from '../../../backend/src/services/srd/classes';
export type { Equipment } from '../../../backend/src/services/srd/equipment';
export type { MagicItem } from '../../../backend/src/services/srd/magic-items';
export type { Monster, MonsterAction } from '../../../backend/src/services/srd/monsters';
export type { Spell } from '../../../backend/src/services/srd/spells';

// Fields every entry has
export interface Entry {
  index: string;
  name: string;
  [field: string]: unknown;
}
