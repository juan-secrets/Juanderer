// Developer page to check what the SRD import put in the database: #/srd
import { useEffect, useState } from 'react';
import {
  fetchCategories,
  fetchEntries,
  fetchVersion,
  type SrdCategory,
  type SrdEntry,
  type SrdVersion,
} from './api';
import './srd.css';

interface Props {
  // Category shown, from the URL (#/srd/<category>); undefined shows the first one
  category?: string;
}

export default function SrdPage({ category }: Props) {
  const [version, setVersion] = useState<SrdVersion | null>(null);
  const [categories, setCategories] = useState<SrdCategory[]>([]);
  const [entries, setEntries] = useState<{ category: string; list: SrdEntry[] } | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selected = category ?? categories[0]?.name;

  useEffect(() => {
    Promise.all([fetchVersion(), fetchCategories()]).then(
      ([v, c]) => {
        setVersion(v);
        setCategories(c);
      },
      (err: Error) => setError(err.message),
    );
  }, []);

  useEffect(() => {
    if (!selected) return;
    fetchEntries(selected).then(
      (list) => setEntries({ category: selected, list }),
      (err: Error) => setError(err.message),
    );
  }, [selected]);

  if (error) {
    return (
      <main className="srd">
        <h1>SRD</h1>
        <p role="alert">Error: {error}</p>
      </main>
    );
  }

  const current = categories.find((c) => c.name === selected);
  const list = entries && entries.category === selected ? entries.list : null;
  const filtered = list?.filter((e) => e.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <main className="srd">
      <h1>SRD in the database</h1>
      {version && (
        <p className="srd-version">
          SRD {version.srdVersion} · imported {new Date(version.importedAt).toLocaleString()} ·
          source <a href={version.source}>{version.source.replace('https://github.com/', '')}</a> at{' '}
          <code>{version.sourceCommit.slice(0, 7)}</code>
          {version.scope && <> · levels 1 to {version.scope.maxCharacterLevel}</>}
          {version.scope?.maxMagicItemRarity && (
            <> · magic items up to {version.scope.maxMagicItemRarity.replace('-', ' ')}</>
          )}
          {version.scope?.maxChallengeRating !== undefined && (
            <> · monsters up to CR {version.scope.maxChallengeRating}</>
          )}
        </p>
      )}

      <div className="srd-layout">
        <nav aria-label="SRD categories">
          <ul>
            {categories.map((c) => (
              <li key={c.name}>
                <a href={`#/srd/${c.name}`} aria-current={c.name === selected ? 'page' : undefined}>
                  {c.label} <span className="srd-count">{c.count}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="srd-category-title">
          <h2 id="srd-category-title">{current?.label ?? '...'}</h2>
          <label className="srd-search">
            Search by name{' '}
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          {!filtered && <p>Loading...</p>}
          {filtered && (
            <>
              <p className="srd-count-line">
                {filtered.length} of {list?.length} entries. Open one to see its stored data.
              </p>
              <ul className="srd-entries">
                {filtered.map((entry) => (
                  <li key={entry.index}>
                    <details>
                      <summary>
                        {entry.name} <code>{entry.index}</code>
                      </summary>
                      <pre>{JSON.stringify(entry, null, 2)}</pre>
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
