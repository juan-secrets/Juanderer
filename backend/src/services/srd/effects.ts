// The structured effect format read by the rules engine ("rules are data, not code").
// Used by conditions and feats; later by spells, class features and monsters.
// Only mechanics are described; anything else stays text for the GM to apply.
import { abilityScoreIndexes, type AbilityScore } from './backgrounds';
import type { FeatCategory } from './feats';

export type Roll = 'attack' | 'ability-check' | 'saving-throw' | 'initiative';

// Extra requirement for an effect to apply
export type When =
  | 'attacker-within-5ft'
  | 'attacker-beyond-5ft'
  | 'source-in-sight' // the creature or effect that caused the condition
  | 'target-is-not-source'
  | 'attacker-cannot-see-target'
  | 'target-cannot-see-self'
  | 'target-grappled-by-self'
  | 'ranged-weapon'
  | 'wearing-armor'
  | 'two-handed-melee-weapon' // a Melee weapon with Two-Handed or Versatile, held in two hands
  | 'light-weapon-extra-attack';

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
      // Only for rolls made to avoid or end this condition (Brave: Frightened)
      condition?: string;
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
  // `damage`: a damage type index ("fire"), or "all"
  | { type: 'resistance'; damage: string }
  | { type: 'condition-immunity'; condition: string }
  // Exhaustion: value multiplied by the current level
  | { type: 'd20-penalty'; perLevel: number }
  | { type: 'speed-penalty'; perLevel: number }
  // Flat bonus to a roll or to Armor Class
  | {
      type: 'bonus';
      to: 'initiative' | 'attack' | 'damage' | 'armor-class';
      value: number | 'proficiency-bonus' | 'ability-modifier';
      when?: When;
    }
  // Damage dice: roll twice and keep either (Savage Attacker), once per turn
  | { type: 'roll-damage-twice'; per: 'turn' }
  // Damage dice: treat lower results as this value (Great Weapon Fighting: 1 and 2 count as 3)
  | { type: 'damage-die-minimum'; value: number; when: When }
  // Reroll a die showing `on` (Halfling Luck: a 1 on a D20 Test) and keep the new roll
  | { type: 'reroll'; roll: 'd20-test'; on: number }
  | { type: 'sense'; sense: 'darkvision'; range: number }
  // Base walking Speed becomes this value (Wood Elf: 35)
  | { type: 'speed'; value: number }
  // Hit Point maximum increases by this much per character level (Dwarven Toughness)
  | { type: 'hit-points'; perLevel: number }
  | { type: 'heroic-inspiration'; on: 'long-rest' }
  // Knows this spell without taking it from a class (lineage spells)
  | { type: 'innate-spell'; spell: string }

  // --- Choices made by the player, checked by the character creation wizard ---

  // Raise ability scores. `amounts` lists the allowed splits: [[2], [1, 1]] means "+2 to one
  // ability, or +1 to two". `abilities` limits which ones (all six when absent).
  | { type: 'ability-increase'; amounts: number[][]; abilities?: AbilityScore[]; max: number }
  // `from` limits the choice (Keen Senses: Insight, Perception or Survival)
  | { type: 'proficiency-choice'; count: number; kinds: ('skill' | 'tool')[]; from?: string[] }
  | { type: 'feat-choice'; category: FeatCategory }
  // Ability used for the spells of a trait or feat, chosen by the player
  | { type: 'spellcasting-ability-choice'; abilities: AbilityScore[] }
  // Learn spells from one class spell list, chosen among `lists`
  | {
      type: 'learn-spells';
      lists: string[];
      cantrips: number;
      level1: number;
      abilityChoices: AbilityScore[];
      freeCastsPerLongRest: number;
    };

