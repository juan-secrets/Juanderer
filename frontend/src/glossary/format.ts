// Turns SRD data into words for the glossary. Pure functions, tested in format.test.ts.
import type { AbilityScore, Equipment, Spell } from './types';

export const abilityNames: Record<AbilityScore, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "simple-weapons" -> "Simple weapons"
export function humanize(index: string): string {
  return capitalize(index.replace(/-/g, ' '));
}

// 15 -> "+2", 8 -> "−1"
export function modifier(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `−${-mod}`;
}

export function signed(value: number): string {
  return value >= 0 ? `+${value}` : `−${-value}`;
}

// 0.125 -> "1/8"
export function challengeRating(cr: number): string {
  const fractions: Record<number, string> = { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' };
  return fractions[cr] ?? String(cr);
}

// 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 4 -> "4th"
export function ordinal(n: number): string {
  const suffix = n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

export function spellLevel(level: number): string {
  return level === 0 ? 'Cantrip' : `${ordinal(level)} level`;
}

export function spellRange(range: Spell['range']): string {
  if (range.kind === 'distance') {
    return range.feet! >= 5280
      ? `${range.feet! / 5280} mile${range.feet! > 5280 ? 's' : ''}`
      : `${range.feet} ft`;
  }
  return capitalize(range.kind);
}

export function castingTime(time: Spell['castingTime']): string {
  const units = { action: 'Action', 'bonus-action': 'Bonus Action', reaction: 'Reaction' } as const;
  if (time.unit in units) return units[time.unit as keyof typeof units];
  return `${time.amount} ${time.unit}${time.amount > 1 ? 's' : ''}`;
}

export function components(c: Spell['components']): string {
  const parts = [c.verbal && 'V', c.somatic && 'S', c.material !== undefined && 'M'].filter(
    Boolean,
  );
  return parts.join(', ') + (c.material ? ` (${c.material})` : '');
}

// Plain steps describing how a spell resolves, built from its structured action
export function howItPlays(spell: Spell): string[] {
  const a = spell.action;
  if (!a) return [];
  const steps: string[] = [];
  const area = a.areas?.[0];
  const where = area ? `in a ${area.size}-ft ${area.shape}` : '';

  if (a.attack) {
    const count = a.projectiles && a.projectiles > 1 ? `${a.projectiles} times` : 'once';
    steps.push(`Make a ${a.attack} spell attack roll ${count} against your target.`);
  } else if (a.projectiles && a.projectiles > 1) {
    steps.push(`Send ${a.projectiles} projectiles; each hits automatically.`);
  }
  if (a.save) {
    const who = area ? `Every creature ${where}` : 'The target';
    steps.push(
      `${who} makes a ${abilityNames[a.save.ability]} saving throw against your spell save DC.`,
    );
  } else if (area && !a.attack) {
    steps.push(`It affects a ${area.size}-ft ${area.shape}.`);
  }

  const damage = (a.damage ?? [])
    .map(
      (d) =>
        `${d.dice} ${d.type ?? d.typeChoices!.join(' or ')}${d.addModifier ? ' + your spellcasting modifier' : ''}`,
    )
    .join(' and ');
  if (damage) {
    if (a.save) {
      steps.push(
        a.save.onSuccess === 'half'
          ? `Failed save: ${damage} damage. Success: half as much.`
          : `Failed save: ${damage} damage. Success: no damage.`,
      );
    } else steps.push(`${a.attack ? 'On a hit' : 'Damage'}: ${damage} damage.`);
  }
  if (a.conditions?.length) {
    const names = a.conditions.map(capitalize).join(' and ');
    steps.push(
      `${a.save ? 'On a failed save, the target has' : 'The target has'} the ${names} condition.`,
    );
  }
  if (a.healing) {
    steps.push(
      `The target regains ${a.healing.dice}${a.healing.addModifier ? ' + your spellcasting modifier' : ''} Hit Points.`,
    );
  }
  const s = a.scaling;
  if (s?.by === 'slot-level') {
    const extra = [
      s.damage && `+${s.damage} damage`,
      s.healing && `+${s.healing} healing`,
      s.targets && `+${s.targets} target`,
      s.projectiles && `+${s.projectiles} projectile`,
    ].filter(Boolean);
    steps.push(
      `Higher spell slot: ${extra.join(', ')} for each slot level above ${ordinal(spell.level)}.`,
    );
  } else if (s?.by === 'character-level') {
    const what = s.damage ? `+${s.damage} damage` : `+${s.projectiles} projectile`;
    steps.push(`Gets stronger as you level up: ${what} at levels ${s.levels.join(', ')}.`);
  }
  return steps;
}

// First sentence of a text, to summarise a class feature in one line
export function firstSentence(text: string): string {
  const match = /^.+?[.!?](?=\s|$)/.exec(text.trim());
  return match ? match[0] : text;
}

// Mundane items a magic item can be made from: "Any Melee Weapon", "Any Light, Medium, or
// Heavy", "Shield", "Glaive, Greatsword, Longsword, or Scimitar"...
export function matchingEquipment(
  appliesTo: string,
  kind: 'weapon' | 'armor',
  items: Equipment[],
): Equipment[] {
  const text = appliesTo.toLowerCase();
  const [wanted, excluded = ''] = text.split(/,? except /);
  const isExcluded = (e: Equipment) => excluded !== '' && excluded.includes(e.name.toLowerCase());

  if (kind === 'weapon') {
    const weapons = items.filter((e) => e.weapon && !isExcluded(e));
    if (wanted.startsWith('any')) {
      if (wanted.includes('ammunition'))
        return items.filter((e) => e.categories.includes('ammunition'));
      return weapons.filter((e) => {
        const w = e.weapon!;
        if (wanted.includes('melee') && w.kind !== 'melee') return false;
        if (wanted.includes('ranged') && w.kind !== 'ranged') return false;
        if (wanted.includes('simple') && !wanted.includes('martial') && w.category !== 'simple')
          return false;
        if (wanted.includes('martial') && !wanted.includes('simple') && w.category !== 'martial')
          return false;
        return true;
      });
    }
    return weapons.filter((e) => namesIn(wanted).includes(e.name.toLowerCase()));
  }

  const armors = items.filter((e) => e.armor && !isExcluded(e));
  if (wanted === 'shield') return armors.filter((e) => e.armor!.category === 'shield');
  if (wanted.startsWith('any')) {
    return armors.filter(
      (e) => e.armor!.category !== 'shield' && wanted.includes(e.armor!.category),
    );
  }
  return armors.filter((e) => namesIn(wanted).includes(e.name.toLowerCase()));
}

// "glaive, greatsword, or scimitar" -> ["glaive", "greatsword", "scimitar"]
function namesIn(list: string): string[] {
  return list.split(/,\s*(?:or\s+)?|\s+or\s+/).map((n) => n.trim());
}

export function entryLink(category: string, index: string): string {
  return `#/glossary/${category}/${index}`;
}
