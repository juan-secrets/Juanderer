// Loads SRD categories from /api/srd once per page visit
import { useEffect, useState } from 'react';
import { fetchCategories, fetchEntries, type SrdCategory } from '../srd/api';
import { buildTermIndex, linkedCategories, type TermIndex } from './links';
import type { Entry } from './types';

const emptyTerms = buildTermIndex([]);

const cache = new Map<string, Promise<Entry[]>>();

export function loadCategory(name: string): Promise<Entry[]> {
  let entries = cache.get(name);
  if (!entries) {
    entries = fetchEntries(name) as Promise<Entry[]>;
    // A failed request is retried the next time
    entries.catch(() => cache.delete(name));
    cache.set(name, entries);
  }
  return entries;
}

export type Loaded<T> = { data: T; error: null } | { data: null; error: string | null };

// Entries of a category: { data: null, error: null } while loading
export function useCategory<T = Entry>(name: string): Loaded<T[]> {
  const [state, setState] = useState<{ name: string; result: Loaded<T[]> } | null>(null);
  useEffect(() => {
    let current = true;
    loadCategory(name).then(
      (data) => current && setState({ name, result: { data: data as T[], error: null } }),
      (err: Error) => current && setState({ name, result: { data: null, error: err.message } }),
    );
    return () => {
      current = false;
    };
  }, [name]);
  return state?.name === name ? state.result : { data: null, error: null };
}

export function useCategoryCounts(): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    fetchCategories().then(
      (list: SrdCategory[]) => setCounts(Object.fromEntries(list.map((c) => [c.name, c.count]))),
      () => setCounts({}),
    );
  }, []);
  return counts;
}

let termIndex: Promise<TermIndex> | null = null;

// Names of the entries that text can link to; empty until loaded, or if loading fails
export function useTermIndex(): TermIndex {
  const [terms, setTerms] = useState<TermIndex>(emptyTerms);
  useEffect(() => {
    let current = true;
    termIndex ??= Promise.all(
      linkedCategories.map(async (category) => ({
        category,
        entries: await loadCategory(category),
      })),
    ).then(buildTermIndex);
    termIndex.then(
      (index) => current && setTerms(index),
      () => {
        termIndex = null;
      },
    );
    return () => {
      current = false;
    };
  }, []);
  return terms;
}
