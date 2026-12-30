import type { CreateMapInput, GameMap, MapSummary, UpdateMapInput } from 'juanderer-shared';
import type pg from 'pg';

interface MapRecord {
  id: string;
  campaign_id: string;
  name: string;
  width: number;
  height: number;
  grid: GameMap['grid'];
  background: GameMap['background'];
  elements: GameMap['elements'];
  walls: GameMap['walls'];
  doors: GameMap['doors'];
  created_at: Date;
  updated_at: Date;
}

function toMap(row: MapRecord): GameMap {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    name: row.name,
    width: row.width,
    height: row.height,
    grid: row.grid,
    background: row.background,
    elements: row.elements,
    walls: row.walls,
    doors: row.doors,
  };
}

// The columns a map update can change. jsonb values are sent as JSON text: given as is,
// pg would turn a JavaScript array into a PostgreSQL array instead of a JSON one.
const UPDATABLE = {
  name: { column: 'name', json: false },
  width: { column: 'width', json: false },
  height: { column: 'height', json: false },
  grid: { column: 'grid', json: true },
  background: { column: 'background', json: true },
  elements: { column: 'elements', json: true },
  walls: { column: 'walls', json: true },
  doors: { column: 'doors', json: true },
} as const satisfies Record<keyof UpdateMapInput, { column: string; json: boolean }>;

// A new map starts empty: no background, elements, walls or doors
export async function createMap(pool: pg.Pool, input: CreateMapInput): Promise<GameMap> {
  const { rows } = await pool.query<MapRecord>(
    `INSERT INTO maps.maps (campaign_id, name, width, height, grid)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [input.campaignId, input.name, input.width, input.height, JSON.stringify(input.grid)],
  );
  return toMap(rows[0]);
}

export async function findMap(pool: pg.Pool, id: string): Promise<GameMap | null> {
  const { rows } = await pool.query<MapRecord>('SELECT * FROM maps.maps WHERE id = $1', [id]);
  return rows[0] ? toMap(rows[0]) : null;
}

// The maps of a campaign, last edited first, without their elements, walls and doors
export async function listMaps(pool: pg.Pool, campaignId: string): Promise<MapSummary[]> {
  const { rows } = await pool.query<
    Pick<MapRecord, 'id' | 'name' | 'width' | 'height' | 'grid' | 'background' | 'updated_at'>
  >(
    `SELECT id, name, width, height, grid, background, updated_at FROM maps.maps
     WHERE campaign_id = $1
     ORDER BY updated_at DESC, id`,
    [campaignId],
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    width: row.width,
    height: row.height,
    grid: row.grid,
    background: row.background,
    updatedAt: row.updated_at.toISOString(),
  }));
}

// Replaces the fields given, keeps the others. null: the map does not exist.
export async function updateMap(
  pool: pg.Pool,
  id: string,
  changes: UpdateMapInput,
): Promise<GameMap | null> {
  const sets: string[] = [];
  const values: unknown[] = [id];
  for (const [field, { column, json }] of Object.entries(UPDATABLE)) {
    const value = changes[field as keyof UpdateMapInput];
    if (value === undefined) continue;
    values.push(json ? JSON.stringify(value) : value);
    sets.push(`${column} = $${values.length}`);
  }
  const { rows } = await pool.query<MapRecord>(
    `UPDATE maps.maps SET ${[...sets, 'updated_at = now()'].join(', ')}
     WHERE id = $1
     RETURNING *`,
    values,
  );
  return rows[0] ? toMap(rows[0]) : null;
}

// false: the map did not exist
export async function deleteMap(pool: pg.Pool, id: string): Promise<boolean> {
  const { rowCount } = await pool.query('DELETE FROM maps.maps WHERE id = $1', [id]);
  return rowCount === 1;
}
