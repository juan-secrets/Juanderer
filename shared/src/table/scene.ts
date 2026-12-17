import { z } from 'zod';
import { GameMap } from '../maps/map';
import { FogState } from './fog';
import { Token } from './tokens';

// A map being played. When the GM starts a scene, the table service copies the map
// from the maps service: later edits in the editor do not change a scene in progress,
// and doors are opened or closed on this copy.
export const Scene = z.object({
  id: z.uuid(),
  campaignId: z.uuid(),
  map: GameMap,
  tokens: z.array(Token),
  fog: FogState,
});
export type Scene = z.infer<typeof Scene>;
