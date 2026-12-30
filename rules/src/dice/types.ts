// A parsed dice expression, as the roller and the probability calculator read it

export type DiceNode = NumberNode | DiceGroup | BinaryNode;

export interface NumberNode {
  type: 'number';
  value: number;
}

// "4d6kh3", "1d20 adv", "3d6!", "2d6ro<2": dice of one kind, rolled together
export interface DiceGroup {
  type: 'dice';
  // Dice rolled: 2 for "1d20 adv"
  count: number;
  faces: number;
  // Only these dice count towards the total: "kh3" keeps the 3 highest
  keep?: { which: 'highest' | 'lowest'; count: number };
  // "!": a die showing its highest face adds one more die, which can explode too
  explode: boolean;
  // A die showing a face from `low` to `high` is rolled again: "r1" (1 only), "r<2" (1 or 2).
  // `once`: "ro" rolls it again one time and keeps the new result, whatever it is.
  reroll?: { low: number; high: number; once: boolean };
  // Written "adv" / "dis": stored as 2 dice keeping the highest / lowest one
  advantage?: 'advantage' | 'disadvantage';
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
