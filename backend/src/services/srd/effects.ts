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
  | 'light-weapon-extra-attack'
  | 'not-wearing-heavy-armor'
  | 'no-armor-no-shield';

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

// A number read from the class table at the character's level: { column: "weaponMastery" }
export interface ColumnValue {
  column: string;
}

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
      // Only for ability checks with these skills (Remarkable Athlete: Athletics)
      skills?: string[];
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
      to: 'initiative' | 'attack' | 'damage' | 'armor-class' | 'saving-throw' | 'spell-attack';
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
  | { type: 'extra-attack'; attacks: number } // attacks per Attack action
  | { type: 'critical-range'; min: number } // Improved Critical: 19
  // Add half the Proficiency Bonus (rounded down) to rolls without proficiency (Jack of All Trades)
  | { type: 'half-proficiency'; roll: 'ability-check' }
  // Armor Class without armor: base + these modifiers (Unarmored Defense); `shield`: allowed or not
  | { type: 'armor-class-formula'; base: number; abilities: AbilityScore[]; shield: boolean }
  // `value` may come from a column of the class table (Monk: unarmoredMovementBonus)
  | { type: 'speed-bonus'; value: number | ColumnValue; when?: When }
  | { type: 'language'; language: string }
  // The score becomes this value, unless it is already higher (Amulet of Health: Constitution 19)
  | { type: 'set-ability-score'; ability: AbilityScore; value: number }
  | { type: 'proficiency'; proficiency: string } // proficiency index ("heavy-armor")
  // Spells always prepared from that class level (domain, oath, patron spells)
  | { type: 'always-prepared'; level: number; spells: string[] }

  // --- Choices made by the player, checked by the character creation wizard ---
  | { type: 'subclass-choice' }
  | { type: 'weapon-mastery-choice'; count: number | ColumnValue }
  // `from` limits the skills (Scholar: Arcana, History...)
  | { type: 'expertise-choice'; count: number; from?: string[] }
  // Extra cantrips from the class spell list
  | { type: 'cantrip-choice'; count: number }
  | { type: 'language-choice'; count: number }
  // Pick one option, each with its own effects (Divine Order: Protector or Thaumaturge)
  | { type: 'option-choice'; options: { name: string; effects: Effect[] }[] }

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
  'not-wearing-heavy-armor',
  'no-armor-no-shield',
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
const isStringList = (value: unknown) =>
  Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === 'string');
const isOptionalStringList = (value: unknown) => value === undefined || isStringList(value);
const isColumn = (value: unknown) =>
  typeof value === 'object' && value !== null && typeof (value as ColumnValue).column === 'string';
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
        (e.condition === undefined || typeof e.condition === 'string') &&
        isOptionalStringList(e.skills)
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
        isOneOf(e.to, [
          'initiative',
          'attack',
          'damage',
          'armor-class',
          'saving-throw',
          'spell-attack',
        ]) &&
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
    case 'extra-attack':
      return isPositiveInt(e.attacks);
    case 'critical-range':
      return isPositiveInt(e.min) && (e.min as number) <= 20;
    case 'half-proficiency':
      return e.roll === 'ability-check';
    case 'armor-class-formula':
      return (
        isPositiveInt(e.base) && isAbilityList(e.abilities, true) && typeof e.shield === 'boolean'
      );
    case 'speed-bonus':
      return (isPositiveInt(e.value) || isColumn(e.value)) && isOptionalWhen(e.when);
    case 'language':
      return typeof e.language === 'string';
    case 'set-ability-score':
      return isOneOf(e.ability, abilityScoreIndexes) && isPositiveInt(e.value);
    case 'always-prepared':
      return isPositiveInt(e.level) && isStringList(e.spells);
    case 'subclass-choice':
      return true;
    case 'weapon-mastery-choice':
      return isPositiveInt(e.count) || isColumn(e.count);
    case 'expertise-choice':
      return isPositiveInt(e.count) && isOptionalStringList(e.from);
    case 'cantrip-choice':
    case 'language-choice':
      return isPositiveInt(e.count);
    case 'proficiency':
      return typeof e.proficiency === 'string';
    case 'option-choice':
      return (
        Array.isArray(e.options) &&
        e.options.length > 1 &&
        e.options.every(
          (o) =>
            typeof o === 'object' &&
            o !== null &&
            typeof o.name === 'string' &&
            Array.isArray(o.effects) &&
            o.effects.every(
              (x: unknown) =>
                typeof x === 'object' && x !== null && isValid(x as Record<string, unknown>),
            ),
        )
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
