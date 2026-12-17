import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { transaction } from './db';

// A pool with one fake connection, whose queries fail when `failing` contains them
function fakePool(failing: string[] = []) {
  const query = vi.fn(async (sql: string) => {
    if (failing.includes(sql)) throw new Error(`${sql} failed`);
  });
  const release = vi.fn();
  const pool = { connect: async () => ({ query, release }) } as unknown as pg.Pool;
  return { pool, release, queries: () => query.mock.calls.map(([sql]) => sql) };
}

describe('transaction', () => {
  it('commits and returns the result', async () => {
    const { pool, release, queries } = fakePool();
    expect(await transaction(pool, async () => 'done')).toBe('done');
    expect(queries()).toEqual(['BEGIN', 'COMMIT']);
    expect(release).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('rolls back, then throws the error of the work', async () => {
    const { pool, release, queries } = fakePool();
    const work = () => Promise.reject(new Error('duplicate email'));
    await expect(transaction(pool, work)).rejects.toThrow('duplicate email');
    expect(queries()).toEqual(['BEGIN', 'ROLLBACK']);
    expect(release).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('keeps the first error and drops the connection when the rollback fails too', async () => {
    const { pool, release } = fakePool(['ROLLBACK']);
    const work = () => Promise.reject(new Error('connection lost'));
    await expect(transaction(pool, work)).rejects.toThrow('connection lost');
    expect(release).toHaveBeenCalledExactlyOnceWith(true);
  });
});
