import { z } from 'zod';
import { Cell } from '../../maps/grid';
import { PlayerFog, PlayerScene, PlayerToken } from '../player-view';
import { type ClientEvents, SceneJoin, type ServerEvents } from './common';

// Events of the players namespace: display only, every payload is strict

export const playersClientEvents = {
  'scene:join': SceneJoin,
};
export type PlayersClientEvents = ClientEvents<typeof playersClientEvents>;

// A visible token moved and stays visible
export const PlayerTokenMoved = z.strictObject({
  tokenId: z.uuid(),
  cell: Cell,
});
export type PlayerTokenMoved = z.infer<typeof PlayerTokenMoved>;

// A token comes into sight (it moved, a door opened, the GM unhid it):
// the players view receives it only from this moment
export const PlayerTokenShown = z.strictObject({
  token: PlayerToken,
});
export type PlayerTokenShown = z.infer<typeof PlayerTokenShown>;

// A token goes out of sight: the players view forgets it, including its last position
export const PlayerTokenRemoved = z.strictObject({
  tokenId: z.uuid(),
});
export type PlayerTokenRemoved = z.infer<typeof PlayerTokenRemoved>;

export const playersServerEvents = {
  'scene:state': PlayerScene,
  'token:moved': PlayerTokenMoved,
  'token:shown': PlayerTokenShown,
  'token:removed': PlayerTokenRemoved,
  'fog:changed': PlayerFog,
};
export type PlayersServerEvents = ServerEvents<typeof playersServerEvents>;
