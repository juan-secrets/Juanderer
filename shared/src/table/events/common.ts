import { z } from 'zod';

// Socket.IO namespaces of the table service. A socket of the players namespace can only
// receive player-safe events and cannot send any action: in a local game, the GM enters
// every action from the GM view.
export const GM_NAMESPACE = '/gm';
export const PLAYERS_NAMESPACE = '/players';

// Answer of the server to every client event (Socket.IO acknowledgement)
export const Ack = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export type Ack = z.infer<typeof Ack>;

// First event of every socket: the server checks the user's role in the campaign,
// puts the socket in the scene's room, then answers with scene:state
export const SceneJoin = z.object({
  sceneId: z.uuid(),
});
export type SceneJoin = z.infer<typeof SceneJoin>;

// Typed Socket.IO event maps built from a record of schemas, so each event name
// is written once: here, with its schema
type Schemas = Record<string, z.ZodType>;

export type ClientEvents<T extends Schemas> = {
  [K in keyof T]: (payload: z.input<T[K]>, ack: (answer: Ack) => void) => void;
};

export type ServerEvents<T extends Schemas> = {
  [K in keyof T]: (payload: z.output<T[K]>) => void;
};
