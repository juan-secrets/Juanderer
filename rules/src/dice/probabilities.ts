// Minimum, maximum, average and distribution of an expression, computed exactly (convolution,
// and order statistics for "kh"/"kl") when the work stays small
import { bounds } from './bounds';
import { DiceError } from './errors';
import type { DiceGroup, DiceNode, ParsedDice } from './types';

// One bar of the distribution: totals from `from` to `to` (the same number for a single total)
export interface DistributionBar {
  from: number;
  to: number;
  probability: number;
}

export interface DiceProbabilities {
  expression: string;
  // null: no limit (an exploding die can keep exploding)
  min: number | null;
  max: number | null;
  mean: number;
  // false: estimated from `samples` rolls
  exact: boolean;
  samples: number | null;
  distribution: DistributionBar[];
}

// Operations allowed for the exact computation
const EXACT_BUDGET = 5_000_000;

type Distribution = Map<number, number>;

class TooMuchWork extends Error {}

class Exact {
  private work = 0;

  private spend(amount: number) {
    this.work += amount;
    if (this.work > EXACT_BUDGET) throw new TooMuchWork();
  }

  combine(a: Distribution, b: Distribution, op: (x: number, y: number) => number): Distribution {
    this.spend(a.size * b.size);
    const result: Distribution = new Map();
    for (const [x, px] of a) {
      for (const [y, py] of b) {
        const total = op(x, y);
        result.set(total, (result.get(total) ?? 0) + px * py);
      }
    }
    return result;
  }

  of(node: DiceNode): Distribution {
    if (node.type === 'number') return new Map([[node.value, 1]]);
    if (node.type === 'dice') return this.group(node);
    const left = this.of(node.left);
    const right = this.of(node.right);
    if (node.op === '+') return this.combine(left, right, (x, y) => x + y);
    if (node.op === '-') return this.combine(left, right, (x, y) => x - y);
    return this.combine(left, right, (x, y) => x * y);
  }

  private group(group: DiceGroup): Distribution {
    if (group.explode) throw new TooMuchWork();
    const die = singleDie(group);
    if (group.keep) return this.kept(die, group.count, group.keep);
    let sum: Distribution = new Map([[0, 1]]);
    for (let i = 0; i < group.count; i++) sum = this.combine(sum, die, (x, y) => x + y);
    return sum;
  }

  // Sum of the `keep.count` highest (or lowest) of `count` dice. Goes through the faces from the
  // best one down, choosing how many dice show each face: a multinomial over face counts,
  // where only the first `keep.count` dice met add to the sum.
  private kept(die: Distribution, count: number, keep: NonNullable<DiceGroup['keep']>) {
    const faces = [...die.entries()].sort(([a], [b]) => (keep.which === 'highest' ? b - a : a - b));
    // A state is (dice used, dice kept, sum of the kept ones), packed into one number for speed.
    // Its value is the probability weight, without the count! factor.
    const sums = keep.count * Math.max(...die.keys()) + 1;
    const kepts = keep.count + 1;
    const pack = (used: number, kept: number, sum: number) => (used * kepts + kept) * sums + sum;
    let states = new Map<number, number>([[0, 1]]);
    for (const [face, p] of faces) {
      const next = new Map<number, number>();
      for (const [key, weight] of states) {
        const sum = key % sums;
        const kept = Math.floor(key / sums) % kepts;
        const used = Math.floor(key / sums / kepts);
        let term = weight; // weight × p^c / c!
        for (let c = 0; used + c <= count; c++) {
          if (c > 0) term *= p / c;
          const taken = Math.min(c, keep.count - kept);
          const nextKey = pack(used + c, kept + taken, sum + taken * face);
          next.set(nextKey, (next.get(nextKey) ?? 0) + term);
        }
        this.spend(count - used + 1);
      }
      states = next;
    }
    let factorial = 1;
    for (let i = 2; i <= count; i++) factorial *= i;
    const result: Distribution = new Map();
    for (const [key, weight] of states) {
      const sum = key % sums;
      const used = Math.floor(key / sums / kepts);
      if (used === count) result.set(sum, (result.get(sum) ?? 0) + weight * factorial);
    }
    return result;
  }
}

// Chances of each final face of one die, rerolls included
function singleDie(group: DiceGroup): Distribution {
  const { faces, reroll } = group;
  const rerolled = (face: number) => !!reroll && face >= reroll.low && face <= reroll.high;
  const rerolledCount = reroll ? reroll.high - reroll.low + 1 : 0;
  const die: Distribution = new Map();
  for (let face = 1; face <= faces; face++) {
    if (!reroll) die.set(face, 1 / faces);
    // "ro": the first roll stays unless rerolled, then the second roll stays whatever it is
    else if (reroll.once)
      die.set(face, (rerolled(face) ? 0 : 1 / faces) + rerolledCount / faces / faces);
    // "r": rolled until the face is not a rerolled one, so the others are equally likely
    else if (!rerolled(face)) die.set(face, 1 / (faces - rerolledCount));
  }
  return die;
}

function bars(distribution: Distribution): DistributionBar[] {
  return [...distribution.keys()]
    .sort((a, b) => a - b)
    .map((total) => ({ from: total, to: total, probability: distribution.get(total)! }));
}

export function diceProbabilities(parsed: ParsedDice): DiceProbabilities {
  let totals: Distribution;
  try {
    totals = new Exact().of(parsed.root);
  } catch (err) {
    if (!(err instanceof TooMuchWork)) throw err;
    throw new DiceError('This expression has too many possible totals to compute its chances.');
  }
  const mean = [...totals].reduce((sum, [total, p]) => sum + total * p, 0);
  const { min, max } = bounds(parsed.root);
  return {
    expression: parsed.expression,
    min: Number.isFinite(min) ? min : null,
    max: Number.isFinite(max) ? max : null,
    mean,
    exact: true,
    samples: null,
    distribution: bars(totals),
  };
}
