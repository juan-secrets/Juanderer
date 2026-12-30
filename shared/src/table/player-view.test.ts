import { describe, expect, it } from 'vitest';
import { samplePlayerScene, sampleToken } from '../testing/fixtures';
import { PlayerScene } from './index';

// The players view must never receive hidden data (subject, block 03-B).
// Each test adds one piece of hidden data to a valid scene and expects a failure.

function issuesOf(data: unknown): string[] {
  const result = PlayerScene.safeParse(data);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('PlayerScene', () => {
  it('accepts a filtered scene', () => {
    expect(PlayerScene.safeParse(samplePlayerScene()).success).toBe(true);
  });

  it('rejects a token marked as hidden', () => {
    const scene = samplePlayerScene();
    const tokens = [{ ...scene.tokens[0], hidden: true }];
    expect(issuesOf({ ...scene, tokens })).toContain('Unrecognized key: "hidden"');
  });

  it('rejects a token that tells what it stands for', () => {
    const scene = samplePlayerScene();
    const tokens = [{ ...scene.tokens[0], source: sampleToken().source }];
    expect(issuesOf({ ...scene, tokens })).toContain('Unrecognized key: "source"');
  });

  it('accepts a token without a name for the players', () => {
    const scene = samplePlayerScene();
    const tokens = [{ ...scene.tokens[0], name: null }];
    expect(PlayerScene.safeParse({ ...scene, tokens }).success).toBe(true);
  });

  it('rejects a token that still carries its player name field', () => {
    const scene = samplePlayerScene();
    const tokens = [{ ...scene.tokens[0], playerName: 'Old woman' }];
    expect(issuesOf({ ...scene, tokens })).toContain('Unrecognized key: "playerName"');
  });

  it('rejects a token that still carries its player image and side fields', () => {
    const scene = samplePlayerScene();
    const tokens = [{ ...scene.tokens[0], playerImageUrl: null, playerSide: null }];
    expect(issuesOf({ ...scene, tokens })).toContain(
      'Unrecognized keys: "playerImageUrl", "playerSide"',
    );
  });

  it('rejects a token that tells whether it gives vision', () => {
    const scene = samplePlayerScene();
    const tokens = [{ ...scene.tokens[0], providesVision: true }];
    expect(issuesOf({ ...scene, tokens })).toContain('Unrecognized key: "providesVision"');
  });

  it('rejects an element of the gm layer', () => {
    const scene = samplePlayerScene();
    const elements = [{ ...scene.map.elements[0], layer: 'gm' }];
    expect(PlayerScene.safeParse({ ...scene, map: { ...scene.map, elements } }).success).toBe(
      false,
    );
  });

  it('rejects walls and doors', () => {
    const scene = samplePlayerScene();
    expect(issuesOf({ ...scene, map: { ...scene.map, walls: [] } })).toContain(
      'Unrecognized key: "walls"',
    );
    expect(issuesOf({ ...scene, map: { ...scene.map, doors: [] } })).toContain(
      'Unrecognized key: "doors"',
    );
  });

  it('rejects the campaign id and the autoReveal setting', () => {
    const scene = samplePlayerScene();
    expect(issuesOf({ ...scene, campaignId: sampleToken().id })).toContain(
      'Unrecognized key: "campaignId"',
    );
    expect(issuesOf({ ...scene, fog: { ...scene.fog, autoReveal: true } })).toContain(
      'Unrecognized key: "autoReveal"',
    );
  });
});
