// Finds the names of other glossary entries inside SRD text, so they can become links.
// Pure functions, tested in links.test.ts.

export interface LinkTarget {
  category: string;
  index: string;
}

export interface TermIndex {
  pattern: RegExp | null;
  targets: Map<string, LinkTarget>;
}

export type TextPart = string | { text: string; target: LinkTarget };

// Categories whose names are looked for in text. When two entries share a name, the
// category listed first wins.
export const linkedCategories = [
  'conditions',
  'spells',
  'skills',
  'feats',
  'classes',
  'subclasses',
  'species',
  'magic-items',
];

// Names that are also everyday rules words, so a match is more often wrong than right:
// "Bright Light", "Fly Speed", "Resistance to Fire damage", a creature's Darkvision...
const ambiguous = new Set([
  'Ammunition',
  'Armor',
  'Darkvision',
  'Fly',
  'Jump',
  'Light',
  'Resistance',
  'Shield',
  'Weapon',
]);

// Words that start a sentence before a name without making it part of a longer one:
// "While Poisoned, ...", "At Bard level 9", "Your Monk level"
const leadingWords = new Set(['A', 'An', 'The', 'While', 'If', 'At', 'Your', 'Other', 'Each']);

// A one-word name next to another capitalized word is usually part of a longer name:
// "Sleep Breath", "Patient Defense", "Rock Gnome"
function insideLongerName(text: string, start: number, end: number): boolean {
  const before = /([A-Z][\w'’]*) $/.exec(text.slice(0, start));
  if (before && !leadingWords.has(before[1])) return true;
  return /^ [A-Z][a-z]/.test(text.slice(end));
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildTermIndex(
  sources: { category: string; entries: { index: string; name: string }[] }[],
): TermIndex {
  const targets = new Map<string, LinkTarget>();
  const order = (category: string) => {
    const i = linkedCategories.indexOf(category);
    return i === -1 ? linkedCategories.length : i;
  };
  for (const { category, entries } of [...sources].sort(
    (a, b) => order(a.category) - order(b.category),
  )) {
    for (const { index, name } of entries) {
      // "Ammunition, +1" and the like are never written that way in running text
      if (ambiguous.has(name) || /[,+]/.test(name) || targets.has(name)) continue;
      targets.set(name, { category, index });
    }
  }
  if (targets.size === 0) return { pattern: null, targets };
  // Longest names first, so "Magic Initiate" wins over a shorter name inside it
  const names = [...targets.keys()].sort((a, b) => b.length - a.length).map(escape);
  // Whole words only, and case-sensitive: the SRD capitalizes the rules terms it means
  const pattern = new RegExp(`(?<![\\w'’-])(?:${names.join('|')})(?![\\w'’-])`, 'g');
  return { pattern, targets };
}

// Splits a text into plain strings and links. Each entry is linked once per text, and an
// entry never links to itself.
export function splitLinks(text: string, terms: TermIndex, self?: LinkTarget): TextPart[] {
  if (!terms.pattern) return [text];
  const parts: TextPart[] = [];
  const linked = new Set<string>();
  let last = 0;
  for (const match of text.matchAll(terms.pattern)) {
    const name = match[0];
    const target = terms.targets.get(name)!;
    const same = self && target.category === self.category && target.index === self.index;
    const end = match.index + name.length;
    const partOfName = !name.includes(' ') && insideLongerName(text, match.index, end);
    if (same || linked.has(name) || partOfName) continue;
    linked.add(name);
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push({ text: name, target });
    last = end;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
