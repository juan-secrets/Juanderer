import { randomInt } from 'node:crypto';
import type { RandomSource } from 'juanderer-rules';

// Real rolls: the operating system's cryptographically secure generator, never Math.random.
// randomInt draws again when the random bytes fall outside a whole number of `faces`-sized
// ranges, so no face comes up more often than another (no modulo bias).
export const secureRandom: RandomSource = (faces) => randomInt(1, faces + 1);
