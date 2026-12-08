import { z } from 'zod';
import { Cell } from '../maps/grid';

// Fog of war, stored cell by cell. "Explored" cells stay revealed once seen;
// what the characters see right now is computed from line of sight, not stored.
export const FogState = z.object({
  // Off: the whole map is visible to the players
  enabled: z.boolean().default(true),
  // On: cells seen by tokens that provide vision are revealed automatically
  autoReveal: z.boolean().default(true),
  // Revealed by the GM by hand or by line of sight
  explored: z.array(Cell),
});
export type FogState = z.infer<typeof FogState>;
