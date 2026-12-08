// Magic item entry: banner with rarity and attunement, effects, description, base items
import LinkedText from '../LinkedText';
import { useCategory } from '../data';
import { capitalize, entryLink, matchingEquipment } from '../format';
import type { Equipment, MagicItem } from '../types';

type Effect = MagicItem['effects'][number];

const kinds: Record<MagicItem['kind'], string> = {
  armor: 'Armor',
  potion: 'Potion',
  ring: 'Ring',
  rod: 'Rod',
  scroll: 'Scroll',
  staff: 'Staff',
  wand: 'Wand',
  weapon: 'Weapon',
  'wondrous-item': 'Wondrous item',
};

// "+1 to attack rolls", "Strength becomes 19"
function effectLabel(e: Effect): string | null {
  const targets: Record<string, string> = {
    attack: 'attack rolls',
    damage: 'damage rolls',
    'armor-class': 'Armor Class',
    'saving-throw': 'saving throws',
    'spell-attack': 'spell attack rolls',
    initiative: 'Initiative',
  };
  if (e.type === 'bonus' && typeof e.value === 'number') return `+${e.value} to ${targets[e.to]}`;
  if (e.type === 'set-ability-score') return `${e.ability.toUpperCase()} becomes ${e.value}`;
  return null;
}

export default function MagicItemView({ item }: { item: MagicItem }) {
  const equipment = useCategory<Equipment>('equipment').data ?? [];
  const bases =
    item.appliesTo && (item.kind === 'weapon' || item.kind === 'armor')
      ? matchingEquipment(item.appliesTo, item.kind, equipment)
      : [];
  const effects = item.effects.map(effectLabel).filter((e): e is string => e !== null);

  return (
    <article className="entry">
      <span className="entry-breadcrumb">
        Magic items › {kinds[item.kind]} › {capitalize(item.rarity.replace('-', ' '))}
      </span>
      <div className="item-banner">
        <h1>{item.name}</h1>
        <div className="item-tags">
          <span className={`rarity rarity-${item.rarity}`}>
            {capitalize(item.rarity.replace('-', ' '))}
          </span>
          <span className="tag tag-light">
            {kinds[item.kind]}
            {item.appliesTo && ` · ${item.appliesTo.toLowerCase()}`}
          </span>
          {item.attunement && (
            <span className="tag tag-gold">
              Requires attunement{item.attunementBy && ` by a ${item.attunementBy.toLowerCase()}`}
            </span>
          )}
        </div>
      </div>

      <div className="entry-split">
        <div className="entry-main">
          {effects.length > 0 && (
            <div className="key-facts">
              {effects.map((e) => (
                <div key={e} className="key-fact">
                  <small>Effect</small>
                  <span>{e}</span>
                </div>
              ))}
            </div>
          )}
          {item.forms && item.forms.length > 0 && (
            <section>
              <h2>Forms</h2>
              <ul className="item-forms">
                {item.forms.map((f) => (
                  <li key={f.name}>
                    <b>{f.name}</b>
                    <span className={`rarity rarity-${f.rarity}`}>
                      {capitalize(f.rarity.replace('-', ' '))}
                    </span>
                    {f.action?.healing && <span>Regain {f.action.healing.dice} Hit Points</span>}
                    {f.effects?.map(effectLabel).filter(Boolean).join(', ')}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="entry-text">
            <h2>Description</h2>
            {item.description.map((p) => (
              <p key={p}>
                <LinkedText text={p} />
              </p>
            ))}
          </section>
          {item.variants && item.variants.length > 0 && (
            <section>
              <h2>Variants</h2>
              <p className="link-row">
                {item.variants.map((v) => (
                  <a key={v} href={entryLink('magic-items', v)}>
                    {v.replace(/-(\d)$/, ' +$1').replace(/-/g, ' ')}
                  </a>
                ))}
              </p>
            </section>
          )}
          {item.variantOf && (
            <p className="link-row">
              Variant of{' '}
              <a href={entryLink('magic-items', item.variantOf)}>
                {capitalize(item.variantOf.replace(/-/g, ' '))}
              </a>
            </p>
          )}
        </div>
        {bases.length > 0 && (
          <aside className="side-card">
            <span className="side-card-title">Can be made from</span>
            <p>Its own damage and properties still apply.</p>
            <ul className="base-items">
              {bases.map((b) => (
                <li key={b.index}>
                  <a href={entryLink('equipment', b.index)}>{b.name}</a>
                  <span>
                    {b.weapon
                      ? `${b.weapon.damage.dice} ${b.weapon.damage.type}`
                      : b.armor &&
                        (b.armor.category === 'shield'
                          ? `+${b.armor.baseAc} AC`
                          : `AC ${b.armor.baseAc}`)}
                  </span>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </article>
  );
}
