// The glossary: every SRD entry, browsable by category. #/glossary/<category>/<entry>
import { CurrentEntry } from './current-entry';
import { useState } from 'react';
import { findGlossaryCategory, groups } from './categories';
import { entryLink } from './format';
import { useCategory, useCategoryCounts } from './data';
import ClassView from './entries/ClassView';
import GenericView from './entries/GenericView';
import MagicItemView from './entries/MagicItemView';
import MonsterView from './entries/MonsterView';
import SpeciesView from './entries/SpeciesView';
import SpellView from './entries/SpellView';
import SubclassView from './entries/SubclassView';
import type { ClassEntry, Entry, MagicItem, Monster, Species, Spell, Subclass } from './types';
import './glossary.css';

interface Props {
  category?: string;
  entry?: string;
}

export default function GlossaryPage({ category: categoryName, entry: entryIndex }: Props) {
  const category = findGlossaryCategory(categoryName);
  const counts = useCategoryCounts();
  const { data: entries, error } = useCategory(category.name);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<{ category: string; label: string } | null>(null);

  // A filter belongs to the category it was picked in
  const activeFilter =
    filter?.category === category.name
      ? category.filters?.find((f) => f.label === filter.label)
      : undefined;
  const results = (entries ?? [])
    .filter((e) => e.name.toLowerCase().includes(search.trim().toLowerCase()))
    .filter((e) => !activeFilter || activeFilter.matches(e))
    .sort((a, b) => a.name.localeCompare(b.name));
  const selected = (entries ?? []).find((e) => e.index === entryIndex) ?? results[0];

  return (
    <div className="glossary">
      <header className="glossary-header">
        <a href="#/" className="glossary-brand">
          Juanderer
        </a>
        <span className="glossary-title">Glossary</span>
        <div className="glossary-spacer" />
        <label className="glossary-search">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <span className="visually-hidden">Search {category.label.toLowerCase()}</span>
          <input
            type="search"
            value={search}
            placeholder={`Search ${category.label.toLowerCase()}…`}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </header>

      <div className="glossary-body">
        <nav aria-label="Categories" className="glossary-nav">
          {groups.map((group) => (
            <div key={group.label}>
              <span className="glossary-nav-group">{group.label}</span>
              {group.categories.map((c) => (
                <a
                  key={c.name}
                  href={`#/glossary/${c.name}`}
                  aria-current={c.name === category.name ? 'page' : undefined}
                  onClick={() => setSearch('')}
                >
                  {c.label} <span>{counts[c.name] ?? ''}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>

        <section aria-label="Results" className="glossary-results">
          {category.filters && (
            <div className="glossary-filters">
              {category.filters.map((f) => {
                const on = activeFilter?.label === f.label;
                return (
                  <button
                    key={f.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setFilter(on ? null : { category: category.name, label: f.label })
                    }
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          )}
          {entries && (
            <p className="glossary-count">
              {results.length} of {entries.length}
            </p>
          )}
          <ul>
            {results.map((e) => (
              <li key={e.index}>
                <a
                  href={entryLink(category.name, e.index)}
                  aria-current={e.index === selected?.index ? 'true' : undefined}
                >
                  <b>{e.name}</b>
                  {category.subtitle && <span>{category.subtitle(e)}</span>}
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* Keyed so a new entry opens scrolled to the top */}
        <main className="glossary-entry" key={`${category.name}/${selected?.index}`}>
          {error && <p role="alert">Could not load the glossary: {error}</p>}
          {!error && !entries && <p>Loading…</p>}
          {selected && (
            <CurrentEntry value={{ category: category.name, index: selected.index }}>
              <EntryView category={category.name} label={category.label} entry={selected} />
            </CurrentEntry>
          )}
        </main>
      </div>
    </div>
  );
}

function EntryView({ category, label, entry }: { category: string; label: string; entry: Entry }) {
  switch (category) {
    case 'monsters':
      return <MonsterView monster={entry as unknown as Monster} />;
    case 'spells':
      return <SpellView spell={entry as unknown as Spell} />;
    case 'species':
      return <SpeciesView species={entry as unknown as Species} />;
    case 'classes':
      return <ClassView entry={entry as unknown as ClassEntry} />;
    case 'subclasses':
      return <SubclassView subclass={entry as unknown as Subclass} />;
    case 'magic-items':
      return <MagicItemView item={entry as unknown as MagicItem} />;
    default:
      return <GenericView category={label} entry={entry} />;
  }
}
