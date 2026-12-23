import type { DiceProbabilities, RollHistory, RollInput, StoredRoll } from 'juanderer-shared';
import { api } from '../api/client';

// Calls to the dice service

// The roller always gets the whole roll back
export function roll(input: RollInput): Promise<StoredRoll> {
  return api<StoredRoll>('/dice/rolls', { method: 'POST', body: input });
}

// Without campaignId: your own rolls. Newest first; `before` is the nextBefore of the last page.
export function listRolls(query: { campaignId?: string; before?: string; limit?: number }) {
  const params = new URLSearchParams();
  if (query.campaignId) params.set('campaignId', query.campaignId);
  if (query.before) params.set('before', query.before);
  if (query.limit) params.set('limit', String(query.limit));
  const search = params.toString();
  return api<RollHistory>(search ? `/dice/rolls?${search}` : '/dice/rolls');
}

export function getProbabilities(expression: string): Promise<DiceProbabilities> {
  // URLSearchParams writes "+" as %2B, which the server needs
  return api<DiceProbabilities>(`/dice/probabilities?${new URLSearchParams({ expression })}`);
}
