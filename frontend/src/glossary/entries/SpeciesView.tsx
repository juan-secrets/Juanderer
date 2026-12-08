// Species page: its traits written out, then the lineages to choose from
import LinkedText from '../LinkedText';
import { useCategory } from '../data';
import type { Entry } from '../types';
import { Fact } from './MonsterView';

interface Rule {
  title: string;
  text: string;
}
interface Trait extends Entry {
  rules: Rule[];
}
interface Subspecies extends Entry {
  species: string;
  traits: { index: string; level: number }[];
}
export interface Species extends Entry {
  sizes: string[];
  speed: number;
  creatureType: string;
  traits: string[];
}

export default function SpeciesView({ species }: { species: Species }) {
  const traits = useCategory<Trait>('traits').data ?? [];
  const subspecies = (useCategory<Subspecies>('subspecies').data ?? []).filter(
    (s) => s.species === species.index,
  );
  const trait = (index: string) => traits.find((t) => t.index === index);

  return (
    <article className="entry entry-split">
      <div className="entry-main">
        <span className="entry-breadcrumb">Species</span>
        <h1>{species.name}</h1>
        <section className="entry-text">
          <h2>Traits</h2>
          {species.traits.map((index) => {
            const t = trait(index);
            if (!t) return null;
            return t.rules.map((r, i) => (
              <p key={`${index}-${i}`}>
                <b>{i === 0 ? t.name : r.title}. </b>
                <LinkedText text={r.text} />
              </p>
            ));
          })}
        </section>
        {subspecies.length > 0 && (
          <section>
            <h2>Choose one</h2>
            <ul className="feature-list">
              {subspecies.map((s) => (
                <li key={s.index}>
                  <span>
                    <b>{s.name}. </b>
                    {s.traits.map((t) => trait(t.index)?.name ?? t.index).join(', ')}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <aside className="facts-card">
        <div className="facts-card-head">
          <span>Facts</span>
        </div>
        <dl className="facts facts-stacked">
          <Fact label="Size" value={species.sizes.join(' or ')} />
          <Fact label="Speed" value={`${species.speed} ft`} />
          <Fact label="Creature type" value={species.creatureType} />
        </dl>
      </aside>
    </article>
  );
}
