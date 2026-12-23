// A dice expression that cannot be rolled. The message is written for the person who typed it,
// and `position` (counted from 1) points at the character at fault when there is one.
export class DiceError extends Error {
  readonly position?: number;

  constructor(message: string, position?: number) {
    super(message);
    this.name = 'DiceError';
    this.position = position;
  }
}
