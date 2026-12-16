// Monsters, from the 5e-bits format: stat blocks and their actions. Attack bonuses, damage, save
// DCs and uses are data in the source; areas and conditions are read from the action text.
// Pure functions only.
import type { AbilityScore, Monster, MonsterAction, MonsterSize, Scope } from 'juanderer-shared';
import { abilityScoreIndexes } from './backgrounds';
import { findArea, findConditions } from './spells';
import { cleanText } from './text';

interface RawRef {
  index: string;
}

type RawMultiattackOption =
  | { option_type: 'action'; action_name: string; count: number }
  | { option_type: 'multiple'; items: { action_name: string; count: number }[] };

interface RawAction {
  name: string;
  desc: string;
  attack_bonus?: number;
  dc?: { dc_type: RawRef; dc_value: number; success_type: string };
  damage?: { damage_dice: string; damage_type: RawRef }[];
  usage?: { type: string; times?: number; min_value?: number };
  multiattack_type?: 'actions' | 'action_options';
  // A number, or "Number of Heads" (Hydra)
  actions?: { action_name: string; count: number | string }[];
  action_options?: { choose: number; from: { options: RawMultiattackOption[] } };
  spellcasting?: {
    ability: RawRef;
    dc?: number;
    modifier?: number;
    spells: { index: string; usage?: { type: string; times?: number }; notes?: string }[];
  };
}

interface RawMonster {
  index: string;
  name: string;
  size: string;
  type: string;
  alignment: string;
  armor_class: { value: number; armor?: RawRef[] }[];
  hit_points: number;
  hit_points_roll: string;
  speed: Record<string, string | boolean>;
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
  proficiencies: { value: number; proficiency: RawRef }[];
  damage_resistances: string[];
  damage_vulnerabilities: string[];
  damage_immunities: string[];
  condition_immunities: RawRef[];
  senses: Record<string, string | number>;
  languages: string;
  challenge_rating: number;
  xp: number;
  proficiency_bonus: number;
  gear?: string;
  special_abilities?: RawAction[];
  actions?: RawAction[];
  bonus_actions?: RawAction[];
  reactions?: RawAction[];
  legendary_actions?: RawAction[];
  forms?: RawRef[];
}

const sizes: MonsterSize[] = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];

// How many times an attack is made: a number, or one per head (Hydra)
function attackCount(count: number | string, where: string): number | 'heads' {
  if (typeof count === 'number') return count;
  if (count === 'Number of Heads') return 'heads';
  throw new Error(`${where}: unknown attack count "${count}"`);
}

function toSize(text: string, where: string): MonsterSize {
  const size = (text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()) as MonsterSize;
  if (!sizes.includes(size)) throw new Error(`${where}: unknown size "${text}"`);
  return size;
}

function toAbility(index: string, where: string): AbilityScore {
  if (!abilityScoreIndexes.includes(index as AbilityScore)) {
    throw new Error(`${where}: unknown ability score "${index}"`);
  }
  return index as AbilityScore;
}

// "30 ft." -> 30; "120 ft. (unimpeded by magical darkness)" -> [120, "unimpeded by..."]
function feet(text: string, where: string): [number, string?] {
  const match = /^(\d+) ft\.(?: \((.+)\))?$/.exec(text);
  if (!match) throw new Error(`${where}: cannot read distance "${text}"`);
  return [Number(match[1]), match[2]];
}

const attackPattern =
  /^(Melee or Ranged|Melee|Ranged) Attack Roll: [+-]\d+[^,]*,(?: reach (\d+) ft\.)?(?: or)?(?: range (\d+)(?:\/(\d+))? ft\.)?/;

