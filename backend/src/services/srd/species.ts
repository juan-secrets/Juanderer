// Species, subspecies (lineages, ancestries, legacies) and their traits, from the 5e-bits format.
// Trait effects come from data/trait-effects.json (ours); lineage spells come from the source.
// Pure functions only.
import { validateAction, type Action } from './actions';
import { validateEffects, type Effect } from './effects';
import { parseRules, type Rule } from './text';

export type Size = 'Small' | 'Medium';

export interface Species {
  index: string;
  name: string;
  creatureType: string; // "Humanoid"
  // More than one: the player chooses (Human, Tiefling)
  sizes: Size[];
  speed: number;
  traits: string[];
  subspecies: string[];
}

export interface Subspecies {
  index: string;
  name: string;
  species: string;
  // Dragonborn ancestors: damage type of the Breath Weapon and resistance
  damageType?: string;
  // `level`: character level at which the trait is gained (lineage spells at 3 and 5)
  traits: { index: string; level: number }[];
}

export interface Trait {
  index: string;
  name: string;
  rules: Rule[];
  // Passive mechanics; empty for traits only described in text
  effects: Effect[];
  // Something the character does that needs rolls (Breath Weapon)
  action?: Action;
}

interface RawRef {
  index: string;
}

// --- Fixes, checked against the SRD 5.2 text ---

// Humans choose Small or Medium; the source only gives Medium
const sizeFixes: Record<string, Size[]> = { human: ['Small', 'Medium'] };
// The Draconic Ancestry trait (choose your dragon) is missing from the Dragonborn's traits
const traitFixes: Record<string, string[]> = { dragonborn: ['draconic-ancestry'] };

function asArray<T>(raw: unknown, what: string): T[] {
  if (!Array.isArray(raw)) throw new Error(`${what} file must contain an array`);
  return raw as T[];
}

function toSize(size: string, where: string): Size {
  if (size !== 'Small' && size !== 'Medium') throw new Error(`${where}: unknown size "${size}"`);
  return size;
}

export function parseSpecies(raw: unknown): Species[] {
  type Raw = {
    index: string;
    name: string;
    type: string;
    size?: string;
    size_options?: { from: { options: { size: string }[] } };
    speed: number;
    traits: RawRef[];
    subspecies?: RawRef[];
  };
  return asArray<Raw>(raw, 'species').map((s) => {
    const sizes =
      sizeFixes[s.index] ??
      (s.size_options
        ? s.size_options.from.options.map((o) => toSize(o.size, s.index))
        : [toSize(s.size ?? '', s.index)]);
    return {
      index: s.index,
      name: s.name,
      creatureType: s.type,
      sizes,
      speed: s.speed,
      traits: [...(traitFixes[s.index] ?? []), ...s.traits.map((t) => t.index)],
      subspecies: (s.subspecies ?? []).map((x) => x.index),
    };
  });
}

export function parseSubspecies(raw: unknown): Subspecies[] {
  type Raw = {
    index: string;
    name: string;
    species: RawRef;
    damage_type?: RawRef;
    traits: (RawRef & { level: number })[];
  };
  return asArray<Raw>(raw, 'subspecies').map((s) => ({
    index: s.index,
    name: s.name,
    species: s.species.index,
    ...(s.damage_type && { damageType: s.damage_type.index }),
    traits: s.traits.map((t) => ({ index: t.index, level: t.level })),
  }));
}

export function parseTraits(raw: unknown, effectsFile: unknown): Trait[] {
  type Raw = { index: string; name: string; description: string; spells?: { spell: RawRef }[] };
  const effects = effectsFile as Record<string, { effects: unknown; action?: unknown }>;
  const traits = asArray<Raw>(raw, 'traits').map((t): Trait => {
    const spells: Effect[] = (t.spells ?? []).map((s) => ({
      type: 'innate-spell',
      spell: s.spell.index,
    }));
    return {
      index: t.index,
      name: t.name,
      rules: parseRules(t.description, t.name),
      effects: [...validateEffects(effects[t.index]?.effects ?? [], t.index), ...spells],
      ...(effects[t.index]?.action !== undefined && {
        action: validateAction(effects[t.index].action, t.index),
      }),
    };
  });

  for (const index of Object.keys(effects)) {
    if (!traits.some((t) => t.index === index)) {
      throw new Error(`trait-effects.json: unknown trait "${index}"`);
    }
  }
  return traits;
}
