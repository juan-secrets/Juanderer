// Conditions: the SRD text (5e-bits format) plus their mechanical effects, written by us in
// data/condition-effects.json so the rules engine can apply them. Pure functions only.
import { validateEffects, type Effect } from './effects';
import { parseRules, type Rule } from './text';

export interface Condition {
  index: string;
  name: string;
  // SRD text, one paragraph per rule: { title: "Speed 0", text: "Your Speed is 0..." }
  rules: Rule[];
  effects: Effect[];
  // Only for conditions that stack (Exhaustion)
  levels?: { max: number; deathAt: number; longRestRemoves: number };
}

// --- Parsing ---

interface RawCondition {
  index: string;
  name: string;
  description: string;
}

type EffectsFile = Record<string, { effects: unknown; levels?: Condition['levels'] }>;

export function parseConditions(raw: unknown, effectsFile: unknown): Condition[] {
  if (!Array.isArray(raw)) throw new Error('conditions file must contain an array');
  const effects = effectsFile as EffectsFile;
  const conditions = (raw as RawCondition[]).map((c): Condition => {
    const extra = effects[c.index];
    if (!extra) throw new Error(`condition "${c.index}" has no entry in condition-effects.json`);
    return {
      index: c.index,
      name: c.name,
      rules: parseRules(c.description, c.name),
      effects: validateEffects(extra.effects, c.index),
      ...(extra.levels && { levels: extra.levels }),
    };
  });

  const known = new Set(conditions.map((c) => c.index));
  for (const index of Object.keys(effects)) {
    if (!known.has(index)) throw new Error(`condition-effects.json: unknown condition "${index}"`);
  }
  for (const c of conditions) {
    for (const e of c.effects) {
      if ((e.type === 'includes' || e.type === 'condition-immunity') && !known.has(e.condition)) {
        throw new Error(`${c.index}: refers to unknown condition "${e.condition}"`);
      }
    }
  }
  return conditions;
}
