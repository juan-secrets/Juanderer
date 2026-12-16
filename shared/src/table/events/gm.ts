import { z } from 'zod';
import { Cell } from '../../maps/grid';
import { DoorState } from '../../maps/walls';
import { Scene } from '../scene';
import { type ClientEvents, SceneJoin, type ServerEvents } from './common';

// Events of the GM namespace: the GM sees and controls everything

export const TokenMove = z.object({
  tokenId: z.uuid(),
  to: Cell,
});
export type TokenMove = z.infer<typeof TokenMove>;

// The target state is sent rather than "toggle", so sending it twice changes nothing
export const DoorSet = z.object({
  doorId: z.uuid(),
  state: DoorState,
});
export type DoorSet = z.infer<typeof DoorSet>;

// Manual fog: cells revealed or covered again by the GM (brush or rectangle)
export const FogCells = z.object({
  cells: z.array(Cell).min(1).max(10000),
});
export type FogCells = z.infer<typeof FogCells>;

export const gmClientEvents = {
  'scene:join': SceneJoin,
  'token:move': TokenMove,
  'door:set': DoorSet,
  'fog:reveal': FogCells,
  'fog:hide': FogCells,
};
export type GmClientEvents = ClientEvents<typeof gmClientEvents>;

// The GM gets the full scene, plus the cells the characters see, to know what the players view shows
export const GmScene = Scene.extend({
  visible: z.array(Cell),
});
export type GmScene = z.infer<typeof GmScene>;

export const TokenMoved = z.object({
  tokenId: z.uuid(),
  cell: Cell,
});
export type TokenMoved = z.infer<typeof TokenMoved>;

export const DoorChanged = DoorSet;
export type DoorChanged = DoorSet;

export const GmFogChanged = z.object({
  explored: z.array(Cell),
  visible: z.array(Cell),
});
export type GmFogChanged = z.infer<typeof GmFogChanged>;

export const gmServerEvents = {
  'scene:state': GmScene,
  'token:moved': TokenMoved,
  'door:changed': DoorChanged,
  'fog:changed': GmFogChanged,
};
export type GmServerEvents = ServerEvents<typeof gmServerEvents>;
