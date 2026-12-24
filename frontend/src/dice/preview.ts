import type { DiceGroup, DiceNode, ParsedDice } from 'juanderer-rules';

// What the tray draws for the expression being typed, in reading order
export type PreviewToken =
  | { kind: 'dice'; group: DiceGroup }
  | { kind: 'number'; value: number }
  | { kind: 'op'; op: '+' | '-' | '*' }
  | { kind: 'paren'; side: 'open' | 'close' };

// Beyond this many dice of one kind, one die is drawn with "×20"
export const MAX_DRAWN = 8;

export function previewTokens(parsed: ParsedDice): PreviewToken[] {
  const walk = (node: DiceNode, underTimes: boolean): PreviewToken[] => {
    if (node.type === 'number') return [{ kind: 'number', value: node.value }];
    if (node.type === 'dice') return [{ kind: 'dice', group: node }];
    const inner = [
      ...walk(node.left, node.op === '*'),
      { kind: 'op', op: node.op } as const,
      ...walk(node.right, node.op === '*'),
    ];
    // "(1d4+1)*3": the brackets matter once a sum is multiplied
    if (underTimes && node.op !== '*') {
      return [{ kind: 'paren', side: 'open' }, ...inner, { kind: 'paren', side: 'close' }];
    }
    return inner;
  };
  return walk(parsed.root, false);
}

// The rule written under a group of dice: "keep the 3 highest", "explodes"
export function groupNote(group: DiceGroup): string | null {
  const notes: string[] = [];
  if (group.keep) {
    const which = group.keep.which;
    notes.push(
      group.keep.count === 1 ? `keep the ${which}` : `keep the ${group.keep.count} ${which}`,
    );
  }
  if (group.reroll) {
    const { low, high, once } = group.reroll;
    const faces = low === high ? `${low}s` : `${low} to ${high}`;
    notes.push(once ? `reroll ${faces} once` : `reroll ${faces}`);
  }
  if (group.explode) notes.push('explodes');
  return notes.length > 0 ? notes.join(', ') : null;
}

const OPS = { '+': 'plus', '-': 'minus', '*': 'times' } as const;

// Read by screen readers instead of the drawing: "2 6-sided dice plus 3"
export function previewSentence(tokens: PreviewToken[]): string {
  return tokens
    .map((token) => {
      if (token.kind === 'number') return String(token.value);
      if (token.kind === 'op') return OPS[token.op];
      if (token.kind === 'paren') return token.side === 'open' ? 'the sum of' : ',';
      const { count, faces } = token.group;
      const note = groupNote(token.group);
      const dice = `${count} ${faces}-sided ${count === 1 ? 'die' : 'dice'}`;
      return note ? `${dice} (${note})` : dice;
    })
    .join(' ')
    .replace(' ,', ',');
}