export function parseAction(raw: RawAction, where: string): MonsterAction {
  const text = cleanText(raw.desc);
  const action: MonsterAction = { name: raw.name, text };

  if (raw.attack_bonus !== undefined) {
    const match = attackPattern.exec(text);
    if (!match) throw new Error(`${where} ${raw.name}: cannot read attack "${text.slice(0, 60)}"`);
    const kinds = {
      Melee: 'melee',
      Ranged: 'ranged',
      'Melee or Ranged': 'melee-or-ranged',
    } as const;
    action.attack = {
      kind: kinds[match[1] as keyof typeof kinds],
      bonus: raw.attack_bonus,
      ...(match[2] && { reach: Number(match[2]) }),
      ...(match[3] && {
        range: { normal: Number(match[3]), ...(match[4] && { long: Number(match[4]) }) },
      }),
    };
    // A DC on an attack is the DC to escape its grapple
    if (raw.dc) action.escapeDc = raw.dc.dc_value;
  } else if (raw.dc) {
    action.save = {
      ability: toAbility(raw.dc.dc_type.index, where),
      dc: raw.dc.dc_value,
      onSuccess: raw.dc.success_type === 'half' ? 'half' : 'none',
    };
  }

  if (raw.damage?.length) {
    action.damage = raw.damage.map((d) => ({
      dice: d.damage_dice.replace(/ /g, ''),
      type: d.damage_type.index,
    }));
  }
  const area = findArea(text);
  if (area) action.areas = [area];
  const conditions = findConditions(text);
  if (conditions.length > 0) action.conditions = conditions;

  if (raw.usage) {
    const u = raw.usage;
    if (u.type === 'recharge on roll') action.uses = { recharge: u.min_value! };
    else if (u.type === 'per day') action.uses = { perDay: u.times! };
    else if (u.type === 'recharge after rest') action.uses = { rest: 'short-or-long' };
    else throw new Error(`${where} ${raw.name}: unknown usage "${u.type}"`);
  }

  if (raw.multiattack_type === 'actions') {
    action.multiattack = {
      attacks: raw.actions!.map((a) => ({
        action: a.action_name,
        count: attackCount(a.count, `${where} ${raw.name}`),
      })),
    };
  } else if (raw.multiattack_type === 'action_options') {
    const { choose, from } = raw.action_options!;
    const routines = from.options.map((o) =>
      o.option_type === 'multiple'
        ? o.items.map((i) => ({ action: i.action_name, count: i.count }))
        : [{ action: o.action_name, count: o.count }],
    );
    // "Any combination": each option repeats the total, split as the monster likes
    const anyCombination =
      choose > 1 && routines.every((r) => r.length === 1 && r[0].count === choose);
    action.multiattack = anyCombination
      ? { choose, from: routines.map((r) => r[0].action) }
      : { routines };
  }

  if (raw.spellcasting) {
    const sc = raw.spellcasting;
    action.spellcasting = {
      ability: toAbility(sc.ability.index, where),
      ...(sc.dc !== undefined && { dc: sc.dc }),
      ...(sc.modifier !== undefined && { attackBonus: sc.modifier }),
      spells: sc.spells.map((s) => ({
        spell: s.index,
        ...(s.usage?.type === 'at will' && { usage: 'at-will' as const }),
        ...(s.usage?.type === 'per day' && { usage: { perDay: s.usage.times! } }),
        ...(s.notes && { note: s.notes }),
      })),
    };
  }
  return action;
}

