// Spell entry: description on the left, spell facts on the right
import LinkedText from '../LinkedText';
import {
  abilityNames,
  capitalize,
  castingTime,
  components,
  howItPlays,
  ordinal,
  spellLevel,
  spellRange,
} from '../format';
import type { Spell } from '../types';
import { Fact } from './MonsterView';

export default function SpellView({ spell: s }: { spell: Spell }) {
  const steps = howItPlays(s);
  const a = s.action;
  const area = a?.areas?.[0];
  return (
    <article className="entry entry-split">
      <div className="entry-main">
        <span className="entry-breadcrumb">
          Spells › {spellLevel(s.level)} › {capitalize(s.school)}
        </span>
        <h1>{s.name}</h1>
        {s.monsterOnly && (
          <p className="entry-note">
            Above the levels Juanderer covers: only monsters cast this spell.
          </p>
        )}
        {steps.length > 0 && (
          <div className="how-it-plays">
            <h2>How it plays</h2>
            <ol>
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}
        <section className="entry-text">
          <h2>Description</h2>
          {s.description.map((p) => (
            <p key={p}>
              <LinkedText text={p} />
            </p>
          ))}
          {s.higherLevels && (
            <>
              <h2>Using a higher-level spell slot</h2>
              <p>
                <LinkedText text={s.higherLevels} />
              </p>
            </>
          )}
          {s.cantripUpgrade && (
            <>
              <h2>Cantrip upgrade</h2>
              <p>
                <LinkedText text={s.cantripUpgrade} />
              </p>
            </>
          )}
        </section>
      </div>
      <aside className="facts-card" aria-label="Spell facts">
        <div className="facts-card-head">
          <span>Spell facts</span>
          <small>{s.level === 0 ? 'Cantrip' : `Level ${s.level}`}</small>
        </div>
        <dl className="facts facts-stacked">
          <Fact
            label="Casting time"
            value={castingTime(s.castingTime) + (s.ritual ? ' or Ritual' : '')}
          />
          <Fact label="Range" value={spellRange(s.range)} />
          {area && <Fact label="Area" value={`${area.size}-ft ${area.shape}`} />}
          <Fact
            label="Duration"
            value={
              s.concentration ? `Concentration, up to ${s.duration.toLowerCase()}` : s.duration
            }
          />
          {a?.attack && <Fact label="Attack" value={`${capitalize(a.attack)} spell attack`} />}
          {a?.save && (
            <Fact
              label="Saving throw"
              value={`${abilityNames[a.save.ability]} · ${a.save.onSuccess === 'half' ? 'half on success' : 'no effect on success'}`}
            />
          )}
          {a?.damage && (
            <Fact
              label="Damage"
              value={a.damage.map((d, i) => (
                <span key={i} className="tag tag-damage">
                  {d.dice} {d.type ?? d.typeChoices?.join('/')}
                </span>
              ))}
            />
          )}
          {a?.healing && (
            <Fact
              label="Healing"
              value={`${a.healing.dice}${a.healing.addModifier ? ' + modifier' : ''}`}
            />
          )}
          <Fact label="Components" value={components(s.components)} />
          <Fact label="School" value={capitalize(s.school)} />
          {s.classes.length > 0 && (
            <Fact label="Classes" value={s.classes.map(capitalize).join(', ')} />
          )}
          {s.level > 0 && <Fact label="Spell slot" value={`${ordinal(s.level)} level or higher`} />}
        </dl>
      </aside>
    </article>
  );
}
