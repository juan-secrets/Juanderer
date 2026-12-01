// Conditions: the SRD text (5e-bits format) plus their mechanical effects, written by us in
// data/condition-effects.json so the rules engine can apply them. Pure functions only.
import { abilityScoreIndexes, type AbilityScore } from './backgrounds';

// --- Effect format, read by the rules engine ---
// Only the mechanical parts are described; the rest stays text for the GM to apply.

export type Roll = 'attack' | 'ability-check' | 'saving-throw' | 'initiative';

// Extra requirement for an effect to apply
export type When =
  | 'attacker-within-5ft'
  | 'attacker-beyond-5ft'
  | 'source-in-sight' // the creature or effect that caused the condition
  | 'target-is-not-source'
  | 'attacker-cannot-see-target'
  | 'target-cannot-see-self';

export type CannotDo =
  | 'act'
  | 'bonus-action'
  | 'react'
  | 'concentrate'
  | 'speak'
  | 'see'
  | 'hear'
  | 'harm-source'
  | 'move-closer-to-source';

export type Effect =
  // Having this condition also gives another one (Paralyzed includes Incapacitated)
  | { type: 'includes'; condition: string }
  // `self`: rolls made by the creature; `attackers`: attack rolls made against it
  | {
      type: 'roll-mode';
      roll: Roll;
      mode: 'advantage' | 'disadvantage';
      who: 'self' | 'attackers';
      abilities?: AbilityScore[];
      when?: When;
    }
  | {
      type: 'auto-fail';
      roll: 'ability-check' | 'saving-throw';
      abilities?: AbilityScore[];
      requires?: 'sight' | 'hearing';
    }
  | { type: 'cannot'; what: CannotDo }
  | { type: 'speed-zero' }
  | { type: 'crawl-only'; standUpCost: 'half-speed' }
  | { type: 'critical-hit-against'; when: When }
  | { type: 'resistance'; damage: 'all' }
  | { type: 'condition-immunity'; condition: string }
  // Exhaustion: value multiplied by the current level
  | { type: 'd20-penalty'; perLevel: number }
  | { type: 'speed-penalty'; perLevel: number };

export interface Condition {
  index: string;
  name: string;
  // SRD text, one paragraph per rule: { title: "Speed 0", text: "Your Speed is 0..." }
  rules: { title: string; text: string }[];
  effects: Effect[];
  // Only for conditions that stack (Exhaustion)
  levels?: { max: number; deathAt: number; longRestRemoves: number };
}

// --- Validation of condition-effects.json ---

const rolls: Roll[] = ['attack', 'ability-check', 'saving-throw', 'initiative'];
const whens: When[] = [
  'attacker-within-5ft',
  'attacker-beyond-5ft',
  'source-in-sight',
  'target-is-not-source',
  'attacker-cannot-see-target',
  'target-cannot-see-self',
];
const cannotDo: CannotDo[] = [
  'act',
  'bonus-action',
  'react',
  'concentrate',
  'speak',
  'see',
  'hear',
  'harm-source',
  'move-closer-to-source',
];

function check(ok: boolean, where: string, effect: unknown): void {
  if (!ok) throw new Error(`${where}: invalid effect ${JSON.stringify(effect)}`);
}

function isOneOf<T>(value: unknown, allowed: readonly T[]): boolean {
  return allowed.includes(value as T);
}

function isAbilityList(value: unknown): boolean {
  return (
    value === undefined ||
    (Array.isArray(value) && value.every((a) => isOneOf(a, abilityScoreIndexes)))
  );
}

export function validateEffect(effect: Effect, where: string): Effect {
  const e = effect as Record<string, unknown>;
  switch (effect.type) {
    case 'includes':
    case 'condition-immunity':
      check(typeof e.condition === 'string', where, effect);
      break;
    case 'roll-mode':
      check(
        isOneOf(e.roll, rolls) &&
          isOneOf(e.mode, ['advantage', 'disadvantage']) &&
          isOneOf(e.who, ['self', 'attackers']) &&
          isAbilityList(e.abilities) &&
          (e.when === undefined || isOneOf(e.when, whens)),
        where,
        effect,
      );
      break;
    case 'auto-fail':
      check(
        isOneOf(e.roll, ['ability-check', 'saving-throw']) &&
          isAbilityList(e.abilities) &&
          (e.requires === undefined || isOneOf(e.requires, ['sight', 'hearing'])),
        where,
        effect,
      );
      break;
    case 'cannot':
      check(isOneOf(e.what, cannotDo), where, effect);
      break;
    case 'speed-zero':
      break;
    case 'crawl-only':
      check(e.standUpCost === 'half-speed', where, effect);
      break;
    case 'critical-hit-against':
      check(isOneOf(e.when, whens), where, effect);
      break;
    case 'resistance':
      check(e.damage === 'all', where, effect);
      break;
    case 'd20-penalty':
    case 'speed-penalty':
      check(typeof e.perLevel === 'number' && e.perLevel > 0, where, effect);
      break;
    default:
      check(false, where, effect);
  }
  return effect;
}

// --- Parsing ---

interface RawCondition {
  index: string;
  name: string;
  description: string;
}

type EffectsFile = Record<string, { effects: Effect[]; levels?: Condition['levels'] }>;

// "**Speed 0.** Your Speed is 0." -> { title: "Speed 0", text: "Your Speed is 0." }
const rulePattern = /^\*\*(.+?)\.\*\*\s*(.*)$/;

export function parseRules(description: string): Condition['rules'] {
  const rules: Condition['rules'] = [];
  // The first line is the "While you have the X condition..." introduction
  for (const line of description.split('\n').slice(1)) {
    const match = rulePattern.exec(line.trim());
    if (match) {
      const [, title, text] = match;
      // The source repeats some paragraphs (Petrified): keep each rule once
      if (!rules.some((r) => r.title === title && r.text === text)) rules.push({ title, text });
    } else if (rules.length > 0) {
      // Broken bold markers (Unconscious): the line continues the previous rule
      rules[rules.length - 1].text += ' ' + line.replace(/\*\*/g, '').trim();
    } else {
      throw new Error(`cannot read condition rule "${line}"`);
    }
  }
  return rules;
}

export function parseConditions(raw: unknown, effectsFile: unknown): Condition[] {
  if (!Array.isArray(raw)) throw new Error('conditions file must contain an array');
  const effects = effectsFile as EffectsFile;
  const conditions = (raw as RawCondition[]).map((c): Condition => {
    const extra = effects[c.index];
    if (!extra) throw new Error(`condition "${c.index}" has no entry in condition-effects.json`);
    return {
      index: c.index,
      name: c.name,
      rules: parseRules(c.description),
      effects: extra.effects.map((e) => validateEffect(e, c.index)),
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
