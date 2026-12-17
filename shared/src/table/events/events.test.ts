import { describe, expect, it } from 'vitest';
import { sampleMap, sampleToken } from '../../testing/fixtures';
import { Ack, gmClientEvents, playersClientEvents, playersServerEvents } from './index';

describe('players namespace', () => {
  it('lets the players view only join a scene', () => {
    expect(Object.keys(playersClientEvents)).toEqual(['scene:join']);
  });

  it('rejects hidden data in a token coming into sight', () => {
    const { id, name, imageUrl, side, cell } = sampleToken();
    const token = { id, name, imageUrl, side, size: 'medium', cell };
    expect(playersServerEvents['token:shown'].safeParse({ token }).success).toBe(true);
    expect(
      playersServerEvents['token:shown'].safeParse({ token: { ...token, hidden: false } }).success,
    ).toBe(false);
  });
});

describe('gm namespace', () => {
  it('validates a token move', () => {
    const move = gmClientEvents['token:move'];
    expect(move.safeParse({ tokenId: sampleToken().id, to: { col: 4, row: 2 } }).success).toBe(
      true,
    );
    expect(move.safeParse({ tokenId: 'not-a-uuid', to: { col: 4, row: 2 } }).success).toBe(false);
    expect(move.safeParse({ tokenId: sampleToken().id, to: { col: -1, row: 2 } }).success).toBe(
      false,
    );
  });

  it('asks for the target state of a door, not a toggle', () => {
    const doorId = sampleMap().doors[0].id;
    expect(gmClientEvents['door:set'].safeParse({ doorId, state: 'open' }).success).toBe(true);
    expect(gmClientEvents['door:set'].safeParse({ doorId, state: 'toggle' }).success).toBe(false);
  });

  it('reveals between 1 and 10000 cells at once', () => {
    const reveal = gmClientEvents['fog:reveal'];
    const cells = (count: number) => Array.from({ length: count }, (_, col) => ({ col, row: 0 }));
    expect(reveal.safeParse({ cells: cells(1) }).success).toBe(true);
    expect(reveal.safeParse({ cells: [] }).success).toBe(false);
    expect(reveal.safeParse({ cells: cells(10001) }).success).toBe(false);
  });
});

describe('Ack', () => {
  it('carries an error message only when the action failed', () => {
    expect(Ack.safeParse({ ok: true }).success).toBe(true);
    expect(Ack.safeParse({ ok: false, error: 'A wall blocks the way' }).success).toBe(true);
    expect(Ack.safeParse({ ok: false }).success).toBe(false);
  });
});
