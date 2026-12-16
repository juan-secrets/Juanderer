import { z } from 'zod';
import { AbilityScore, count, positiveInt } from './common';

// The structured effect format read by the rules engine ("rules are data, not code").
// Only mechanics are described; anything else stays text for the GM to apply.
// Strict objects: a misspelled field in our hand-written effect files is an error.

export const Roll = z.enum(['attack', 'ability-check', 'saving-throw', 'initiative']);
export type Roll = z.infer<typeof Roll>;

// Extra requirement for an effect to apply
export const When = z.enum([
  'attacker-within-5ft',
  'attacker-beyond-5ft',
  'source-in-sight', // the creature or effect that caused the condition
  'target-is-not-source',
  'attacker-cannot-see-target',
  'target-cannot-see-self',
  'target-grappled-by-self',
  'ranged-weapon',
  'wearing-armor',
  'two-handed-melee-weapon', // a Melee weapon with Two-Handed or Versatile, held in two hands
  'light-weapon-extra-attack',
  'not-wearing-heavy-armor',
  'no-armor-no-shield',
]);
export type When = z.infer<typeof When>;

export const CannotDo = z.enum([
  'act',
  'bonus-action',
  'react',
  'concentrate',
  'speak',
  'see',
  'hear',
  'harm-source',
  'move-closer-to-source',
]);
export type CannotDo = z.infer<typeof CannotDo>;

export const FeatCategory = z.enum(['origin', 'general', 'fighting-style', 'epic-boon']);
export type FeatCategory = z.infer<typeof FeatCategory>;

// A number read from the class table at the character's level: { column: "weaponMastery" }
export const ColumnValue = z.strictObject({ column: z.string().min(1) });
export type ColumnValue = z.infer<typeof ColumnValue>;

const abilities = () => z.array(AbilityScore).min(1);
const names = () => z.array(z.string()).min(1);
const effect = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.strictObject({ type: z.literal(type), ...shape });

