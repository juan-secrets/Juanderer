import { z } from 'zod';

// Drawing order, bottom to top. The gm layer is never sent to the players view.
export const LayerName = z.enum(['background', 'decor', 'tokens', 'gm']);
export type LayerName = z.infer<typeof LayerName>;

// Tokens live in the table service, so a map element can go on any layer but tokens
export const ElementLayer = LayerName.exclude(['tokens']);
export type ElementLayer = z.infer<typeof ElementLayer>;
