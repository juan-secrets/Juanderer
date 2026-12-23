// Reads a dice expression ("4d6kh3", "1d20+5 adv", "(1d4+1)*3") into a tree, or explains
// what is wrong with it. Case and spaces do not matter.
import { bounds } from './bounds';
import { DiceError } from './errors';
import { formatExpression } from './format';
import { MAX_DICE, MAX_FACES, MAX_NUMBER, MAX_TOTAL } from './limits';
import type { DiceGroup, DiceNode, ParsedDice } from './types';

type TokenKind = 'number' | 'word' | '+' | '-' | '*' | '(' | ')' | '!' | '<';

interface Token {
  kind: TokenKind;
  text: string;
  // Of the first character, counted from 1
  position: number;
}

// Words of the notation; anything else made of letters is an error
const WORDS = new Set(['d', 'k', 'kh', 'kl', 'r', 'ro', 'adv', 'dis']);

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
      // Letters stop at a digit: "d6kh3" reads as "d", "6", "kh", "3"
      const text = /^[a-z]+/i.exec(input.slice(i))![0].toLowerCase();
      if (!WORDS.has(text))
        throw new DiceError(`Unexpected "${text}" at position ${position}.`, position);
      tokens.push({ kind: 'word', text, position });
      i += text.length;
    } else if ('+-*()!<'.includes(char)) {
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

  // dice := "d" faces modifier*, after the number of dice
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
    const group: DiceGroup = { type: 'dice', count, faces, explode: false };

    for (let token = this.peek(); token; token = this.peek()) {
      if (this.isWord(token, 'k', 'kh', 'kl')) {
        this.next();
        if (group.keep || group.advantage)
          throw new DiceError('Only one "kh" or "kl" per dice group.', token.position);
        const amount = this.peek();
        if (amount?.kind !== 'number') {
          throw new DiceError(
            `Missing how many dice to keep after "${token.text}" (e.g. 4d6kh3).`,
            token.position,
          );
        }
        this.next();
        const kept = this.number(amount);
        if (kept < 1) throw new DiceError('Keep at least one die.', amount.position);
        if (kept > count)
          throw new DiceError(`You can't keep ${kept} dice out of ${count}.`, amount.position);
        group.keep = { which: token.text === 'kl' ? 'lowest' : 'highest', count: kept };
      } else if (token.kind === '!') {
        this.next();
        if (group.explode) throw new DiceError('Only one "!" per dice group.', token.position);
        group.explode = true;
      } else if (this.isWord(token, 'r', 'ro')) {
        this.next();
        if (group.reroll)
          throw new DiceError('Only one "r" or "ro" per dice group.', token.position);
        group.reroll = this.reroll(token, faces);
      } else if (this.isWord(token, 'adv', 'dis')) {
        this.next();
        this.advantage(group, token);
      } else {
        break;
      }
    }
    this.groups.push(group);
    return group;
  }

  private reroll(token: Token, faces: number): DiceGroup['reroll'] {
    const once = token.text === 'ro';
    const orLess = this.peek()?.kind === '<';
    if (orLess) this.next();
    const valueToken = this.peek();
    if (valueToken?.kind !== 'number') {
      throw new DiceError(
        `Missing which result to reroll after "${token.text}" (e.g. 2d6r1).`,
        token.position,
      );
    }
    this.next();
    const value = this.number(valueToken);
    if (value < 1) throw new DiceError(`A d${faces} never shows ${value}.`, valueToken.position);
    if (!orLess && value > faces) {
      throw new DiceError(
        `A d${faces} never shows ${value}, so "${token.text}${value}" would never reroll.`,
        valueToken.position,
      );
    }
    const high = Math.min(value, faces);
    if (!once && orLess && high >= faces) {
      throw new DiceError(
        `Rerolling every result of a d${faces} would never end.`,
        valueToken.position,
      );
    }
    return { low: orLess ? 1 : value, high, once };
  }

  // "adv" / "dis" right after a dice group: 2 dice, keep the highest / lowest
  advantage(group: DiceGroup, token: Token) {
    const name = token.text === 'adv' ? 'Advantage' : 'Disadvantage';
    if (group.advantage || group.keep || group.count !== 1) {
      throw new DiceError(
        `${name} applies to a single die: write 1d20 ${token.text}.`,
        token.position,
      );
    }
    group.count = 2;
    group.keep = { which: token.text === 'adv' ? 'highest' : 'lowest', count: 1 };
    group.advantage = token.text === 'adv' ? 'advantage' : 'disadvantage';
  }

  // "1d20+5 adv": a word left at the end applies to the only d20 of the expression
  trailingAdvantage() {
    const token = this.peek();
    if (!this.isWord(token, 'adv', 'dis')) return;
    this.next();
    const d20s = this.groups.filter((g) => g.faces === 20 && g.count === 1 && !g.keep);
    if (d20s.length !== 1) {
      const name = token!.text === 'adv' ? 'Advantage' : 'Disadvantage';
      throw new DiceError(
        `${name} needs exactly one 1d20 to apply to (e.g. 1d20+5 ${token!.text}).`,
        token!.position,
      );
    }
    this.advantage(d20s[0], token!);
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
  parser.trailingAdvantage();
  parser.done();

  const { groups } = parser;
  if (groups.length === 0) throw new DiceError('Add at least one die, like 1d20.');
  const dice = groups.reduce((sum, g) => sum + g.count, 0);
  if (dice > MAX_DICE) throw new DiceError(`Roll at most ${MAX_DICE} dice at once.`);
  const { min, max } = bounds(root, true);
  if (Math.max(Math.abs(min), Math.abs(max)) > MAX_TOTAL) {
    throw new DiceError(
      `The total could go past ${MAX_TOTAL.toLocaleString('en')}: use smaller numbers.`,
    );
  }
  return { expression: formatExpression(root), root, groups };
}
