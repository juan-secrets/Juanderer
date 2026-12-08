// Classes, subclasses, class level tables and class features, from the 5e-bits format.
// Feature effects and player choices come from data/class-feature-effects.json (ours).
// Pure functions only.
import {
  abilityScoreIndexes,
  toPackage,
  type AbilityScore,
  type EquipmentPackage,
  type RawEquipmentOption,
} from './backgrounds';
import { validateEffects, type Effect } from './effects';
import type { Scope } from './scope';
import { cleanText, parseRules, type Rule } from './text';

export interface ClassEntry {
  index: string;
  name: string;
  hitDie: number; // 12 for d12
  // `all`: every listed ability matters (Monk: Dexterity and Wisdom); `one`: either (Fighter)
  primaryAbilities: { abilities: AbilityScore[]; need: 'all' | 'one' };
  savingThrows: AbilityScore[];
  proficiencies: string[]; // proficiency indexes, saving throws excluded
  proficiencyChoices: { choose: number; description: string; from: string[] }[];
  startingEquipment: { description: string; packages: EquipmentPackage[] };
  multiclass: {
    prerequisites: { ability: AbilityScore; min: number }[];
    need: 'all' | 'one';
    proficiencies: string[];
    proficiencyChoices: { choose: number; description: string; from: string[] }[];
  };
  // full: Wizard, Cleric...; half: Paladin, Ranger; pact: Warlock (Pact Magic)
  spellcasting?: { ability: AbilityScore; kind: 'full' | 'half' | 'pact'; fromLevel: number };
  subclasses: string[];
}

export interface Subclass {
  index: string;
  name: string;
  class: string;
  summary: string;
  description: string;
}

export interface ClassLevel {
  index: string; // "wizard-3", or "champion-3" for subclass levels
  name: string; // "Wizard 3"
  class: string;
  subclass?: string;
  level: number;
  proficiencyBonus?: number; // absent on subclass levels
  features: string[];
  spellcasting?: { cantrips: number; prepared: number; slots: number[] }; // slots[0]: level 1 slots
  // Class columns: { rageCount: 3, sneakAttack: "2d6", martialArtsDie: "1d6", ... }
  columns: Record<string, number | string>;
}

export interface ClassFeature {
  index: string;
  name: string;
  class: string;
  subclass?: string;
  level: number;
  rules: Rule[];
  effects: Effect[];
}

interface RawRef {
  index: string;
}

interface RawChoice {
  desc?: string;
  choose: number;
  from: {
    options: (
      { option_type: 'reference'; item: RawRef } | { option_type: 'choice'; choice: RawChoice }
    )[];
  };
}

function asArray<T>(raw: unknown, what: string): T[] {
  if (!Array.isArray(raw)) throw new Error(`${what} file must contain an array`);
  return raw as T[];
}

function toAbility(index: string, where: string): AbilityScore {
  if (!abilityScoreIndexes.includes(index as AbilityScore)) {
    throw new Error(`${where}: unknown ability score "${index}"`);
  }
  return index as AbilityScore;
}

// Nested choices ("artisan's tools or a musical instrument") become one flat list
function choiceOptions(choice: RawChoice): string[] {
  return choice.from.options.flatMap((o) =>
    o.option_type === 'reference' ? [o.item.index] : choiceOptions(o.choice),
  );
}

function toChoices(choices: RawChoice[] | undefined) {
  return (choices ?? []).map((c) => {
    const description = cleanText(c.desc ?? '');
    const from = choiceOptions(c);
    return {
      choose: c.choose,
      description,
      from: /artisan/i.test(description) ? from.filter((f) => !notArtisansTools.includes(f)) : from,
    };
  });
}

// --- Fixes, checked against the SRD 5.2 text ---

const spellcastingKinds: Record<string, 'full' | 'half' | 'pact'> = {
  bard: 'full',
  cleric: 'full',
  druid: 'full',
  sorcerer: 'full',
  wizard: 'full',
  paladin: 'half',
  ranger: 'half',
  warlock: 'pact',
};

