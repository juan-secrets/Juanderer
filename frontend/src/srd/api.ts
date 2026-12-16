// Calls to the srd service, through the gateway (/api/srd/...)
import type { SrdCategory, SrdVersion } from 'juanderer-shared';

// Response shapes come from juanderer-shared, the same contracts the srd service follows
export type { SrdCategory, SrdVersion } from 'juanderer-shared';

// Any entry, for pages that show every category as raw data
export interface SrdEntry {
  index: string;
  name: string;
  [field: string]: unknown;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`/api/srd${path}`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export const fetchVersion = () => get<SrdVersion>('/version');
export const fetchCategories = () => get<SrdCategory[]>('/categories');
export const fetchEntries = (category: string) => get<SrdEntry[]>(`/${category}`);
