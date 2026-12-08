// Class entry: key facts, the class table, features by level, and how to start
import LinkedText from '../LinkedText';
import { useCategory } from '../data';
import { abilityNames, capitalize, entryLink, firstSentence, ordinal, signed } from '../format';
import type { ClassEntry, ClassFeature, ClassLevel, Entry, Subclass } from '../types';
import { Fact } from './MonsterView';

// Names of the class table columns
const columnLabels: Record<string, string> = {
  rageCount: 'Rages',
  rageDamageBonus: 'Rage damage',
  weaponMastery: 'Weapon masteries',
  bardicInspirationDie: 'Bardic Inspiration',
  channelDivinityCharges: 'Channel Divinity',
  wildShapeUses: 'Wild Shape',
  secondWindUses: 'Second Wind',
  martialArtsDie: 'Martial Arts',
  focusPoints: 'Focus points',
  unarmoredMovementBonus: 'Unarmored move',
  favoredEnemies: 'Favored Enemy',
  sneakAttack: 'Sneak Attack',
  sorceryPoints: 'Sorcery points',
  eldritchInvocations: 'Invocations',
};

const casterKinds = { full: 'Full caster', half: 'Half caster', pact: 'Pact Magic' };

export default function ClassView({ entry: c }: { entry: ClassEntry }) {
  const levels = useCategory<ClassLevel>('class-levels').data ?? [];
  const features = useCategory<ClassFeature>('class-features').data ?? [];
  const subclasses = useCategory<Subclass>('subclasses').data ?? [];
  const proficiencies = useCategory<Entry>('proficiencies').data ?? [];

  const rows = levels
    .filter((l) => l.class === c.index && !l.subclass)
    .sort((a, b) => a.level - b.level);
  const ownFeatures = features
    .filter((f) => f.class === c.index && !f.subclass)
    .sort((a, b) => a.level - b.level);
  const featureName = (index: string) => features.find((f) => f.index === index)?.name ?? index;
  const proficiencyName = (index: string) =>
    proficiencies.find((p) => p.index === index)?.name ?? index;
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r.columns)))];
  const slotLevels = Math.max(0, ...rows.map((r) => r.spellcasting?.slots.length ?? 0));
  const abilities = c.primaryAbilities.abilities
    .map((a) => abilityNames[a])
    .join(c.primaryAbilities.need === 'one' ? ' or ' : ' and ');

  return (
    <article className="entry entry-split">
      <div className="entry-main">
        <span className="entry-breadcrumb">Classes</span>
        <h1>{c.name}</h1>
        <div className="key-facts">
          <Key label="Hit die" value={`d${c.hitDie}`} />
          <Key label="Main ability" value={abilities} />
          <Key
            label="Saving throws"
            value={c.savingThrows.map((s) => abilityNames[s].slice(0, 3)).join(' · ')}
          />
          <Key
            label="Spellcasting"
            value={c.spellcasting ? casterKinds[c.spellcasting.kind] : 'None'}
          />
        </div>

        <section>
          <h2>The {c.name} table</h2>
          <div className="table-box">
            <table className="class-table">
              <thead>
                <tr>
                  <th>Level</th>
                  <th>Prof.</th>
                  <th>Features</th>
                  {columns.map((col) => (
                    <th key={col}>{columnLabels[col] ?? col}</th>
                  ))}
                  {slotLevels > 0 && (
                    <>
                      <th>Cantrips</th>
                      <th>Prepared</th>
                      {Array.from({ length: slotLevels }, (_, i) => (
                        <th key={i}>{ordinal(i + 1)}</th>
                      ))}
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.index}>
                    <td className="class-table-level">{r.level}</td>
                    <td>{r.proficiencyBonus !== undefined ? signed(r.proficiencyBonus) : ''}</td>
                    <td className="class-table-features">
                      {r.features.map(featureName).join(', ') || '—'}
                    </td>
                    {columns.map((col) => (
                      <td key={col}>{r.columns[col] ?? '—'}</td>
                    ))}
                    {slotLevels > 0 && (
                      <>
                        <td>{r.spellcasting?.cantrips || '—'}</td>
                        <td>{r.spellcasting?.prepared || '—'}</td>
                        {Array.from({ length: slotLevels }, (_, i) => (
                          <td key={i}>{r.spellcasting?.slots[i] || '—'}</td>
                        ))}
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2>Class features</h2>
          <ul className="feature-list">
            {ownFeatures.map((f) => (
              <li key={f.index}>
                <span className="feature-level">Level {f.level}</span>
                <div>
                  <b>{f.name}.</b> <LinkedText text={firstSentence(f.rules[0]?.text ?? '')} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="entry-side">
        <div className="facts-card">
          <div className="facts-card-head">
            <span>Starting out</span>
          </div>
          <dl className="facts">
            <Fact
              label="Proficient with"
              value={c.proficiencies.map(proficiencyName).join(', ') || 'Nothing extra'}
            />
            {c.proficiencyChoices.map((choice) => (
              <Fact
                key={choice.description}
                label={`Choose ${choice.choose}`}
                value={<LinkedText text={choice.description.replace(/^Choose \d+:\s*/, '')} />}
              />
            ))}
            <Fact label="Equipment" value={c.startingEquipment.description} />
            <Fact
              label="Multiclass"
              value={c.multiclass.prerequisites
                .map((p) => `${abilityNames[p.ability]} ${p.min}+`)
                .join(c.multiclass.need === 'one' ? ' or ' : ' and ')}
            />
          </dl>
        </div>
        {subclasses
          .filter((s) => s.class === c.index)
          .map((s) => (
            <div key={s.index} className="side-card">
              <small>Subclass</small>
              <a className="side-card-title" href={entryLink('subclasses', s.index)}>
                {s.name}
              </a>
              <p>{capitalize(s.summary.toLowerCase())}.</p>
              <ul>
                {features
                  .filter((f) => f.subclass === s.index)
                  .map((f) => (
                    <li key={f.index}>
                      Level {f.level}: {f.name}
                    </li>
                  ))}
              </ul>
            </div>
          ))}
      </aside>
    </article>
  );
}

function Key({ label, value }: { label: string; value: string }) {
  return (
    <div className="key-fact">
      <small>{label}</small>
      <span>{value}</span>
    </div>
  );
}
