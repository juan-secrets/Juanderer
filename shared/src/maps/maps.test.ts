import { describe, expect, it } from 'vitest';
import { sampleMap } from '../testing/fixtures';
import { CreateMapInput, GameMap, Grid, MapList, UpdateMapInput } from './index';

describe('GameMap', () => {
  it('accepts a valid map', () => {
    expect(GameMap.safeParse(sampleMap()).success).toBe(true);
  });

  it('fills the defaults of the grid, walls and doors', () => {
    const map = GameMap.parse(sampleMap());
    expect(map.grid).toEqual({
      type: 'square',
      cellSize: 70,
      offsetX: 0,
      offsetY: 0,
      cellDistance: 5,
      distanceUnit: 'ft',
    });
    expect(map.walls[0]).toMatchObject({ blocksMovement: true, blocksSight: true });
    expect(map.doors[0].state).toBe('closed');
    expect(map.elements[0].rotation).toBe(0);
  });

  it('trims the name and rejects an empty one', () => {
    expect(GameMap.parse({ ...sampleMap(), name: '  Crypt  ' }).name).toBe('Crypt');
    expect(GameMap.safeParse({ ...sampleMap(), name: '   ' }).success).toBe(false);
  });

  it('rejects a wall or a door with both ends at the same point', () => {
    const point = { x: 70, y: 70 };
    const wall = { ...sampleMap().walls[0], a: point, b: point };
    const door = { ...sampleMap().doors[0], a: point, b: point };
    expect(GameMap.safeParse({ ...sampleMap(), walls: [wall] }).success).toBe(false);
    expect(GameMap.safeParse({ ...sampleMap(), doors: [door] }).success).toBe(false);
  });

  it('rejects a map element on the tokens layer', () => {
    const element = { ...sampleMap().elements[0], layer: 'tokens' };
    expect(GameMap.safeParse({ ...sampleMap(), elements: [element] }).success).toBe(false);
  });
});

describe('Grid', () => {
  it('accepts the three grid types', () => {
    for (const type of ['square', 'hex-flat', 'hex-pointy']) {
      expect(Grid.safeParse({ type, cellSize: 70 }).success).toBe(true);
    }
  });

  it('rejects an unknown grid type and a cell size out of range', () => {
    expect(Grid.safeParse({ type: 'triangle', cellSize: 70 }).success).toBe(false);
    expect(Grid.safeParse({ type: 'square', cellSize: 5 }).success).toBe(false);
    expect(Grid.safeParse({ type: 'square', cellSize: 501 }).success).toBe(false);
  });
});

describe('CreateMapInput', () => {
  it('keeps only the fields of a new map', () => {
    const input = CreateMapInput.parse(sampleMap());
    expect(Object.keys(input).sort()).toEqual(['campaignId', 'grid', 'height', 'name', 'width']);
  });
});

describe('UpdateMapInput', () => {
  it('does not add missing lists, so renaming a map keeps its walls', () => {
    expect(UpdateMapInput.parse({ name: 'Crypt, level 2' })).toEqual({ name: 'Crypt, level 2' });
  });

  it('drops the id and campaign id, which cannot change', () => {
    expect(
      UpdateMapInput.parse({ id: sampleMap().id, campaignId: sampleMap().campaignId }),
    ).toEqual({});
  });
});

describe('MapList', () => {
  const updatedAt = '2026-12-29T10:00:00.000Z';

  it('keeps a summary of each map, without its elements, walls and doors', () => {
    const list = MapList.parse({ maps: [{ ...sampleMap(), updatedAt }] });
    expect(Object.keys(list.maps[0]).sort()).toEqual([
      'background',
      'grid',
      'height',
      'id',
      'name',
      'updatedAt',
      'width',
    ]);
  });

  it('rejects a summary without its last edit date', () => {
    expect(MapList.safeParse({ maps: [sampleMap()] }).success).toBe(false);
  });
});
