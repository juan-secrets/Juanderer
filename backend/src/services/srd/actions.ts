// The structured format for actions: things a creature does that need rolls (a spell, a Breath
// Weapon...). Read by the rules engine; anything it does not describe stays text for the GM.
import { abilityScoreIndexes, type AbilityScore } from './backgrounds';

export type AreaShape = 'sphere' | 'cone' | 'cube' | 'line' | 'cylinder' | 'emanation';

export interface Area {
  shape: AreaShape;
  size: number; // feet: radius (sphere, cylinder, emanation), length (cone, line) or side (cube)
  width?: number; // lines
}

export interface ActionDamage {
  dice: string; // "8d6", "1d4+1"
  // Damage type index; or `typeChoices` when the user picks it (Chromatic Orb)
  type?: string;
  typeChoices?: string[];
  addModifier?: boolean; // plus the spellcasting ability modifier (Spiritual Weapon)
}

export type Scaling =
  // Cast with a higher spell slot: add this for each slot level above the spell's level
  | { by: 'slot-level'; damage?: string; healing?: string; targets?: number; projectiles?: number }
  // Cantrips and Breath Weapon: add this at each of these character levels
  | { by: 'character-level'; levels: number[]; damage?: string; projectiles?: number };

export interface Action {
  attack?: 'melee' | 'ranged';
  // Beams, rays or darts, each with its own attack or damage roll (Magic Missile: 3)
  projectiles?: number;
  save?: {
    ability: AbilityScore;
    // Who sets the DC: absent for spells (the caster's spell save DC); an ability for
    // 8 + that ability's modifier + Proficiency Bonus (Breath Weapon: Constitution)
    dcAbility?: AbilityScore;
    // On a successful save: half damage, or nothing happens
    onSuccess: 'half' | 'none';
  };
  // More than one: the user chooses (Breath Weapon: Cone or Line)
  areas?: Area[];
  damage?: ActionDamage[];
  healing?: { dice: string; addModifier: boolean };
  // Conditions given on a failed save or a hit
  conditions?: string[];
  scaling?: Scaling;
  uses?: { count: number | 'proficiency-bonus'; per: 'long-rest' };
}

const shapes: AreaShape[] = ['sphere', 'cone', 'cube', 'line', 'cylinder', 'emanation'];
export const dicePattern = /^\d+(d\d+)?([+-]\d+)?$/;

const isDice = (v: unknown) => typeof v === 'string' && dicePattern.test(v);
const isAbility = (v: unknown) => abilityScoreIndexes.includes(v as AbilityScore);
const isPositiveInt = (v: unknown) => Number.isInteger(v) && (v as number) > 0;

function problems(a: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const known = [
    'attack',
    'projectiles',
    'save',
    'areas',
    'damage',
    'healing',
    'conditions',
    'scaling',
    'uses',
  ];
  for (const key of Object.keys(a)) if (!known.includes(key)) errors.push(`unknown field ${key}`);

  if (a.attack !== undefined && a.attack !== 'melee' && a.attack !== 'ranged')
    errors.push('attack');
  if (a.save !== undefined) {
    const s = a.save as Record<string, unknown>;
    if (!isAbility(s.ability) || (s.dcAbility !== undefined && !isAbility(s.dcAbility))) {
      errors.push('save ability');
    }
    if (s.onSuccess !== 'half' && s.onSuccess !== 'none') errors.push('save onSuccess');
  }
  if (a.areas !== undefined) {
    const areas = a.areas as Record<string, unknown>[];
    if (!Array.isArray(areas) || areas.length === 0) errors.push('areas');
    else if (!areas.every((x) => shapes.includes(x.shape as AreaShape) && isPositiveInt(x.size))) {
      errors.push('area');
    }
  }
  if (a.damage !== undefined) {
    const damage = a.damage as Record<string, unknown>[];
    // A fixed type, or a list of types to choose from
    const isTyped = (d: Record<string, unknown>) =>
      typeof d.type === 'string'
        ? d.typeChoices === undefined
        : Array.isArray(d.typeChoices) && d.typeChoices.every((t) => typeof t === 'string');
    const ok = (d: Record<string, unknown>) =>
      isDice(d.dice) &&
      isTyped(d) &&
      (d.addModifier === undefined || typeof d.addModifier === 'boolean');
    if (!Array.isArray(damage) || !damage.every(ok)) errors.push('damage');
  }
  if (a.healing !== undefined) {
    const h = a.healing as Record<string, unknown>;
    if (!isDice(h.dice) || typeof h.addModifier !== 'boolean') errors.push('healing');
  }
  if (a.conditions !== undefined) {
    if (!Array.isArray(a.conditions) || !a.conditions.every((c) => typeof c === 'string')) {
      errors.push('conditions');
    }
  }
  if (a.scaling !== undefined) {
    const s = a.scaling as Record<string, unknown>;
    if (s.by === 'slot-level') {
      const ok =
        (s.damage === undefined || isDice(s.damage)) &&
        (s.healing === undefined || isDice(s.healing)) &&
        (s.targets === undefined || isPositiveInt(s.targets)) &&
        (s.projectiles === undefined || isPositiveInt(s.projectiles));
      if (!ok) errors.push('scaling');
    } else if (s.by === 'character-level') {
      const levels = s.levels as unknown[];
      const ok =
        Array.isArray(levels) &&
        levels.every(isPositiveInt) &&
        (s.damage === undefined || isDice(s.damage)) &&
        (s.projectiles === undefined || isPositiveInt(s.projectiles)) &&
        (s.damage !== undefined || s.projectiles !== undefined);
      if (!ok) errors.push('scaling');
    } else errors.push('scaling');
  }
  if (a.uses !== undefined) {
    const u = a.uses as Record<string, unknown>;
    if ((u.count !== 'proficiency-bonus' && !isPositiveInt(u.count)) || u.per !== 'long-rest') {
      errors.push('uses');
    }
  }
  return errors;
}

// Throws when an action does not follow the format; `where` names its owner in the message
export function validateAction(action: unknown, where: string): Action {
  if (typeof action !== 'object' || action === null) throw new Error(`${where}: invalid action`);
  const errors = problems(action as Record<string, unknown>);
  if (errors.length > 0) {
    throw new Error(`${where}: invalid action (${errors.join(', ')}) ${JSON.stringify(action)}`);
  }
  return action as Action;
}
