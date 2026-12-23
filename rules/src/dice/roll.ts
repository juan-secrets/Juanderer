// Rolls a parsed expression with the random source it is given: the dice service passes a
// cryptographically secure one, tests pass a seeded or scripted one.
import { formatGroup, formatTree } from './format';
import { MAX_EXPLOSIONS } from './limits';
import type { DiceGroup, DiceNode, ParsedDice } from './types';

// Returns a whole number from 1 to `faces`, each one equally likely
export type RandomSource = (faces: number) => number;

export interface RolledDie {
  // The face the die ended on
  value: number;
  // Counted in the total ("kh3" drops the others)
  kept: boolean;
  // Faces it showed before being rolled again ("r1"), oldest first
  rerolled?: number[];
  // Added because another die exploded ("!")
  exploded?: boolean;
}

export interface RolledGroup {
  // The group as written in the normalized expression: "4d6kh3"
  text: string;
  faces: number;
  dice: RolledDie[];
  subtotal: number;
}

export interface DiceRoll {
  expression: string;
  total: number;
  // One entry per dice group, in reading order
  groups: RolledGroup[];
  // The expression with each group replaced by its dice: "[14]+5". Dropped dice are in
  // parentheses: "[6, 5, 3, (1)]".
  detail: string;
}

function rollDie(group: DiceGroup, random: RandomSource): RolledDie {
  let value = random(group.faces);
  const rerolled: number[] = [];
  const { reroll } = group;
  if (reroll) {
    const rerolls = (face: number) => face >= reroll.low && face <= reroll.high;
    // The parser refuses "r" on every face, so this loop ends
    while (rerolls(value) && !(reroll.once && rerolled.length === 1)) {
      rerolled.push(value);
      value = random(group.faces);
    }
  }
  return rerolled.length > 0 ? { value, kept: true, rerolled } : { value, kept: true };
}

function rollGroup(group: DiceGroup, random: RandomSource): Omit<RolledGroup, 'text'> {
  const dice = Array.from({ length: group.count }, () => rollDie(group, random));
  if (group.explode) {
    // Each die on its highest face adds one die, which is checked in turn
    let extra = 0;
    for (let i = 0; i < dice.length && extra < MAX_EXPLOSIONS; i++) {
      if (dice[i].value === group.faces) {
        dice.push({ ...rollDie(group, random), exploded: true });
        extra++;
      }
    }
  }
  if (group.keep) {
    const { which, count } = group.keep;
    // On equal faces, the earlier die is the one kept
    const order = dice
      .map((die, index) => ({ die, index }))
      .sort(
        (a, b) =>
          (which === 'highest' ? b.die.value - a.die.value : a.die.value - b.die.value) ||
          a.index - b.index,
      );
    order.forEach(({ die }, rank) => (die.kept = rank < count));
  }
  const subtotal = dice.reduce((sum, die) => sum + (die.kept ? die.value : 0), 0);
  return { faces: group.faces, dice, subtotal };
}

// Rolls every group and computes the total, without writing anything down: the simulated
// probabilities call this many thousand times
export function rollTotal(
  parsed: ParsedDice,
  random: RandomSource,
  rolled?: Map<DiceGroup, Omit<RolledGroup, 'text'>>,
): number {
  const evaluate = (node: DiceNode): number => {
    if (node.type === 'number') return node.value;
    if (node.type === 'dice') {
      const group = rollGroup(node, random);
      rolled?.set(node, group);
      return group.subtotal;
    }
    const left = evaluate(node.left);
    const right = evaluate(node.right);
    if (node.op === '+') return left + right;
    if (node.op === '-') return left - right;
    return left * right;
  };
  return evaluate(parsed.root);
}

export function rollDice(parsed: ParsedDice, random: RandomSource): DiceRoll {
  const rolled = new Map<DiceGroup, Omit<RolledGroup, 'text'>>();
  const total = rollTotal(parsed, random, rolled);
  const detail = formatTree(parsed.root, (group) => {
    const dice = rolled.get(group)!.dice.map((d) => (d.kept ? `${d.value}` : `(${d.value})`));
    return `[${dice.join(', ')}]`;
  });
  return {
    expression: parsed.expression,
    total,
    groups: parsed.groups.map((group) => ({ text: formatGroup(group), ...rolled.get(group)! })),
    detail,
  };
}

// Deterministic random source (mulberry32): tests, and the simulated probabilities, which
// need to give the same answer every time. Never for real rolls.
export function seededRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  return (faces) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return 1 + Math.floor(unit * faces);
  };
}
