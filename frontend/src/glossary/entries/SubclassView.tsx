// Subclass page: what it is, then each of its features written out in full
import LinkedText from '../LinkedText';
import { useCategory } from '../data';
import { capitalize, entryLink, humanize } from '../format';
import type { ClassFeature, Subclass } from '../types';
import { Fact } from './MonsterView';

export default function SubclassView({ subclass: s }: { subclass: Subclass }) {
  const features = (useCategory<ClassFeature>('class-features').data ?? [])
    .filter((f) => f.subclass === s.index)
    .sort((a, b) => a.level - b.level);
  const className = humanize(s.class);

  return (
    <article className="entry entry-split">
      <div className="entry-main">
        <span className="entry-breadcrumb">
          Subclasses › <a href={entryLink('classes', s.class)}>{className}</a>
        </span>
        <h1>{s.name}</h1>
        <div className="entry-title-row">
          <span className="entry-subtitle">{capitalize(s.summary.toLowerCase())}</span>
        </div>
        <section className="entry-text">
          <p>
            <LinkedText text={s.description} />
          </p>
        </section>
        <section className="entry-text">
          <h2>Features</h2>
          {features.map((f) => (
            <div key={f.index} className="subclass-feature">
              <h3>
                {f.name} <span className="tag tag-light">Level {f.level}</span>
              </h3>
              {f.rules.map((r, i) => (
                <p key={i}>
                  {r.title !== f.name && <b>{r.title}. </b>}
                  <LinkedText text={r.text} />
                </p>
              ))}
            </div>
          ))}
        </section>
      </div>
      <aside className="facts-card">
        <div className="facts-card-head">
          <span>Facts</span>
        </div>
        <dl className="facts facts-stacked">
          <Fact label="Class" value={<a href={entryLink('classes', s.class)}>{className}</a>} />
          {features.length > 0 && <Fact label="Chosen at" value={`Level ${features[0].level}`} />}
          <Fact label="Features" value={features.map((f) => f.name).join(', ') || 'None yet'} />
          <Fact label="Shown up to" value="Level 5" />
        </dl>
      </aside>
    </article>
  );
}
