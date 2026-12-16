// Checks actions (extracted from the SRD text or written by hand) against the action format
// of juanderer-shared (shared/src/srd/actions.ts), the one the rules engine reads.
import { Action } from 'juanderer-shared';

// Throws when an action does not follow the format; `where` names its owner in the message,
// and the brackets list the fields at fault ("fireball: invalid action (areas.0.size)")
export function validateAction(action: unknown, where: string): Action {
  const result = Action.safeParse(action);
  if (!result.success) {
    const fields = result.error.issues.map((i) => i.path.join('.') || i.message).join(', ');
    throw new Error(`${where}: invalid action (${fields}) ${JSON.stringify(action)}`);
  }
  return result.data;
}