// Every effect but the option choice below
const plainEffects = [
  // Having this condition also gives another one (Paralyzed includes Incapacitated)
  effect('includes', { condition: z.string() }),
  // `self`: rolls made by the creature; `attackers`: attack rolls made against it
  effect('roll-mode', {
    roll: Roll,
    mode: z.enum(['advantage', 'disadvantage']),
    who: z.enum(['self', 'attackers']),
    abilities: abilities().optional(),
    when: When.optional(),
    // Only for rolls made to avoid or end this condition (Brave: Frightened)
    condition: z.string().optional(),
    // Only for ability checks with these skills (Remarkable Athlete: Athletics)
    skills: names().optional(),
  }),
  effect('auto-fail', {
    roll: z.enum(['ability-check', 'saving-throw']),
    abilities: abilities().optional(),
    requires: z.enum(['sight', 'hearing']).optional(),
  }),
  effect('cannot', { what: CannotDo }),
  effect('speed-zero', {}),
  effect('crawl-only', { standUpCost: z.literal('half-speed') }),
  effect('critical-hit-against', { when: When }),
  // `damage`: a damage type index ("fire"), or "all"
  effect('resistance', { damage: z.string() }),
  effect('condition-immunity', { condition: z.string() }),
  // Exhaustion: value multiplied by the current level
  effect('d20-penalty', { perLevel: positiveInt() }),
  effect('speed-penalty', { perLevel: positiveInt() }),
  // Flat bonus to a roll or to Armor Class
  effect('bonus', {
    to: z.enum(['initiative', 'attack', 'damage', 'armor-class', 'saving-throw', 'spell-attack']),
    value: z.union([z.number(), z.enum(['proficiency-bonus', 'ability-modifier'])]),
    when: When.optional(),
  }),
  // Damage dice: roll twice and keep either (Savage Attacker), once per turn
  effect('roll-damage-twice', { per: z.literal('turn') }),
  // Damage dice: treat lower results as this value (Great Weapon Fighting: 1 and 2 count as 3)
  effect('damage-die-minimum', { value: positiveInt(), when: When }),
  // Reroll a die showing `on` (Halfling Luck: a 1 on a D20 Test) and keep the new roll
  effect('reroll', { roll: z.literal('d20-test'), on: positiveInt() }),
  effect('sense', { sense: z.literal('darkvision'), range: positiveInt() }),
  // Base walking Speed becomes this value (Wood Elf: 35)
  effect('speed', { value: positiveInt() }),
  // Hit Point maximum increases by this much per character level (Dwarven Toughness)
  effect('hit-points', { perLevel: positiveInt() }),
  effect('heroic-inspiration', { on: z.literal('long-rest') }),
  // Knows this spell without taking it from a class (lineage spells)
  effect('innate-spell', { spell: z.string() }),
  effect('extra-attack', { attacks: positiveInt() }), // attacks per Attack action
  effect('critical-range', { min: positiveInt().max(20) }), // Improved Critical: 19
  // Add half the Proficiency Bonus (rounded down) to rolls without proficiency (Jack of All Trades)
  effect('half-proficiency', { roll: z.literal('ability-check') }),
  // Armor Class without armor: base + these modifiers (Unarmored Defense); `shield`: allowed or not
  effect('armor-class-formula', {
    base: positiveInt(),
    abilities: abilities(),
    shield: z.boolean(),
  }),
  // `value` may come from a column of the class table (Monk: unarmoredMovementBonus)
  effect('speed-bonus', { value: z.union([positiveInt(), ColumnValue]), when: When.optional() }),
  effect('language', { language: z.string() }),
  // The score becomes this value, unless it is already higher (Amulet of Health: Constitution 19)
  effect('set-ability-score', { ability: AbilityScore, value: positiveInt() }),
  effect('proficiency', { proficiency: z.string() }), // proficiency index ("heavy-armor")
  // Spells always prepared from that class level (domain, oath, patron spells)
  effect('always-prepared', { level: positiveInt(), spells: names() }),

  // --- Choices made by the player, checked by the character creation wizard ---
  effect('subclass-choice', {}),
  effect('weapon-mastery-choice', { count: z.union([positiveInt(), ColumnValue]) }),
  // `from` limits the skills (Scholar: Arcana, History...)
  effect('expertise-choice', { count: positiveInt(), from: names().optional() }),
  // Extra cantrips from the class spell list
  effect('cantrip-choice', { count: positiveInt() }),
  effect('language-choice', { count: positiveInt() }),
  // Raise ability scores. `amounts` lists the allowed splits: [[2], [1, 1]] means "+2 to one
  // ability, or +1 to two". `abilities` limits which ones (all six when absent).
  effect('ability-increase', {
    amounts: z.array(z.array(positiveInt()).min(1)).min(1),
    abilities: abilities().optional(),
    max: positiveInt(),
  }),
  // `from` limits the choice (Keen Senses: Insight, Perception or Survival)
  effect('proficiency-choice', {
    count: positiveInt(),
    kinds: z.array(z.enum(['skill', 'tool'])).min(1),
    from: z.array(z.string()).optional(),
  }),
  effect('feat-choice', { category: FeatCategory }),
  // Ability used for the spells of a trait or feat, chosen by the player
  effect('spellcasting-ability-choice', { abilities: abilities() }),
  // Learn spells from one class spell list, chosen among `lists`
  effect('learn-spells', {
    lists: names(),
    cantrips: count(),
    level1: count(),
    abilityChoices: abilities(),
    freeCastsPerLongRest: count(),
  }),
] as const;

export const PlainEffect = z.discriminatedUnion('type', [...plainEffects]);
export type PlainEffect = z.infer<typeof PlainEffect>;

export const Effect = z.discriminatedUnion('type', [
  ...plainEffects,
  // Pick one option, each with its own effects (Divine Order: Protector or Thaumaturge).
  // An option holds plain effects, never another choice of options.
  effect('option-choice', {
    options: z.array(z.strictObject({ name: z.string(), effects: z.array(PlainEffect) })).min(2),
  }),
]);
export type Effect = z.infer<typeof Effect>;
