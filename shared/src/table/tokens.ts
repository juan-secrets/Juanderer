import { z } from 'zod';
import { Cell } from '../maps/grid';

// 5e creature sizes: tiny, small and medium tokens take 1 cell, large 2x2, huge 3x3,
// gargantuan 4x4. The rules/vision package turns a size into covered cells.
export const TokenSize = z.enum(['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan']);
export type TokenSize = z.infer<typeof TokenSize>;

// Shown with an icon and a label, never by colour alone (accessibility requirement)
export const TokenSide = z.enum(['ally', 'enemy', 'neutral']);
export type TokenSide = z.infer<typeof TokenSide>;

// What the token stands for: a player character (characters service),
// a monster from the bestiary (compendium service), or a free token made by the GM
export const TokenSource = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('character'), characterId: z.uuid() }),
  z.object({ kind: z.literal('monster'), monsterId: z.string().min(1) }),
  z.object({ kind: z.literal('custom') }),
]);
export type TokenSource = z.infer<typeof TokenSource>;

export const Token = z.object({
  id: z.uuid(),
  // GM label, can give the monster away ("Vampire (disguised)"): never sent to the players
  name: z.string().trim().min(1).max(100),
  // What the players read under the token. null: they only see its side.
  // Player characters need none: the projection uses the character's own name.
  playerName: z.string().trim().min(1).max(100).nullable().default(null),
  imageUrl: z.string().min(1).max(2048).nullable(),
  // The image the players see instead (a disguise). null: they see imageUrl.
  playerImageUrl: z.string().min(1).max(2048).nullable().default(null),
  source: TokenSource,
  side: TokenSide,
  // The side the players see instead (a disguise). null: they see side.
  playerSide: TokenSide.nullable().default(null),
  size: TokenSize.default('medium'),
  // Top-left cell covered by the token
  cell: Cell,
  // Hidden by the GM (an ambush): never sent to the players view, even outside the fog
  hidden: z.boolean().default(false),
  // Its line of sight reveals the fog automatically (player characters)
  providesVision: z.boolean().default(false),
});
export type Token = z.infer<typeof Token>;
