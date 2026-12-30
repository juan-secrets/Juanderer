import { MAX_EXPLOSIONS } from './limits';
import type { DiceGroup, DiceNode } from './types';

// Lowest and highest totals an expression can give. Infinity where there is no limit: an
// exploding die can keep exploding.
export interface Bounds {
  min: number;
  max: number;
}

// Faces a die can end on, once rerolls are done
export function finalFaces(group: DiceGroup): { low: number; high: number } {
  const { faces, reroll } = group;
  // "ro" rolls again once and keeps the result, which can be any face
  if (!reroll || reroll.once) return { low: 1, high: faces };
  // "r" rolls again until the face is outside the rerolled ones
  const low = reroll.low <= 1 ? reroll.high + 1 : 1;
  const high = reroll.high >= faces ? reroll.low - 1 : faces;
  return { low, high };
}

// `capExplosions`: count exploding dice as the roller does (at most MAX_EXPLOSIONS extra dice)
// instead of without limit
export function groupBounds(group: DiceGroup, capExplosions = false): Bounds {
  const { low, high } = finalFaces(group);
  const counted = group.keep?.count ?? group.count;
  if (!group.explode) return { min: counted * low, max: counted * high };
  const max = capExplosions ? (group.count + MAX_EXPLOSIONS) * group.faces : Infinity;
  // Kept dice are the highest or lowest ones: explosions cannot push the lowest under `low`
  return { min: counted * low, max: group.keep?.which === 'lowest' ? counted * high : max };
}

// 0 × Infinity is 0 here: a factor that is always 0 cancels the other one
function times(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : a * b;
}

export function bounds(node: DiceNode, capExplosions = false): Bounds {
  if (node.type === 'number') return { min: node.value, max: node.value };
  if (node.type === 'dice') return groupBounds(node, capExplosions);
  const left = bounds(node.left, capExplosions);
  const right = bounds(node.right, capExplosions);
  if (node.op === '+') return { min: left.min + right.min, max: left.max + right.max };
  if (node.op === '-') return { min: left.min - right.max, max: left.max - right.min };
  const corners = [
    times(left.min, right.min),
    times(left.min, right.max),
    times(left.max, right.min),
    times(left.max, right.max),
  ];
  return { min: Math.min(...corners), max: Math.max(...corners) };
}
