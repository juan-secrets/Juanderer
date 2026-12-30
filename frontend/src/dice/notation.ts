import { DiceError, type ParsedDice, parseDice } from 'juanderer-rules';

// What the tray knows about the expression being typed, before anything is sent
export type ExpressionCheck =
  | { state: 'empty' }
  | { state: 'valid'; expression: string; parsed: ParsedDice }
  | { state: 'invalid'; message: string };

// Read in the browser with the same parser as the server, so a mistake shows while typing
export function checkExpression(text: string): ExpressionCheck {
  if (!text.trim()) return { state: 'empty' };
  try {
    const parsed = parseDice(text);
    return { state: 'valid', expression: parsed.expression, parsed };
  } catch (err) {
    if (err instanceof DiceError) return { state: 'invalid', message: err.message };
    throw err;
  }
}

// The dice of the quick buttons
export const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

// A quick die button: "1d6" from nothing, "1d20+5+1d6" from "1d20+5". The same die as the last
// one counts up: "1d8+2d6" from "1d8+1d6". Not after "-" or "*", where it would not add a die.
export function addDie(text: string, faces: number): string {
  const current = text.trim();
  if (!current) return `1d${faces}`;
  const last = /(^|\+\s*)(\d*)\s*d\s*(\d+)$/i.exec(current);
  if (last && Number(last[3]) === faces) {
    return `${current.slice(0, last.index)}${last[1]}${(Number(last[2]) || 1) + 1}d${faces}`;
  }
  return `${current}+1d${faces}`;
}

export type Advantage = 'adv' | 'dis';

// The first d20 of the expression with advantage or disadvantage ("1d20 adv+5"). Without a
// single d20 to change, adds one to what is typed: "2d6+1d20 adv".
// Asking again for the same one removes it.
export function withAdvantage(text: string, wanted: Advantage): string {
  const current = text.trim();
  const d20 = /(^|[^\d])1?d20(?!\d)(\s*(adv|dis)\b)?/i.exec(current);
  if (!d20) return current ? `${current}+1d20 ${wanted}` : `1d20 ${wanted}`;
  const lead = d20[1];
  const already = d20[3]?.toLowerCase();
  const replaced = already === wanted ? `${lead}1d20` : `${lead}1d20 ${wanted}`;
  return current.slice(0, d20.index) + replaced + current.slice(d20.index + d20[0].length);
}
