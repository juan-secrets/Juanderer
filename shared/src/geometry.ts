import { z } from 'zod';

// Every position on a map is in pixels of the map, origin at the top-left corner
export const Point = z.object({
  x: z.number(),
  y: z.number(),
});
export type Point = z.infer<typeof Point>;

// Walls and doors are segments from a to b: both ends must differ
export function hasDistinctEnds({ a, b }: { a: Point; b: Point }): boolean {
  return a.x !== b.x || a.y !== b.y;
}

export const distinctEndsError = { message: 'A segment needs two distinct points', path: ['b'] };
