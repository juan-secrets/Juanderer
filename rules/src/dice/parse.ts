// Reads a dice expression ("2d6+3", "1d8+2d6", "(1d4+1)*3") into a tree, or explains
// what is wrong with it. Case and spaces do not matter.
import { bounds } from './bounds';
import { DiceError } from './errors';
import { formatExpression } from './format';
import { MAX_DICE, MAX_FACES, MAX_NUMBER, MAX_TOTAL } from './limits';
import type { DiceGroup, DiceNode, ParsedDice } from './types';

type TokenKind = 'number' | 'word' | '+' | '-' | '*' | '(' | ')';

interface Token {
  kind: TokenKind;
  text: string;
  // Of the first character, counted from 1
  position: number;
}

// Words of the notation; anything else made of letters is an error
const WORDS = new Set(['d']);

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const char = input[i];
    const position = i + 1;
    if (/\s/.test(char)) {
      i++;
    } else if (/[0-9]/.test(char)) {
      const text = /^[0-9]+/.exec(input.slice(i))![0];
      tokens.push({ kind: 'number', text, position });
      i += text.length;
    } else if (/[a-z]/i.test(char)) {
      // Letters stop at a digit: "2d6" reads as "2", "d", "6"
      const text = /^[a-z]+/i.exec(input.slice(i))![0].toLowerCase();
      if (!WORDS.has(text))
        throw new DiceError(`Unexpected "${text}" at position ${position}.`, position);
      tokens.push({ kind: 'word', text, position });
      i += text.length;
    } else if ('+-*()'.includes(char)) {
      tokens.push({ kind: char as TokenKind, text: char, position });
      i++;
    } else {
      throw new DiceError(`Unexpected "${char}" at position ${position}.`, position);
    }
  }
  return tokens;
}

class Parser {
  private index = 0;
  readonly groups: DiceGroup[] = [];

  constructor(private readonly tokens: Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.index];
  }

  private next(): Token | undefined {
    return this.tokens[this.index++];
  }

  private isWord(token: Token | undefined, ...words: string[]): boolean {
    return token?.kind === 'word' && words.includes(token.text);
  }

  unexpected(token: Token): DiceError {
    return new DiceError(
      `Unexpected "${token.text}" at position ${token.position}.`,
      token.position,
    );
  }

  private number(token: Token): number {
    const value = Number(token.text);
    if (value > MAX_NUMBER) {
      throw new DiceError(
        `${token.text} is too large: numbers go up to ${MAX_NUMBER.toLocaleString('en')}.`,
        token.position,
      );
    }
    return value;
  }

  // expression := term (("+" | "-") term)*
  expression(): DiceNode {
    let node = this.term();
    for (let token = this.peek(); token?.kind === '+' || token?.kind === '-'; token = this.peek()) {
      this.next();
      node = { type: 'binary', op: token.kind, left: node, right: this.term() };
    }
    return node;
  }

  // term := factor ("*" factor)*
  private term(): DiceNode {
    let node = this.factor();
    while (this.peek()?.kind === '*') {
      this.next();
      node = { type: 'binary', op: '*', left: node, right: this.factor() };
    }
    return node;
  }

  // factor := number | [number] dice | "(" expression ")"
  private factor(): DiceNode {
    const token = this.peek();
    if (!token) {
      const previous = this.tokens[this.index - 1];
      throw new DiceError(
        `The expression ends too early: add a number or dice after "${previous.text}".`,
      );
    }
    if (token.kind === 'number') {
      this.next();
      const value = this.number(token);
      if (this.isWord(this.peek(), 'd')) return this.dice(value, token);
      return { type: 'number', value };
    }
    if (this.isWord(token, 'd')) return this.dice(1, token);
    if (token.kind === '(') {
      this.next();
      const inside = this.expression();
      if (this.peek()?.kind !== ')') {
        const extra = this.peek();
        if (extra) throw this.unexpected(extra);
        throw new DiceError(
          `Missing ")" to close the "(" at position ${token.position}.`,
          token.position,
        );
      }
      this.next();
      return inside;
    }
    throw this.unexpected(token);
  }

  // dice := "d" faces, after the number of dice
  private dice(count: number, start: Token): DiceGroup {
    this.next(); // "d"
    const facesToken = this.peek();
    if (facesToken?.kind !== 'number') {
      throw new DiceError('Missing number of faces after "d" (e.g. 2d6).', start.position);
    }
    this.next();
    const faces = this.number(facesToken);
    if (count < 1) throw new DiceError('Roll at least one die (e.g. 1d6).', start.position);
    if (faces < 2)
      throw new DiceError('A die needs at least 2 faces (e.g. 1d6).', facesToken.position);
    if (faces > MAX_FACES) {
      throw new DiceError(`A die can have at most ${MAX_FACES} faces.`, facesToken.position);
    }
    const group: DiceGroup = { type: 'dice', count, faces };
    this.groups.push(group);
    return group;
  }

  done() {
    const left = this.peek();
    if (left) throw this.unexpected(left);
  }
}

export function parseDice(input: string): ParsedDice {
  const tokens = tokenize(input);
  if (tokens.length === 0) throw new DiceError('Enter a dice expression, like 1d20+5.');
  const parser = new Parser(tokens);
  const root = parser.expression();
  parser.done();

  const { groups } = parser;
  if (groups.length === 0) throw new DiceError('Add at least one die, like 1d20.');
  const dice = groups.reduce((sum, g) => sum + g.count, 0);
  if (dice > MAX_DICE) throw new DiceError(`Roll at most ${MAX_DICE} dice at once.`);
  const { min, max } = bounds(root);
  if (Math.max(Math.abs(min), Math.abs(max)) > MAX_TOTAL) {
    throw new DiceError(
      `The total could go past ${MAX_TOTAL.toLocaleString('en')}: use smaller numbers.`,
    );
  }
  return { expression: formatExpression(root), root, groups };
}
