import type { DiceGroup, DiceNode } from './types';

// "2d6": how a dice group is written, in the normalized form
export function formatGroup(group: DiceGroup): string {
  return `${group.count}d${group.faces}`;
}

// "*" binds tighter than "+" and "-". Parentheses are only written where they change the result.
function needsParentheses(child: DiceNode, parent: '+' | '-' | '*', side: 'left' | 'right') {
  if (child.type !== 'binary') return false;
  if (parent === '*') return child.op !== '*';
  return parent === '-' && side === 'right' && child.op !== '*';
}

// Writes the expression, with `group` deciding how each dice group appears
export function formatTree(node: DiceNode, group: (g: DiceGroup) => string): string {
  if (node.type === 'number') return String(node.value);
  if (node.type === 'dice') return group(node);
  const side = (child: DiceNode, which: 'left' | 'right') => {
    const text = formatTree(child, group);
    return needsParentheses(child, node.op, which) ? `(${text})` : text;
  };
  return `${side(node.left, 'left')}${node.op}${side(node.right, 'right')}`;
}

export function formatExpression(node: DiceNode): string {
  return formatTree(node, formatGroup);
}
