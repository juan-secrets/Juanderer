import type { DiceGroup, DiceNode } from './types';

// "4d6kh3", "1d20 adv", "2d6ro<2": how a dice group is written, in the normalized form
export function formatGroup(group: DiceGroup): string {
  if (group.advantage) {
    return `1d${group.faces}${modifiers(group)} ${group.advantage === 'advantage' ? 'adv' : 'dis'}`;
  }
  const keep = group.keep
    ? `k${group.keep.which === 'highest' ? 'h' : 'l'}${group.keep.count}`
    : '';
  return `${group.count}d${group.faces}${keep}${modifiers(group)}`;
}

function modifiers(group: DiceGroup): string {
  let text = group.explode ? '!' : '';
  if (group.reroll) {
    const { low, high, once } = group.reroll;
    text += `r${once ? 'o' : ''}${low === high ? high : `<${high}`}`;
  }
  return text;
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
