import type { DiceGroup, DiceNode } from './types';

// Lowest and highest totals an expression can give
export interface Bounds {
  min: number;
  max: number;
}

export function groupBounds(group: DiceGroup): Bounds {
  return { min: group.count, max: group.count * group.faces };
}

export function bounds(node: DiceNode): Bounds {
  if (node.type === 'number') return { min: node.value, max: node.value };
  if (node.type === 'dice') return groupBounds(node);
  const left = bounds(node.left);
  const right = bounds(node.right);
  if (node.op === '+') return { min: left.min + right.min, max: left.max + right.max };
  if (node.op === '-') return { min: left.min - right.max, max: left.max - right.min };
  const corners = [
    left.min * right.min,
    left.min * right.max,
    left.max * right.min,
    left.max * right.max,
  ];
  return { min: Math.min(...corners), max: Math.max(...corners) };
}
