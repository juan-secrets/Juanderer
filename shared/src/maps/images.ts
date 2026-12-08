import { z } from 'zod';
import { ElementLayer } from './layers';

// Image files are served by the maps service; the URL may be relative to the gateway
const ImageUrl = z.string().min(1).max(2048);

export const BackgroundImage = z.object({
  url: ImageUrl,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type BackgroundImage = z.infer<typeof BackgroundImage>;

// A picture placed on the map: furniture, trees, or a GM-only marker on the gm layer
export const MapElement = z.object({
  id: z.uuid(),
  layer: ElementLayer,
  imageUrl: ImageUrl,
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  // Degrees, clockwise
  rotation: z.number().min(0).lt(360).default(0),
});
export type MapElement = z.infer<typeof MapElement>;