const rolls: Roll[] = ['attack', 'ability-check', 'saving-throw', 'initiative'];
const whens: When[] = [
  'attacker-within-5ft',
  'attacker-beyond-5ft',
  'source-in-sight',
  'target-is-not-source',
  'attacker-cannot-see-target',
  'target-cannot-see-self',
  'target-grappled-by-self',
  'ranged-weapon',
  'wearing-armor',
  'two-handed-melee-weapon',
  'light-weapon-extra-attack',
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

function isOneOf<T>(value: unknown, allowed: readonly T[]): boolean {
  return allowed.includes(value as T);
}

function isAbilityList(value: unknown, required = false): boolean {
  if (value === undefined) return !required;
  return (
    Array.isArray(value) && value.length > 0 && value.every((a) => isOneOf(a, abilityScoreIndexes))
  );
}

const isOptionalWhen = (value: unknown) => value === undefined || isOneOf(value, whens);
const isPositiveInt = (value: unknown) => Number.isInteger(value) && (value as number) > 0;
const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;

function isValid(e: Record<string, unknown>): boolean {
  switch (e.type) {
    case 'includes':
    case 'condition-immunity':
      return typeof e.condition === 'string';
    case 'roll-mode':
      return (
        isOneOf(e.roll, rolls) &&
        isOneOf(e.mode, ['advantage', 'disadvantage']) &&
        isOneOf(e.who, ['self', 'attackers']) &&
        isAbilityList(e.abilities) &&
        isOptionalWhen(e.when) &&
        (e.condition === undefined || typeof e.condition === 'string')
      );
    case 'auto-fail':
      return (
        isOneOf(e.roll, ['ability-check', 'saving-throw']) &&
        isAbilityList(e.abilities) &&
        (e.requires === undefined || isOneOf(e.requires, ['sight', 'hearing']))
      );
    case 'cannot':
      return isOneOf(e.what, cannotDo);
    case 'speed-zero':
      return true;
    case 'crawl-only':
      return e.standUpCost === 'half-speed';
    case 'critical-hit-against':
      return isOneOf(e.when, whens);
    case 'resistance':
      return typeof e.damage === 'string';
    case 'd20-penalty':
    case 'speed-penalty':
      return isPositiveInt(e.perLevel);
    case 'bonus':
      return (
        isOneOf(e.to, ['initiative', 'attack', 'damage', 'armor-class']) &&
        (typeof e.value === 'number' ||
          isOneOf(e.value, ['proficiency-bonus', 'ability-modifier'])) &&
        isOptionalWhen(e.when)
      );
    case 'roll-damage-twice':
      return e.per === 'turn';
    case 'damage-die-minimum':
      return isPositiveInt(e.value) && isOneOf(e.when, whens);
    case 'reroll':
      return e.roll === 'd20-test' && isPositiveInt(e.on);
    case 'sense':
      return e.sense === 'darkvision' && isPositiveInt(e.range);
    case 'speed':
      return isPositiveInt(e.value);
    case 'hit-points':
      return isPositiveInt(e.perLevel);
    case 'heroic-inspiration':
      return e.on === 'long-rest';
    case 'innate-spell':
      return typeof e.spell === 'string';
    case 'feat-choice':
      return isOneOf(e.category, ['origin', 'general', 'fighting-style', 'epic-boon']);
    case 'spellcasting-ability-choice':
      return isAbilityList(e.abilities, true);
    case 'ability-increase':
      return (
        Array.isArray(e.amounts) &&
        e.amounts.length > 0 &&
        e.amounts.every(
          (split) => Array.isArray(split) && split.length > 0 && split.every(isPositiveInt),
        ) &&
        isAbilityList(e.abilities) &&
        isPositiveInt(e.max)
      );
    case 'proficiency-choice':
      return (
        isPositiveInt(e.count) &&
        Array.isArray(e.kinds) &&
        e.kinds.length > 0 &&
        e.kinds.every((k) => isOneOf(k, ['skill', 'tool'])) &&
        (e.from === undefined ||
          (Array.isArray(e.from) && e.from.every((f) => typeof f === 'string')))
      );
    case 'learn-spells':
      return (
        Array.isArray(e.lists) &&
        e.lists.length > 0 &&
        e.lists.every((l) => typeof l === 'string') &&
        isCount(e.cantrips) &&
        isCount(e.level1) &&
        isAbilityList(e.abilityChoices, true) &&
        isCount(e.freeCastsPerLongRest)
      );
    default:
      return false;
  }
}

// Throws when an effect does not follow the format; `where` names its owner in the message
export function validateEffects(effects: unknown, where: string): Effect[] {
  if (!Array.isArray(effects)) throw new Error(`${where}: effects must be an array`);
  for (const effect of effects) {
    if (typeof effect !== 'object' || effect === null || !isValid(effect)) {
      throw new Error(`${where}: invalid effect ${JSON.stringify(effect)}`);
    }
  }
  return effects as Effect[];
}
