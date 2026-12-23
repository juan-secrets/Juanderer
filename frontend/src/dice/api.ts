import type { RollInput, StoredRoll } from 'juanderer-shared';
import { api } from '../api/client';

// Calls to the dice service

// The roller always gets the whole roll back
export function roll(input: RollInput): Promise<StoredRoll> {
  return api<StoredRoll>('/dice/rolls', { method: 'POST', body: input });
}
