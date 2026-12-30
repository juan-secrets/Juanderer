import { z } from 'zod';
import { Grid } from './grid';
import { BackgroundImage, MapElement } from './images';
import { Door, Wall } from './walls';

const MapName = z.string().trim().min(1).max(100);
const MapSize = z.number().int().min(1).max(20000);

// A map as the GM draws it in the editor. Named GameMap so it does not hide the built-in Map.
export const GameMap = z.object({
  id: z.uuid(),
  campaignId: z.uuid(),
  name: MapName,
  width: MapSize,
  height: MapSize,
  grid: Grid,
  background: BackgroundImage.nullable(),
  // No defaults on these lists: in UpdateMapInput a missing list must stay missing,
  // otherwise renaming a map would erase its walls
  elements: z.array(MapElement),
  walls: z.array(Wall),
  doors: z.array(Door),
});
export type GameMap = z.infer<typeof GameMap>;

// Body of a map creation request: the server sets the id; the map starts empty
export const CreateMapInput = GameMap.pick({
  campaignId: true,
  name: true,
  width: true,
  height: true,
  grid: true,
});
export type CreateMapInput = z.infer<typeof CreateMapInput>;

// Body of a map update request: only the fields sent are replaced
export const UpdateMapInput = GameMap.omit({ id: true, campaignId: true }).partial();
export type UpdateMapInput = z.infer<typeof UpdateMapInput>;

// One line of the map list of a campaign: enough to show and pick a map, without its
// elements, walls and doors, which can be long
export const MapSummary = GameMap.pick({
  id: true,
  name: true,
  width: true,
  height: true,
  grid: true,
  background: true,
}).extend({
  updatedAt: z.iso.datetime(),
});
export type MapSummary = z.infer<typeof MapSummary>;

// Query of GET /maps
export const MapListQuery = z.object({ campaignId: z.uuid() });
export type MapListQuery = z.infer<typeof MapListQuery>;

// GET /maps?campaignId=: the maps of a campaign, last edited first
export const MapList = z.object({ maps: z.array(MapSummary) });
export type MapList = z.infer<typeof MapList>;
