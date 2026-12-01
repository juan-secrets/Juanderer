// Feats: the SRD text (5e-bits format) plus their mechanical effects and player choices, written
// by us in data/feat-effects.json. Pure functions only.
import { abilityScoreIndexes, type AbilityScore } from './backgrounds';
import { validateEffects, type Effect } from './effects';
import type { Scope } from './scope';
import { parseRules, type Rule } from './text';

export type FeatCategory = 'origin' | 'general' | 'fighting-style' | 'epic-boon';

export interface Feat {
  index: string;
  name: string;
  // origin: from a background at level 1; general: from level 4; fighting-style: from a class
  // feature; epic-boon: level 19
  category: FeatCategory;
  prerequisites: {
    minLevel?: number;
    // At least one of these scores must be reached ("Strength or Dexterity 13+")
    abilityScores?: { ability: AbilityScore; min: number }[];
    // A class feature the character must have ("Fighting Style")
    feature?: string;
  };
  repeatable: boolean;
  repeatableRule?: string; // "...you must choose a different spell list each time."
  rules: Rule[];
  effects: Effect[];
}

interface RawFeat {
  index: string;
  name: string;
  type: string;
  description: string;
  repeatable?: string;
  prerequisites?: { minimum_level?: number; feature_named?: string };
  prerequisite_options?: {
    type: string;
    from: { options: { ability_score: { index: string }; minimum_score: number }[] };
  };
}

type EffectsFile = Record<string, { effects: unknown }>;

const categories: FeatCategory[] = ['origin', 'general', 'fighting-style', 'epic-boon'];

function toAbility(index: string, feat: string): AbilityScore {
  if (!abilityScoreIndexes.includes(index as AbilityScore)) {
    throw new Error(`${feat}: unknown ability score "${index}"`);
  }
  return index as AbilityScore;
}

export function parseFeat(raw: RawFeat, effects: unknown): Feat {
  if (!categories.includes(raw.type as FeatCategory)) {
    throw new Error(`${raw.index}: unknown feat type "${raw.type}"`);
  }
  const prerequisites: Feat['prerequisites'] = {};
  if (raw.prerequisites?.minimum_level) prerequisites.minLevel = raw.prerequisites.minimum_level;
  if (raw.prerequisites?.feature_named) prerequisites.feature = raw.prerequisites.feature_named;
  if (raw.prerequisite_options) {
    if (raw.prerequisite_options.type !== 'ability-scores') {
      throw new Error(`${raw.index}: unsupported prerequisite "${raw.prerequisite_options.type}"`);
    }
    prerequisites.abilityScores = raw.prerequisite_options.from.options.map((o) => ({
      ability: toAbility(o.ability_score.index, raw.index),
      min: o.minimum_score,
    }));
  }

  // Repeatable text is either "You can take this feat more than once." or that plus a rule
  const repeatableRule = raw.repeatable
    ?.replace('You can take this feat more than once', '')
    .replace(/^[.,]\s*(but\s*)?/, '')
    .trim();

  return {
    index: raw.index,
    name: raw.name,
    category: raw.type as FeatCategory,
    prerequisites,
    repeatable: raw.repeatable !== undefined,
    ...(repeatableRule && { repeatableRule }),
    rules: parseRules(raw.description, raw.name),
    effects: validateEffects(effects, raw.index),
  };
}

// Keeps only the feats a character can take within the scope (no Epic Boons at level 5)
export function parseFeats(raw: unknown, effectsFile: unknown, scope: Scope): Feat[] {
  if (!Array.isArray(raw)) throw new Error('feats file must contain an array');
  const effects = effectsFile as EffectsFile;
  const inScope = (raw as RawFeat[]).filter(
    (f) => (f.prerequisites?.minimum_level ?? 1) <= scope.maxCharacterLevel,
  );

  const feats = inScope.map((f) => {
    if (!effects[f.index]) throw new Error(`feat "${f.index}" has no entry in feat-effects.json`);
    return parseFeat(f, effects[f.index].effects);
  });

  for (const index of Object.keys(effects)) {
    if (!feats.some((f) => f.index === index)) {
      throw new Error(`feat-effects.json: "${index}" is not an imported feat`);
    }
  }
  return feats;
}
