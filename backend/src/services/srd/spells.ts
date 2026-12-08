// Spells, from the 5e-bits format. The source only gives damage dice as data, so the mechanics
// (save, area, healing, conditions, scaling) are read from the SRD text with fixed patterns, then
// corrected by data/spell-actions.json (ours). Pure functions only.
import {
  validateAction,
  type Action,
  type ActionDamage,
  type Area,
  type AreaShape,
  type Scaling,
} from './actions';
import type { AbilityScore } from './backgrounds';
import type { Scope } from './scope';
import { cleanText } from './text';
import { maxSpellLevel } from './scope';

export interface Spell {
  index: string;
  name: string;
  level: number; // 0 for cantrips
  school: string;
  classes: string[];
  castingTime: {
    unit: 'action' | 'bonus-action' | 'reaction' | 'minute' | 'hour';
    amount: number;
    trigger?: string; // reactions: "which you take when you are hit by an attack roll..."
    text: string;
  };
  ritual: boolean;
  concentration: boolean;
  range: { kind: 'self' | 'touch' | 'distance' | 'sight' | 'unlimited' | 'special'; feet?: number };
  components: { verbal: boolean; somatic: boolean; material?: string };
  duration: string; // "Instantaneous", "1 minute", "Until dispelled"...
  description: string[]; // paragraphs
  higherLevels?: string; // "Using a Higher-Level Spell Slot" text
  cantripUpgrade?: string;
  // Mechanics the rules engine can resolve; absent for spells only described in text
  action?: Action;
  // Above the spell level characters reach in the scope: imported because a monster casts it
  monsterOnly?: boolean;
}

interface RawSpell {
  index: string;
  name: string;
  level: number;
  school: { index: string };
  classes: { index: string }[];
  casting_time: string;
  ritual: boolean;
  range: string;
  components: string[];
  material?: string;
  duration: string;
  concentration: boolean;
  description: string;
  higher_level?: string;
  attack_type?: string;
  damage?: { damage_type?: { index: string }; damage_at_slot_level?: Record<string, string> };
}

const abilities: Record<string, AbilityScore> = {
  Strength: 'str',
  Dexterity: 'dex',
  Constitution: 'con',
  Intelligence: 'int',
  Wisdom: 'wis',
  Charisma: 'cha',
};

const damageTypes =
  'Acid|Bludgeoning|Cold|Fire|Force|Lightning|Necrotic|Piercing|Poison|Psychic|Radiant|Slashing|Thunder';
const conditionNames =
  'Blinded|Charmed|Deafened|Exhaustion|Frightened|Grappled|Incapacitated|Invisible|Paralyzed|Petrified|Poisoned|Prone|Restrained|Stunned|Unconscious';

