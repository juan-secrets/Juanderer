import { z } from 'zod';
import { distinctEndsError, hasDistinctEnds, Point } from '../geometry';

// A window blocks movement but not sight; a curtain blocks sight but not movement
export const Wall = z
  .object({
    id: z.uuid(),
    a: Point,
    b: Point,
    blocksMovement: z.boolean().default(true),
    blocksSight: z.boolean().default(true),
  })
  .refine(hasDistinctEnds, distinctEndsError);
export type Wall = z.infer<typeof Wall>;

export const DoorState = z.enum(['open', 'closed']);
export type DoorState = z.infer<typeof DoorState>;

// A closed door acts as a wall. This is the state at the start of a scene;
// the table service then tracks doors opened or closed during play.
export const Door = z
  .object({
    id: z.uuid(),
    a: Point,
    b: Point,
    state: DoorState.default('closed'),
  })
  .refine(hasDistinctEnds, distinctEndsError);
export type Door = z.infer<typeof Door>;
