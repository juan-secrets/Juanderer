import { z } from 'zod';
import { Cell } from '../maps/grid';
import { GameMap } from '../maps/map';
import { MapElement } from '../maps/images';
import { Token } from './tokens';

// What the players view is allowed to receive. Every schema here is strict:
// a field it does not list (hidden, source, walls, the gm layer...) makes validation fail,
// so a leak of hidden data shows up as an error instead of reaching the browser.

// Only the background and decor layers: an element of the gm layer is rejected
export const PlayerMapElement = z.strictObject({
  ...MapElement.shape,
  layer: z.enum(['background', 'decor']),
});
export type PlayerMapElement = z.infer<typeof PlayerMapElement>;

// No walls or doors: line of sight is computed by the server, and walls under the fog
// would give away the layout of rooms the characters have not seen
export const PlayerMap = z.strictObject({
  ...GameMap.pick({ name: true, width: true, height: true, grid: true, background: true }).shape,
  elements: z.array(PlayerMapElement),
});
export type PlayerMap = z.infer<typeof PlayerMap>;

// No source (a character or monster id), no hidden flag, no vision flag, no GM name
export const PlayerToken = z.strictObject({
  // imageUrl and side: the ones chosen for the players (playerImageUrl, playerSide) if any
  ...Token.pick({ id: true, imageUrl: true, side: true, size: true, cell: true }).shape,
  // Filled from playerName (or the character's name), never from the GM name.
  // null: the players view shows the side only ("Enemy")
  name: z.string().nullable(),
});
export type PlayerToken = z.infer<typeof PlayerToken>;

export const PlayerFog = z.strictObject({
  enabled: z.boolean(),
  // Cells seen at least once: drawn dimmed
  explored: z.array(Cell),
  // Cells the characters see right now: drawn fully
  visible: z.array(Cell),
});
export type PlayerFog = z.infer<typeof PlayerFog>;

// Only the tokens the characters can see right now
export const PlayerScene = z.strictObject({
  id: z.uuid(),
  map: PlayerMap,
  tokens: z.array(PlayerToken),
  fog: PlayerFog,
});
export type PlayerScene = z.infer<typeof PlayerScene>;