const patterns = {
  // Not "Advantage on Wisdom saving throws": only saves the targets have to make
  save: /(?:make|makes|succeed on|succeeds on|fails) an? (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/,
  half: /half as much damage/,
  // "20-foot-radius Sphere", "15-foot Cone", "100-foot-long, 5-foot-wide Line", "10-foot-radius, 40-foot-high Cylinder"
  area: /(\d+)-foot(?:-radius|-long)?(?:,? (\d+)-foot-(?:wide|high|tall))? (Sphere|Cone|Cube|Line|Cylinder|Emanation)/,
  damage: new RegExp(`(\\d+d\\d+(?: \\+ \\d+)?) (${damageTypes}) damage`, 'g'),
  // "takes Force damage equal to 1d8 plus your spellcasting ability modifier"
  damagePlusModifier: new RegExp(
    `(${damageTypes}) damage equal to (\\d+d\\d+) plus your spellcasting ability modifier`,
    'g',
  ),
  // "3d8 damage of the chosen type" / "1d8 damage of a type you choose: Acid, Cold..."
  chosenDamage: /(\d+d\d+) damage of (?:the chosen type|a type you choose)/,
  typeList: new RegExp(`((?:${damageTypes})(?:, (?:or )?(?:${damageTypes}))+)`),
  // "regains Hit Points equal to 2d8 plus your spellcasting ability modifier" / "regain 2d8 Hit Points"
  healing:
    /regains? (?:(?:a number of )?Hit Points equal to (\d+d\d+)( plus your spellcasting ability modifier)?|(\d+d\d+) Hit Points)/,
  // Not "if it has the Invisible condition" or "creatures that have the Invisible condition"
  condition: new RegExp(
    `(?<!(?:if|If) (?:it|you|they) |that )(?:have|has|gain|gains) the (${conditionNames}) condition`,
    'g',
  ),
  slotDamage:
    /(?:The )?damage(?: \(both initial and later\))?(?: of an explosive rune)? increases by (\d+d\d+) for (?:each|every) (?:spell )?slot level above/,
  slotHealing: /The healing increases by (\d+d\d+) for each spell slot level above/,
  slotTargets: /(?:target|affect) one additional \w+ for each spell slot level above/,
  cantrip:
    /^Cantrip Upgrade\. The damage increases by (\d+d\d+) when you reach levels? ([\d, and()d]+)/,
};

function castingTime(text: string): Spell['castingTime'] {
  const [first, ...rest] = text.split(', ');
  const trigger = rest.join(', ') || undefined;
  const simple: Record<string, Spell['castingTime']['unit']> = {
    Action: 'action',
    'Bonus Action': 'bonus-action',
    Reaction: 'reaction',
  };
  // "Action (Overgrowth) or 8 hours (Enrichment)": the fastest option
  const head = first.replace(/ \(.*$/, '');
  if (simple[head]) return { unit: simple[head], amount: 1, ...(trigger && { trigger }), text };
  const timed = /^(\d+) (minute|hour)s?$/.exec(head);
  if (!timed) throw new Error(`unknown casting time "${text}"`);
  return { unit: timed[2] as 'minute' | 'hour', amount: Number(timed[1]), text };
}

function range(text: string): Spell['range'] {
  // The source glued the components to some ranges: "Self Component: V"
  const clean = text.replace(/ Component:.*$/, '');
  if (clean === 'Self') return { kind: 'self' };
  if (clean === 'Touch') return { kind: 'touch' };
  if (clean === 'Unlimited') return { kind: 'unlimited' };
  if (clean === 'Sight') return { kind: 'sight' };
  if (clean === 'Special') return { kind: 'special' };
  const feet = /^(\d+) feet$/.exec(clean);
  if (feet) return { kind: 'distance', feet: Number(feet[1]) };
  const miles = /^(\d+) miles?$/.exec(clean);
  if (miles) return { kind: 'distance', feet: Number(miles[1]) * 5280 };
  throw new Error(`unknown range "${text}"`);
}

function duration(text: string): string {
  // "up to 1 minute" / "Concentration up to 10 minutes": concentration has its own field
  const clean = text.replace(/^(Concentration )?[Uu]p to /, '');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function dice(text: string): string {
  return text.replace(/ /g, '');
}

// First area in a text: "20-foot-radius Sphere" -> { shape: 'sphere', size: 20 }
export function findArea(text: string): Area | undefined {
  const area = patterns.area.exec(text);
  if (!area) return undefined;
  const shape = area[3].toLowerCase() as AreaShape;
  const result: Area = { shape, size: Number(area[1]) };
  if (shape === 'line' && area[2]) result.width = Number(area[2]);
  return result;
}

// Conditions given by a text: "...has the Prone condition" -> ['prone']
export function findConditions(text: string): string[] {
  return [...new Set([...text.matchAll(patterns.condition)].map((m) => m[1].toLowerCase()))];
}

// Reads the mechanics from the text; returns undefined when there are none
export function deriveAction(
  raw: RawSpell,
  description: string,
  cantripUpgrade?: string,
): Action | undefined {
  const action: Action = {};
  if (raw.attack_type === 'melee' || raw.attack_type === 'ranged') action.attack = raw.attack_type;

  const save = patterns.save.exec(description);
  if (save) {
    action.save = {
      ability: abilities[save[1]],
      onSuccess: patterns.half.test(description) ? 'half' : 'none',
    };
  }

  const area = findArea(description);
  if (area) action.areas = [area];

  const damage: ActionDamage[] = [...description.matchAll(patterns.damage)].map((m) => ({
    dice: dice(m[1]),
    type: m[2].toLowerCase(),
  }));
  for (const m of description.matchAll(patterns.damagePlusModifier)) {
    damage.push({ dice: m[2], type: m[1].toLowerCase(), addModifier: true });
  }
  const chosen = patterns.chosenDamage.exec(description);
  const choices = patterns.typeList.exec(description);
  if (chosen && choices) {
    const typeChoices = choices[1].split(/, (?:or )?/).map((t) => t.toLowerCase());
    damage.push({ dice: chosen[1], typeChoices } as ActionDamage);
  }
  const unique = damage.filter(
    (d, i) => damage.findIndex((o) => o.dice === d.dice && o.type === d.type) === i,
  );
  if (unique.length > 0) action.damage = unique;

  const healing = patterns.healing.exec(description);
  if (healing)
    action.healing = { dice: healing[1] ?? healing[3], addModifier: Boolean(healing[2]) };

  const conditions = findConditions(description);
  if (conditions.length > 0) action.conditions = conditions;

  const higher = raw.higher_level ?? '';
  const slotDamage = patterns.slotDamage.exec(higher);
  const slotHealing = patterns.slotHealing.exec(higher);
  if (slotDamage || slotHealing || patterns.slotTargets.test(higher)) {
    const scaling: Scaling = { by: 'slot-level' };
    if (slotDamage) scaling.damage = slotDamage[1];
    if (slotHealing) scaling.healing = slotHealing[1];
    if (patterns.slotTargets.test(higher)) scaling.targets = 1;
    action.scaling = scaling;
  }
  const cantrip = cantripUpgrade && patterns.cantrip.exec(cantripUpgrade);
  if (cantrip) {
    const levels = [...cantrip[2].matchAll(/(\d+) \(/g)].map((m) => Number(m[1]));
    action.scaling = { by: 'character-level', levels, damage: cantrip[1] };
  }

  return Object.keys(action).length > 0 ? action : undefined;
}

// In spell-actions.json: null for a spell with nothing to resolve (text only); otherwise fields
// replacing the extracted ones, null removing one
type Override = Record<string, unknown> | null | undefined;

function applyOverride(derived: Action | undefined, override: Override): Action | undefined {
  if (override === null) return undefined;
  const merged: Record<string, unknown> = { ...derived, ...override };
  for (const [key, value] of Object.entries(merged)) if (value === null) delete merged[key];
  return Object.keys(merged).length > 0 ? (merged as Action) : undefined;
}

export function parseSpell(raw: RawSpell, override: Override): Spell {
  const paragraphs = cleanText(raw.description)
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);
  const cantripUpgrade = paragraphs.find((p) => p.startsWith('Cantrip Upgrade.'));
  // Some spells have their "Using a Higher-Level Spell Slot" paragraph inside the description
  const inlineHigher = /\s*Using a Higher-Level Spell Slot\.\s*/;
  const description = paragraphs
    .filter((p) => p !== cantripUpgrade)
    .map((p) => p.split(inlineHigher)[0]);
  const higherLevels =
    raw.higher_level ?? paragraphs.map((p) => p.split(inlineHigher)[1]).find(Boolean);

  const derived = deriveAction(
    { ...raw, higher_level: higherLevels },
    description.join('\n'),
    cantripUpgrade,
  );
  const merged = applyOverride(derived, override);
  const action = merged && validateAction(merged, raw.index);

  return {
    index: raw.index,
    name: raw.name,
    level: raw.level,
    school: raw.school.index,
    classes: raw.classes.map((c) => c.index),
    castingTime: castingTime(raw.casting_time),
    ritual: raw.ritual,
    concentration: raw.concentration,
    range: range(raw.range),
    components: {
      verbal: raw.components.includes('V'),
      somatic: raw.components.includes('S'),
      ...(raw.components.includes('M') && { material: raw.material ?? '' }),
    },
    duration: duration(raw.duration),
    description,
    ...(higherLevels && {
      higherLevels: higherLevels.replace(/^Using a Higher-Level Spell Slot\.\s*/, ''),
    }),
    ...(cantripUpgrade && { cantripUpgrade: cantripUpgrade.replace(/^Cantrip Upgrade\.\s*/, '') }),
    ...(action && { action }),
  };
}

// Keeps the spells a character can cast within the scope (up to 3rd level at character level 5)
// and the ones monsters in the scope cast
// `castByMonsters`: spells kept above that level, flagged monsterOnly
export function parseSpells(
  raw: unknown,
  overridesFile: unknown,
  scope: Scope,
  castByMonsters: Set<string> = new Set(),
): Spell[] {
  if (!Array.isArray(raw)) throw new Error('spells file must contain an array');
  const overrides = overridesFile as Record<string, Override>;
  const reachable = (s: RawSpell) => s.level <= maxSpellLevel(scope);
  const spells = (raw as RawSpell[])
    .filter((s) => reachable(s) || castByMonsters.has(s.index))
    .map((s) => ({
      ...parseSpell(s, overrides[s.index]),
      ...(!reachable(s) && { monsterOnly: true }),
    }));
  for (const index of Object.keys(overrides)) {
    if (!spells.some((s) => s.index === index)) {
      throw new Error(`spell-actions.json: "${index}" is not an imported spell`);
    }
  }
  return spells;
}
