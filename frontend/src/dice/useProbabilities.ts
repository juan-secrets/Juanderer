import type { DiceProbabilities } from 'juanderer-shared';
import { useEffect, useState } from 'react';
import { getProbabilities } from './api';

// Wait this long after the last keystroke: large expressions take the server a few tenths of
// a second, and in the browser they would freeze the typing
const PAUSE_MS = 300;

export interface ProbabilitiesState {
  // The last chances received: kept while the next ones load, so the chart does not jump
  data: DiceProbabilities | null;
  // `data` is for another expression than the one typed
  stale: boolean;
  failed: boolean;
}

// The chances of a valid, normalized expression; null clears them
export function useProbabilities(expression: string | null): ProbabilitiesState {
  const [data, setData] = useState<DiceProbabilities | null>(null);
  // The expression whose request failed: the error is not shown for the next one typed
  const [failedFor, setFailedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!expression) return;
    let current = true;
    const timer = window.setTimeout(() => {
      setFailedFor(null);
      getProbabilities(expression).then(
        (answer) => {
          if (current) setData(answer);
        },
        () => current && setFailedFor(expression),
      );
    }, PAUSE_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [expression]);

  if (!expression) return { data: null, stale: false, failed: false };
  return { data, stale: data?.expression !== expression, failed: failedFor === expression };
}
