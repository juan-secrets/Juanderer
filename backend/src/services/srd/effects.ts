// Checks our hand-written effects against the effect format of juanderer-shared
// (shared/src/srd/effects.ts), the one the rules engine reads.
import { Effect } from 'juanderer-shared';

// Throws when an effect does not follow the format; `where` names its owner in the message,
// and the brackets list the fields at fault ("lucky: invalid effect (amounts.0)")
export function validateEffects(effects: unknown, where: string): Effect[] {
  if (!Array.isArray(effects)) throw new Error(`${where}: effects must be an array`);
  return effects.map((effect) => {
    const result = Effect.safeParse(effect);
    if (!result.success) {
      const fields = result.error.issues.map((i) => i.path.join('.') || i.message).join(', ');
      throw new Error(`${where}: invalid effect (${fields}) ${JSON.stringify(effect)}`);
    }
    return result.data;
  });
}
