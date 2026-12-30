import type { RollEntry } from 'juanderer-shared';
import { useState } from 'react';
import { redactedText, visibilityLabel } from './labels';
import type { RollHistoryState } from './useRollHistory';
import './dice.css';

const time = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' });

// Rolls shown at first, and added by "Show more": a long session keeps the page short
const FIRST = 5;
const MORE = 10;

interface RollHistoryProps {
  history: RollHistoryState;
  // The signed-in user, written "You"
  me: string;
  // Display names of the campaign's members; none on your own history
  names?: Map<string, string>;
  empty: string;
  // A roll was picked: its expression goes back in the tray
  onPick: (expression: string) => void;
}

interface RollItemProps {
  roll: RollEntry;
  who: string;
  onPick: (expression: string) => void;
}

function RollItem({ roll, who, onPick }: RollItemProps) {
  const when = (
    <time className="roll-item__time" dateTime={roll.createdAt}>
      {time.format(new Date(roll.createdAt))}
    </time>
  );
  const badge = roll.visibility !== 'public' && (
    <span className={`roll-badge roll-badge--${roll.visibility}`}>
      {visibilityLabel(roll.visibility)}
    </span>
  );

  if (!roll.shown) {
    return (
      <li className="roll-item roll-item--redacted">
        <p className="roll-item__line">
          <span>{redactedText(who)}</span>
          {badge}
          {when}
        </p>
      </li>
    );
  }
  return (
    <li className="roll-item roll-item--pickable">
      <p className="roll-item__line">
        <span className="roll-item__who">{who}</span>
        {roll.label && <span className="roll-item__label">{roll.label}</span>}
        {badge}
        {when}
      </p>
      <p className="roll-item__result">
        <strong className="roll-item__total">{roll.total}</strong>
        <span className="roll-item__expression">
          {/* Its click area covers the whole roll */}
          <button
            className="roll-item__pick"
            type="button"
            title="Put back in the dice field"
            onClick={() => onPick(roll.expression)}
          >
            {roll.expression}
          </button>{' '}
          <span className="roll-item__detail">{roll.detail}</span>
        </span>
      </p>
    </li>
  );
}

// The latest rolls, newest first. A new roll pushes the oldest shown one out of view.
export default function RollHistory({ history, me, names, empty, onPick }: RollHistoryProps) {
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [shown, setShown] = useState(FIRST);
  const nameOf = (userId: string) =>
    userId === me ? 'You' : (names?.get(userId) ?? 'Former member');

  // Rolls already loaded first, then the next page from the server
  async function showMore() {
    if (loadingOlder) return;
    if (shown + MORE > history.rolls.length && history.hasOlder) {
      setLoadingOlder(true);
      await history.loadOlder();
      setLoadingOlder(false);
    }
    setShown((count) => count + MORE);
  }

  if (history.loading) return <p className="dice-tray__hint">Loading the rolls…</p>;

  return (
    <div className="roll-history">
      {history.error && (
        <p className="dice-alert" role="alert">
          {history.error}
        </p>
      )}
      {history.rolls.length === 0 ? (
        <p className="roll-history__empty">{empty}</p>
      ) : (
        <ol className="roll-history__list">
          {history.rolls.slice(0, shown).map((roll) => (
            <RollItem key={roll.id} roll={roll} who={nameOf(roll.userId)} onPick={onPick} />
          ))}
        </ol>
      )}
      {(shown < history.rolls.length || history.hasOlder || shown > FIRST) && (
        <div className="roll-history__more">
          {(shown < history.rolls.length || history.hasOlder) && (
            <button
              className="dice-button dice-button--secondary"
              type="button"
              aria-disabled={loadingOlder}
              onClick={showMore}
            >
              {loadingOlder ? 'Loading…' : `Show ${MORE} more`}
            </button>
          )}
          {shown > FIRST && (
            <button
              className="dice-button dice-button--secondary"
              type="button"
              onClick={() => setShown(FIRST)}
            >
              Show fewer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