// Not artisan's tools, though the source lists them as such in the Monk's tool choice
const notArtisansTools = ['disguise-kit', 'forgery-kit'];

// --- Classes ---

export function parseClasses(raw: unknown): ClassEntry[] {
  type RawScore = { ability_score: RawRef; minimum_score: number };
  type Raw = {
    index: string;
    name: string;
    hit_die: number;
    primary_ability: {
      desc: string;
      ability_scores?: RawRef[];
      ability_score_options?: { from: { options: { item: RawRef }[] } };
    };
    saving_throws: RawRef[];
    proficiencies: RawRef[];
    proficiency_choices: RawChoice[];
    starting_equipment_options: {
      desc: string;
      choose: number;
      from: { options: RawEquipmentOption[] };
    }[];
    multi_classing: {
      prerequisites?: RawScore[];
      prerequisite_options?: { from: { options: RawScore[] } };
      proficiencies?: RawRef[];
      proficiency_choices?: RawChoice[];
    };
    spellcasting?: { level: number; spellcasting_ability: RawRef };
    subclasses: RawRef[];
  };

  return asArray<Raw>(raw, 'classes').map((c) => {
    const primary = c.primary_ability.ability_scores
      ? {
          abilities: c.primary_ability.ability_scores.map((a) => toAbility(a.index, c.index)),
          need: 'all' as const,
        }
      : {
          abilities: c.primary_ability.ability_score_options!.from.options.map((o) =>
            toAbility(o.item.index, c.index),
          ),
          need: 'one' as const,
        };
    if (c.starting_equipment_options.length !== 1) {
      throw new Error(`${c.index}: expected exactly one starting equipment choice`);
    }
    const [equipment] = c.starting_equipment_options;
    const mc = c.multi_classing;
    const scores = mc.prerequisites ?? mc.prerequisite_options?.from.options ?? [];
    const kind = spellcastingKinds[c.index];
    if (c.spellcasting && !kind) throw new Error(`${c.index}: unknown kind of spellcasting`);

    return {
      index: c.index,
      name: c.name,
      hitDie: c.hit_die,
      primaryAbilities: primary,
      savingThrows: c.saving_throws.map((s) => toAbility(s.index, c.index)),
      proficiencies: c.proficiencies
        .map((p) => p.index)
        .filter((p) => !p.startsWith('saving-throw-')),
      proficiencyChoices: toChoices(c.proficiency_choices),
      startingEquipment: {
        description: cleanText(equipment.desc),
        packages: equipment.from.options.map(toPackage),
      },
      multiclass: {
        prerequisites: scores.map((s) => ({
          ability: toAbility(s.ability_score.index, c.index),
          min: s.minimum_score,
        })),
        need: mc.prerequisite_options ? 'one' : 'all',
        proficiencies: (mc.proficiencies ?? []).map((p) => p.index),
        proficiencyChoices: toChoices(mc.proficiency_choices),
      },
      ...(c.spellcasting && {
        spellcasting: {
          ability: toAbility(c.spellcasting.spellcasting_ability.index, c.index),
          kind,
          fromLevel: c.spellcasting.level,
        },
      }),
      subclasses: c.subclasses.map((s) => s.index),
    };
  });
}

export function parseSubclasses(raw: unknown): Subclass[] {
  type Raw = { index: string; name: string; class: RawRef; summary: string; description: string };
  return asArray<Raw>(raw, 'subclasses').map((s) => ({
    index: s.index,
    name: s.name,
    class: s.class.index,
    summary: cleanText(s.summary),
    description: cleanText(s.description),
  }));
}

// --- Level tables ---

// "rage_damage_bonus" -> "rageDamageBonus"
function camel(key: string): string {
  return key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
}

