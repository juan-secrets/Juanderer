import type { RollEntry, StoredRoll } from 'juanderer-shared';
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { listRolls } from './api';
import { withNewer, withOlder } from './history';

const PAGE = 20;

export interface RollHistoryState {
  rolls: RollEntry[];
  loading: boolean;
  error: string | null;
  hasOlder: boolean;
  loadOlder: () => Promise<void>;
  // A roll just made, shown at once without waiting for the next refresh
  add: (roll: StoredRoll) => void;
}

const message = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Something went wrong. Try again.';

// A campaign's rolls, or your own without campaignId. With `refreshEvery` (ms), asks again for
// the latest rolls while the page is visible: rolls are not pushed live until the table exists.
export function useRollHistory(campaignId?: string, refreshEvery?: number): RollHistoryState {
  const [rolls, setRolls] = useState<RollEntry[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    listRolls({ campaignId, limit: PAGE }).then(
      (page) => {
        if (!current) return;
        setRolls(page.rolls);
        setNextBefore(page.nextBefore);
        setLoading(false);
      },
      (err) => {
        if (!current) return;
        setError(message(err));
        setLoading(false);
      },
    );
    return () => {
      current = false;
    };
  }, [campaignId]);

  useEffect(() => {
    if (!refreshEvery) return;
    // Like the first load: an answer for another campaign, or after leaving, is dropped
    let current = true;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      // A failed refresh keeps what is shown; the next one tries again
      listRolls({ campaignId, limit: PAGE }).then(
        (page) => {
          if (current) setRolls((shown) => withNewer(shown, page.rolls));
        },
        () => {},
      );
    }, refreshEvery);
    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [campaignId, refreshEvery]);

  const loadOlder = useCallback(async () => {
    if (!nextBefore) return;
    try {
      const page = await listRolls({ campaignId, before: nextBefore, limit: PAGE });
      setRolls((shown) => withOlder(shown, page.rolls));
      setNextBefore(page.nextBefore);
      setError(null);
    } catch (err) {
      setError(message(err));
    }
  }, [campaignId, nextBefore]);

  const add = useCallback((roll: StoredRoll) => {
    setRolls((shown) => withNewer(shown, [roll]));
  }, []);

  return { rolls, loading, error, hasOlder: nextBefore !== null, loadOlder, add };
}
