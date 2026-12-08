import { z } from 'zod';

export const GridType = z.enum(['square', 'hex-flat', 'hex-pointy']);
export type GridType = z.infer<typeof GridType>;

export const Grid = z.object({
  type: GridType,
  // Width of one cell in pixels (for hexes: distance between two opposite sides)
  cellSize: z.number().int().min(10).max(500),
  // Shift of the grid so it lines up with the lines drawn on the background image
  offsetX: z.number().default(0),
  offsetY: z.number().default(0),
  // In-game distance covered by one cell: 5 ft in the 5e rules
  cellDistance: z.number().positive().default(5),
  distanceUnit: z.enum(['ft', 'm']).default('ft'),
});
export type Grid = z.infer<typeof Grid>;

// A cell of the grid, counted from the top-left cell (0, 0).
// On a hex grid, rows and columns follow the hex orientation (offset coordinates).
export const Cell = z.object({
  col: z.number().int().min(0),
  row: z.number().int().min(0),
});
export type Cell = z.infer<typeof Cell>;
