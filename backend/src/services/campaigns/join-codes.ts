import { randomInt } from 'node:crypto';
import { JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH } from 'juanderer-shared';

// A new join code, drawn with the secure generator: 31^6, about 887 million codes, so guessing
// one is hopeless, all the more with the join attempts limited (see app.ts)
export function newJoinCode(random: (max: number) => number = randomInt): string {
  let code = '';
  for (let i = 0; i < JOIN_CODE_LENGTH; i++)
    code += JOIN_CODE_ALPHABET[random(JOIN_CODE_ALPHABET.length)];
  return code;
}