export function parseMonster(m: RawMonster): Monster {
  const swarm = /^swarm of (\w+) (\w+?)s?$/.exec(m.type);
  const speed: Monster['speed'] = { walk: 0 };
  for (const [key, value] of Object.entries(m.speed)) {
    if (key === 'hover') speed.hover = value === true;
    else if (['walk', 'fly', 'swim', 'climb', 'burrow'].includes(key)) {
      speed[key as 'walk'] = feet(String(value), m.index)[0];
    } else throw new Error(`${m.index}: unknown speed "${key}"`);
  }

  const senses: Monster['senses'] = { passivePerception: Number(m.senses.passive_perception) };
  for (const [key, value] of Object.entries(m.senses)) {
    if (key === 'passive_perception') continue;
    if (!['darkvision', 'blindsight', 'tremorsense', 'truesight'].includes(key)) {
      throw new Error(`${m.index}: unknown sense "${key}"`);
    }
    const [range, note] = feet(String(value), m.index);
    senses[key as 'darkvision'] = range;
    if (note) senses.notes = [...(senses.notes ?? []), note];
  }

  const savingThrows: Monster['savingThrows'] = {};
  const skills: Monster['skills'] = {};
  for (const p of m.proficiencies) {
    if (p.proficiency.index.startsWith('saving-throw-')) {
      savingThrows[toAbility(p.proficiency.index.slice('saving-throw-'.length), m.index)] = p.value;
    } else if (p.proficiency.index.startsWith('skill-')) {
      skills[p.proficiency.index.slice('skill-'.length)] = p.value;
    } else throw new Error(`${m.index}: unknown proficiency "${p.proficiency.index}"`);
  }

  const [ac] = m.armor_class;
  const actions = (list: RawAction[] | undefined) =>
    (list ?? []).map((a) => parseAction(a, m.index));

  return {
    index: m.index,
    name: m.name,
    sizes: m.size.split(' or ').map((s) => toSize(s, m.index)),
    creatureType: swarm ? swarm[2].replace(/ie$/, 'y') : m.type,
    ...(swarm && { swarmOf: toSize(swarm[1], m.index) }),
    alignment: m.alignment,
    armorClass: ac.value,
    ...(ac.armor?.length && { armor: ac.armor.map((a) => a.index) }),
    hitPoints: m.hit_points,
    hitDice: m.hit_points_roll.replace(/ /g, ''),
    speed,
    abilities: {
      str: m.strength,
      dex: m.dexterity,
      con: m.constitution,
      int: m.intelligence,
      wis: m.wisdom,
      cha: m.charisma,
    },
    savingThrows,
    skills,
    damageResistances: m.damage_resistances,
    damageVulnerabilities: m.damage_vulnerabilities,
    damageImmunities: m.damage_immunities,
    conditionImmunities: m.condition_immunities.map((c) => c.index),
    senses,
    languages: m.languages === 'None' ? '' : cleanText(m.languages),
    challengeRating: m.challenge_rating,
    xp: m.xp,
    proficiencyBonus: m.proficiency_bonus,
    ...(m.gear && { gear: m.gear }),
    traits: actions(m.special_abilities),
    actions: actions(m.actions),
    bonusActions: actions(m.bonus_actions),
    reactions: actions(m.reactions),
    legendaryActions: actions(m.legendary_actions),
    ...(m.forms?.length && { forms: m.forms.map((f) => f.index) }),
  };
}

function inScope(m: RawMonster, scope: Scope): boolean {
  return m.challenge_rating <= scope.maxChallengeRating;
}

// Keeps the monsters up to the scope's Challenge Rating
export function parseMonsters(raw: unknown, _extra: unknown, scope: Scope): Monster[] {
  if (!Array.isArray(raw)) throw new Error('monsters file must contain an array');
  return (raw as RawMonster[]).filter((m) => inScope(m, scope)).map(parseMonster);
}

// Spells cast by the monsters in scope, so the import includes them even above the spell level
// characters can reach (a CR 8 monster may cast Dream)
export function spellsCastByMonsters(raw: unknown, scope: Scope): Set<string> {
  const monsters = (raw as RawMonster[]).filter((m) => inScope(m, scope));
  const lists = [
    ...monsters.flatMap((m) => [
      ...(m.special_abilities ?? []),
      ...(m.actions ?? []),
      ...(m.bonus_actions ?? []),
      ...(m.reactions ?? []),
      ...(m.legendary_actions ?? []),
    ]),
  ];
  return new Set(lists.flatMap((a) => (a.spellcasting?.spells ?? []).map((s) => s.index)));
}
