// Entry of the other categories: its text, then its other simple fields as facts
import LinkedText from '../LinkedText';
import type { ReactNode } from 'react';
import { abilityNames, capitalize, entryLink, humanize } from '../format';
import type { AbilityScore, Entry, Equipment } from '../types';
import { Fact } from './MonsterView';

interface Rule {
  title: string;
  text: string;
}

// Fields shown as text, not as facts
const textFields = [
  'index',
  'name',
  'description',
  'rules',
  'effects',
  'action',
  'summary',
  'costInCp',
  'cost',
  'weapon',
  'armor',
  'tool',
  'weight',
  'feat',
  'equipment',
  'abilityScores',
  'skillProficiencies',
  'toolProficiencyChoices',
];

// Links to other glossary entries, separated by commas
function links(category: string, indexes: string[]): ReactNode {
  return indexes.map((index, i) => (
    <span key={index}>
      <a href={entryLink(category, index)}>{humanize(index)}</a>
      {i < indexes.length - 1 && ','}
    </span>
  ));
}

// Background fields that are objects or point to other entries
function backgroundFacts(entry: Entry): [string, ReactNode][] {
  const facts: [string, ReactNode][] = [];
  const scores = entry.abilityScores as AbilityScore[] | undefined;
  if (scores) facts.push(['Ability scores', scores.map((a) => abilityNames[a]).join(', ')]);
  const feat = entry.feat as { name: string; index: string; note?: string } | undefined;
  if (feat) {
    facts.push([
      'Feat',
      <a href={entryLink('feats', feat.index)}>
        {feat.name}
        {feat.note && ` (${feat.note})`}
      </a>,
    ]);
  }
  const skills = entry.skillProficiencies as string[] | undefined;
  if (skills?.length) facts.push(['Skills', links('skills', skills)]);
  const equipment = entry.equipment as { description: string } | undefined;
  if (equipment) facts.push(['Equipment', equipment.description]);
  return facts;
}

// Equipment fields that are objects, written out
function equipmentFacts(entry: Entry): [string, ReactNode][] {
  const facts: [string, ReactNode][] = [];
  const cost = entry.cost as { amount: number; unit: string } | undefined;
  if (cost) facts.push(['Cost', `${cost.amount} ${cost.unit}`]);
  if (typeof entry.weight === 'number') facts.push(['Weight', `${entry.weight} lb`]);
  const weapon = entry.weapon as Equipment['weapon'];
  if (weapon) {
    facts.push(['Weapon', `${capitalize(weapon.category)} ${weapon.kind}`]);
    facts.push(['Damage', `${weapon.damage.dice} ${weapon.damage.type}`]);
    if (weapon.versatileDamage)
      facts.push(['Two-handed', `${weapon.versatileDamage.dice} ${weapon.versatileDamage.type}`]);
    if (weapon.range)
      facts.push([
        'Range',
        `${weapon.range.normal}${weapon.range.long ? `/${weapon.range.long}` : ''} ft`,
      ]);
    if (weapon.throwRange)
      facts.push(['Thrown', `${weapon.throwRange.normal}/${weapon.throwRange.long} ft`]);
    if (weapon.properties.length)
      facts.push(['Properties', links('weapon-properties', weapon.properties)]);
    facts.push(['Mastery', links('weapon-masteries', [weapon.mastery])]);
  }
  const armor = entry.armor as Equipment['armor'];
  if (armor) {
    facts.push(['Armor', humanize(armor.category)]);
    const dex = armor.addDex
      ? armor.maxDex !== undefined
        ? ` + Dex (max ${armor.maxDex})`
        : ' + Dex'
      : '';
    facts.push([
      'Armor Class',
      armor.category === 'shield' ? `+${armor.baseAc}` : `${armor.baseAc}${dex}`,
    ]);
    if (armor.strengthMinimum) facts.push(['Strength', `${armor.strengthMinimum}+ needed`]);
    if (armor.stealthDisadvantage) facts.push(['Stealth', 'Disadvantage']);
  }
  const tool = entry.tool as Equipment['tool'];
  if (tool) {
    facts.push(['Ability', tool.ability.toUpperCase()]);
    for (const use of tool.uses) facts.push([use.action, `DC ${use.dc}`]);
  }
  return facts;
}

function display(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value) && value.every((v) => typeof v === 'string' || typeof v === 'number')) {
    return value.length
      ? value.map((v) => (typeof v === 'string' ? humanize(v) : v)).join(', ')
      : null;
  }
  return null;
}

export default function GenericView({ category, entry }: { category: string; entry: Entry }) {
  const rules = Array.isArray(entry.rules) ? (entry.rules as Rule[]) : [];
  const description =
    typeof entry.description === 'string'
      ? [entry.description]
      : ((entry.description as string[] | undefined) ?? []);
  const facts: (readonly [string, ReactNode])[] = [
    ...backgroundFacts(entry),
    ...Object.entries(entry)
      .filter(([key]) => !textFields.includes(key))
      .map(
        ([key, value]) =>
          [capitalize(key.replace(/([A-Z])/g, ' $1').toLowerCase()), display(value)] as const,
      )
      .filter((pair): pair is readonly [string, string] => pair[1] !== null),
    ...equipmentFacts(entry),
  ];

  return (
    <article className="entry entry-split">
      <div className="entry-main">
        <span className="entry-breadcrumb">{category}</span>
        <h1>{entry.name}</h1>
        <section className="entry-text">
          {description.map((p) => (
            <p key={p}>
              <LinkedText text={p} />
            </p>
          ))}
          {rules.map((r) => (
            <p key={r.title}>
              {r.title !== entry.name && <b>{r.title}. </b>}
              <LinkedText text={r.text} />
            </p>
          ))}
        </section>
      </div>
      {facts.length > 0 && (
        <aside className="facts-card">
          <div className="facts-card-head">
            <span>Facts</span>
          </div>
          <dl className="facts facts-stacked">
            {facts.map(([key, value]) => (
              <Fact key={key} label={key} value={value} />
            ))}
          </dl>
        </aside>
      )}
    </article>
  );
}