// Turns the class columns into numbers and dice: { dice_count: 2, dice_value: 6 } -> "2d6",
// a die column like martial_arts_die: 6 -> "1d6"
function toColumns(
  raw: Record<string, unknown> | undefined,
  where: string,
): Record<string, number | string> {
  const columns: Record<string, number | string> = {};
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (typeof value === 'number') {
      columns[camel(key)] = key.endsWith('_die') ? `1d${value}` : value;
    } else if (
      typeof value === 'object' &&
      value !== null &&
      'dice_count' in value &&
      'dice_value' in value
    ) {
      columns[camel(key)] = `${value.dice_count}d${value.dice_value}`;
    } else {
      throw new Error(`${where}: unsupported column ${key} ${JSON.stringify(value)}`);
    }
  }
  return columns;
}

export function parseClassLevels(raw: unknown, _extra: unknown, scope: Scope): ClassLevel[] {
  type Raw = {
    index: string;
    name: string;
    level: number;
    class: RawRef;
    subclass?: RawRef;
    prof_bonus?: number;
    features: RawRef[];
    spellcasting?: Record<string, number>;
    class_specific?: Record<string, unknown>;
  };
  return asArray<Raw>(raw, 'class levels')
    .filter((l) => l.level <= scope.maxCharacterLevel)
    .map((l) => {
      let spellcasting: ClassLevel['spellcasting'];
      if (l.spellcasting) {
        const slots = Array.from(
          { length: 9 },
          (_, i) => l.spellcasting![`spell_slots_level_${i + 1}`] ?? 0,
        );
        // Keep slots up to the highest level available
        while (slots.length > 0 && slots[slots.length - 1] === 0) slots.pop();
        spellcasting = {
          cantrips: l.spellcasting.cantrips_known ?? 0,
          prepared: l.spellcasting.prepared_spells ?? 0,
          slots,
        };
      }
      return {
        index: l.index,
        name: l.name,
        class: l.class.index,
        ...(l.subclass && { subclass: l.subclass.index }),
        level: l.level,
        ...(l.prof_bonus !== undefined && { proficiencyBonus: l.prof_bonus }),
        features: l.features.map((f) => f.index),
        ...(spellcasting && { spellcasting }),
        columns: toColumns(l.class_specific, l.index),
      };
    });
}

// --- Features ---

type EffectsFile = Record<string, { effects: unknown }>;

// Spells prepared from a level above the scope point to spells that are not imported
function inScope(effects: Effect[], scope: Scope): Effect[] {
  return effects
    .filter((e) => e.type !== 'always-prepared' || e.level <= scope.maxCharacterLevel)
    .map((e) =>
      e.type === 'option-choice'
        ? { ...e, options: e.options.map((o) => ({ ...o, effects: inScope(o.effects, scope) })) }
        : e,
    );
}

export function parseClassFeatures(
  raw: unknown,
  effectsFile: unknown,
  scope: Scope,
): ClassFeature[] {
  type Raw = {
    index: string;
    name: string;
    class: RawRef;
    subclass?: RawRef;
    level: RawRef;
    description: string;
  };
  const effects = effectsFile as EffectsFile;
  const features = asArray<Raw>(raw, 'class features')
    .map((f) => ({ raw: f, level: Number(f.level.index.split('-').pop()) }))
    .filter((f) => f.level <= scope.maxCharacterLevel)
    .map(({ raw: f, level }): ClassFeature => ({
      index: f.index,
      name: f.name,
      class: f.class.index,
      ...(f.subclass && { subclass: f.subclass.index }),
      level,
      rules: parseRules(cleanText(f.description), f.name),
      effects: inScope(validateEffects(effects[f.index]?.effects ?? [], f.index), scope),
    }));

  for (const index of Object.keys(effects)) {
    if (!features.some((f) => f.index === index)) {
      throw new Error(`class-feature-effects.json: "${index}" is not an imported class feature`);
    }
  }
  return features;
}
