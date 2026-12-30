import { describe, expect, it } from 'vitest';
import { sampleScene, sampleToken } from '../testing/fixtures';
import { Scene, Token } from './index';

describe('Token', () => {
  it('has no name for the players by default', () => {
    expect(Token.parse(sampleToken()).playerName).toBeNull();
  });

  it('has no other image or side for the players by default', () => {
    expect(Token.parse(sampleToken())).toMatchObject({ playerImageUrl: null, playerSide: null });
  });

  it('rejects an unknown side for the players', () => {
    expect(Token.safeParse({ ...sampleToken(), playerSide: 'traitor' }).success).toBe(false);
  });

  it('fills the defaults: medium size, visible, no vision', () => {
    expect(Token.parse(sampleToken())).toMatchObject({
      size: 'medium',
      hidden: false,
      providesVision: false,
    });
  });

  it('accepts the three kinds of source', () => {
    const sources = [
      { kind: 'character', characterId: sampleToken().source.characterId },
      { kind: 'monster', monsterId: 'goblin' },
      { kind: 'custom' },
    ];
    for (const source of sources) {
      expect(Token.safeParse({ ...sampleToken(), source }).success).toBe(true);
    }
  });

  it('rejects a source missing its id or of an unknown kind', () => {
    expect(Token.safeParse({ ...sampleToken(), source: { kind: 'monster' } }).success).toBe(false);
    expect(Token.safeParse({ ...sampleToken(), source: { kind: 'trap' } }).success).toBe(false);
  });

  it('rejects a cell outside the grid', () => {
    expect(Token.safeParse({ ...sampleToken(), cell: { col: -1, row: 0 } }).success).toBe(false);
    expect(Token.safeParse({ ...sampleToken(), cell: { col: 1.5, row: 0 } }).success).toBe(false);
  });
});

describe('Scene', () => {
  it('accepts a scene and fills the fog defaults', () => {
    const scene = Scene.parse(sampleScene());
    expect(scene.fog).toEqual({ enabled: true, autoReveal: true, explored: [{ col: 3, row: 2 }] });
  });

  it('keeps the door states of its copy of the map', () => {
    const scene = sampleScene();
    scene.map.doors[0] = { ...scene.map.doors[0], state: 'open' } as (typeof scene.map.doors)[0];
    expect(Scene.parse(scene).map.doors[0].state).toBe('open');
  });
});
