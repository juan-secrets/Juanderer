import { GameMap } from 'juanderer-shared';
import { z } from 'zod';
import { internalGet } from './internal';

// A map as the GM drew it, for the table service, which copies it when a scene starts.
// The maps service owns the maps and answers GET /internal/maps/:id.

// null when the map does not exist
export type MapReader = (mapId: string) => Promise<GameMap | null>;

export function createMapReader(mapsUrl: string, internalToken: string): MapReader {
  const uuid = z.uuid();
  return async (mapId) => {
    // Not an id: no map can match, and the URL stays well formed
    if (!uuid.safeParse(mapId).success) return null;
    return internalGet(`${mapsUrl}/internal/maps/${mapId}`, internalToken, GameMap);
  };
}
