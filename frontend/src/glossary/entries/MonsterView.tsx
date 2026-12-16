// Monster entry: a stat block
import LinkedText from '../LinkedText';
import { abilityNames, capitalize, challengeRating, humanize, modifier, signed } from '../format';
import type { AbilityScore, Monster, MonsterAction } from '../types';

const abilities = Object.keys(abilityNames) as AbilityScore[];

export default function MonsterView({ monster: m }: { monster: Monster }) {
  const speed = Object.entries(m.speed)
    .filter(([key, value]) => key !== 'hover' && value)
    .map(([key, value]) => (key === 'walk' ? `${value} ft` : `${key} ${value} ft`))
    .join(', ');
  const senses = [
    ...(['darkvision', 'blindsight', 'tremorsense', 'truesight'] as const)
      .filter((s) => m.senses[s])
      .map((s) => `${capitalize(s)} ${m.senses[s]} ft`),
    `Passive Perception ${m.senses.passivePerception}`,
  ].join(', ');
  const skills = Object.entries(m.skills)
    .map(([s, v]) => `${humanize(s)} ${signed(v)}`)
    .join(', ');
  const saves = Object.entries(m.savingThrows)
    .map(([a, v]) => `${abilityNames[a as AbilityScore].slice(0, 3)} ${signed(v)}`)
    .join(', ');
  const type = `${m.sizes.join(' or ')} ${m.swarmOf ? `swarm of ${m.swarmOf} ` : ''}${capitalize(m.creatureType)}`;

  return (
    <article className="entry">
      <span className="entry-breadcrumb">Monsters › {capitalize(m.creatureType)}</span>
      <div className="entry-title-row">
        <h1>{m.name}</h1>
        <span className="entry-subtitle">
          {type}, {capitalize(m.alignment)}
        </span>
      </div>

      <div className="statblock">
        <div className="stat-tiles">
          <Tile value={String(m.armorClass)} label="Armor Class" />
          <Tile value={String(m.hitPoints)} label="Hit Points" />
          <Tile value={`${m.speed.walk} ft`} label="Speed" />
          <Tile value={modifier(m.abilities.dex)} label="Initiative" />
          <Tile value={`CR ${challengeRating(m.challengeRating)}`} label={`${m.xp} XP`} />
        </div>
        <div className="ability-row">
          {abilities.map((a) => (
            <div key={a}>
              {a.toUpperCase()}
              <b>
                {m.abilities[a]} ({modifier(m.abilities[a])})
              </b>
            </div>
          ))}
        </div>

        <div className="statblock-columns">
          <div className="statblock-details">
            <h2>Details</h2>
            <dl className="facts">
              <Fact label="Hit dice" value={m.hitDice} />
              {speed !== `${m.speed.walk} ft` && (
                <Fact label="Speed" value={speed + (m.speed.hover ? ' (hover)' : '')} />
              )}
              {saves && <Fact label="Saving throws" value={saves} />}
              {skills && <Fact label="Skills" value={skills} />}
              <Fact label="Senses" value={senses} />
              <Fact label="Languages" value={m.languages || 'None'} />
              {m.damageResistances.length > 0 && (
                <Fact label="Resistances" value={m.damageResistances.join(', ')} />
              )}
              {m.damageImmunities.length > 0 && (
                <Fact label="Immunities" value={m.damageImmunities.join(', ')} />
              )}
              {m.damageVulnerabilities.length > 0 && (
                <Fact label="Vulnerable" value={m.damageVulnerabilities.join(', ')} />
              )}
              {m.conditionImmunities.length > 0 && (
                <Fact label="Can't be" value={m.conditionImmunities.map(capitalize).join(', ')} />
              )}
              {m.gear && <Fact label="Gear" value={m.gear} />}
              <Fact label="Proficiency" value={signed(m.proficiencyBonus)} />
            </dl>
          </div>
          <div className="statblock-actions">
            <ActionList title="Traits" actions={m.traits} />
            <ActionList title="Actions" actions={m.actions} />
            <ActionList title="Bonus actions" actions={m.bonusActions} />
            <ActionList title="Reactions" actions={m.reactions} />
            <ActionList title="Legendary actions" actions={m.legendaryActions} />
          </div>
        </div>
      </div>
    </article>
  );
}

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat-tile">
      <span>{value}</span>
      <small>{label}</small>
    </div>
  );
}

export function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ActionList({ title, actions }: { title: string; actions: MonsterAction[] }) {
  if (actions.length === 0) return null;
  return (
    <section>
      <h2>{title}</h2>
      {actions.map((a) => (
        <div key={a.name} className="monster-action">
          <div className="monster-action-head">
            <b>{a.name}.</b>
            {a.attack && (
              <span className="tag">
                {capitalize(a.attack.kind.replace(/-/g, ' '))} · {signed(a.attack.bonus)}
                {a.attack.reach !== undefined && ` · reach ${a.attack.reach} ft`}
                {a.attack.range &&
                  ` · ${a.attack.range.normal}${a.attack.range.long ? `/${a.attack.range.long}` : ''} ft`}
              </span>
            )}
            {a.save && (
              <span className="tag">
                {abilityNames[a.save.ability]} save
                {a.save.dc !== undefined && ` DC ${a.save.dc}`}
              </span>
            )}
            {a.damage?.map((d, i) => (
              <span key={i} className="tag tag-damage">
                {d.dice} {d.type}
              </span>
            ))}
            {a.uses && <span className="tag tag-uses">{usesLabel(a.uses)}</span>}
          </div>
          <p>
            <LinkedText text={a.text} />
          </p>
        </div>
      ))}
    </section>
  );
}

function usesLabel(uses: NonNullable<MonsterAction['uses']>): string {
  if ('recharge' in uses) return uses.recharge === 6 ? 'Recharge 6' : `Recharge ${uses.recharge}–6`;
  if ('perDay' in uses) return `${uses.perDay}/day`;
  return 'Recharges after a rest';
}
