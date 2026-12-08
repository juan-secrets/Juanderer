// Calls to the srd service, through the gateway (/api/srd/...)

export interface SrdVersion {
  srdVersion: string;
  source: string;
  sourceCommit: string;
  counts: Record<string, number>;
  scope: {
    maxCharacterLevel: number;
    maxMagicItemRarity?: string;
    maxChallengeRating?: number;
  } | null;
  importedAt: string;
}

export interface SrdCategory {
  name: string;
  label: string;
  count: number;
}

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
