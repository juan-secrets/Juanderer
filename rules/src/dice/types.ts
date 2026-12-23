// A parsed dice expression, as the roller and the probability calculator read it

export type DiceNode = NumberNode | DiceGroup | BinaryNode;

export interface NumberNode {
  type: 'number';
  value: number;
}

// "2d6": dice of one kind, rolled together
export interface DiceGroup {
  type: 'dice';
  count: number;
  faces: number;
}

export interface BinaryNode {
  type: 'binary';
  op: '+' | '-' | '*';
  left: DiceNode;
  right: DiceNode;
}

export interface ParsedDice {
  // Normalized text: "d20+5" becomes "1d20+5"
  expression: string;
  root: DiceNode;
  // Every dice group, in reading order
  groups: DiceGroup[];
}
