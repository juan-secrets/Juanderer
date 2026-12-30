import type { RollVisibility, StoredRoll } from 'juanderer-shared';
import { type FormEvent, type Ref, useId, useImperativeHandle, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import FormField from '../components/FormField';
import { roll } from './api';
import DicePreview from './DicePreview';
import DieIcon from './DieIcon';
import { average, dieDescription, visibilityChoices } from './labels';
import { addDie, checkExpression, QUICK_DICE, withAdvantage } from './notation';
import ProbabilityChart from './ProbabilityChart';
import { useProbabilities } from './useProbabilities';
import './dice.css';

export interface DiceTrayHandle {
  // Puts an expression in the field, ready to roll: one picked in the history
  fill: (expression: string) => void;
}

interface DiceTrayProps {
  ref?: Ref<DiceTrayHandle>;
  // Rolls for this campaign; none: rolls of your own
  campaignId?: string;
  // The GM may roll hidden; a player rolls public or for the GM
  isGm?: boolean;
  // A roll was made: a history next to the tray shows it at once
  onRolled?: (roll: StoredRoll) => void;
  // The chances start open on the dice page, folded on a campaign page
  chancesOpen?: boolean;
}

const EMPTY = 'Enter a dice expression, like 1d20+5.';

const sentence = (result: StoredRoll) =>
  `${result.label ? `${result.label}: ` : ''}${result.total}. ${result.expression}, rolled ${result.detail}.`;

// Type an expression or tap dice, roll it on the server, see the dice and the chances
export default function DiceTray({
  ref,
  campaignId,
  isGm = false,
  onRolled,
  chancesOpen = false,
}: DiceTrayProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [text, setText] = useState('');
  // Ticked: the expression and its reason stay after a roll, to roll them again
  const [keepTyped, setKeepTyped] = useState(false);
  const [label, setLabel] = useState('');
  const [visibility, setVisibility] = useState<RollVisibility>('public');
  // The mistake shows once the person leaves the field or rolls, not at every keystroke
  const [showCheck, setShowCheck] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<StoredRoll | null>(null);
  // Remembered from one roll to the next
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [spoken, setSpoken] = useState('');

  const check = checkExpression(text);
  // Once rolled, the field is empty: the chances stay on the roll just made until the next one is typed
  const lastRolled = check.state === 'empty' && result ? result.expression : null;
  const chancesOf = check.state === 'valid' ? check.expression : lastRolled;
  const chances = useProbabilities(chancesOf);

  let expressionError = fields.expression;
  if (!expressionError && showCheck && check.state === 'invalid') expressionError = check.message;
  if (!expressionError && showCheck && check.state === 'empty') expressionError = EMPTY;

  function edit(next: string) {
    setText(next);
    setShowCheck(false);
    // A server error about the expression goes once it is edited
    setFields((current) => {
      const rest = { ...current };
      delete rest.expression;
      return rest;
    });
  }

  const focusExpression = () =>
    formRef.current?.querySelector<HTMLInputElement>('input[name="expression"]')?.focus();

  useImperativeHandle(ref, () => ({
    fill(expression) {
      edit(expression);
      focusExpression();
    },
  }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setShowCheck(true);
    if (check.state !== 'valid') {
      focusExpression();
      return;
    }
    setPending(true);
    setAlert(null);
    setFields({});
    try {
      const rolled = await roll({
        expression: check.expression,
        label: label.trim() || undefined,
        campaignId,
        visibility: campaignId ? visibility : undefined,
      });
      setResult(rolled);
      onRolled?.(rolled);
      // Ready for the next roll, unless it was already being typed while this one was sent
      if (!keepTyped) {
        setText((current) => (current === text ? '' : current));
        setLabel((current) => (current === label ? '' : current));
      }
      setShowCheck(false);
      // Emptied first, so the same sentence twice is still announced
      setSpoken('');
      window.setTimeout(() => setSpoken(sentence(rolled)), 50);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length > 0) {
        setFields(err.fields);
      } else {
        setAlert(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
      }
    } finally {
      setPending(false);
    }
  }

  const choices = visibilityChoices(isGm);
  const chancesData = chances.data;
  const rolledHere =
    result && chancesData?.expression === result.expression ? result.total : undefined;

  return (
    <div className="dice-tray">
      <form ref={formRef} className="dice-tray__form" noValidate onSubmit={onSubmit}>
        {alert && (
          <p className="dice-alert" role="alert">
            {alert}
          </p>
        )}
        <FormField
          label="Dice"
          name="expression"
          hint="Like 1d20+5, 4d6kh3 (keep the 3 highest) or 1d20 adv"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="form-field__input dice-tray__expression"
          value={text}
          onChange={(event) => edit(event.target.value)}
          onBlur={() => setShowCheck(check.state !== 'empty')}
          error={expressionError}
        />
        <DicePreview parsed={check.state === 'valid' ? check.parsed : null} />

        <div className="dice-tray__quick" role="group" aria-label="Quick dice">
          {QUICK_DICE.map((faces) => (
            <button
              key={faces}
              className="dice-chip"
              type="button"
              aria-label={`Add a d${faces}`}
              onClick={() => edit(addDie(text, faces))}
            >
              d{faces}
            </button>
          ))}
          <button
            className="dice-chip"
            type="button"
            onClick={() => edit(withAdvantage(text, 'adv'))}
          >
            Advantage
          </button>
          <button
            className="dice-chip"
            type="button"
            onClick={() => edit(withAdvantage(text, 'dis'))}
          >
            Disadvantage
          </button>
          <button className="dice-chip dice-chip--quiet" type="button" onClick={() => edit('')}>
            Clear
          </button>
        </div>

        <FormField
          label="What for? (optional)"
          name="label"
          hint="Shown in the history: Perception, Fireball damage…"
          autoComplete="off"
          maxLength={60}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          error={fields.label}
        />

        {campaignId && (
          <fieldset className="dice-tray__visibility">
            <legend className="form-field__label">Who sees it</legend>
            {choices.map((choice) => (
              <label key={choice.value} className="dice-tray__choice">
                <input
                  type="radio"
                  name={`${id}-visibility`}
                  value={choice.value}
                  checked={visibility === choice.value}
                  onChange={() => setVisibility(choice.value)}
                />
                <span>
                  <strong>{choice.label}</strong>{' '}
                  <span className="dice-tray__hint">{choice.hint}</span>
                </span>
              </label>
            ))}
            {fields.visibility && <p className="form-field__error">{fields.visibility}</p>}
          </fieldset>
        )}

        <div className="dice-tray__submit">
          <button className="dice-button" type="submit" aria-disabled={pending}>
            {pending ? 'Rolling…' : 'Roll'}
          </button>
          <label className="dice-tray__choice">
            <input
              type="checkbox"
              checked={keepTyped}
              onChange={(event) => setKeepTyped(event.target.checked)}
            />
            <span>Keep what I typed after a roll</span>
          </label>
        </div>
      </form>

      <p className="dice-tray__spoken" role="status">
        {spoken}
      </p>

      {result && (
        // Keyed by the roll, so each new roll tumbles in again
        <section key={result.id} className="dice-result" aria-labelledby={`${id}-result`}>
          <h3 id={`${id}-result`} className="dice-result__title">
            {result.label ?? 'Your roll'}
          </h3>
          <p className="dice-result__total">{result.total}</p>
          <details
            className="dice-result__details"
            open={detailsOpen}
            onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
          >
            <summary>Details</summary>
            <div className="dice-result__body">
              <p className="dice-result__expression">{result.expression}</p>
              {result.groups.map((group, g) => (
                <div key={g} className="dice-result__group">
                  <span className="dice-result__group-name">{group.text}</span>
                  <ul className="dice-result__dice">
                    {group.dice.map((die, d) => (
                      <li key={d} className="dice-result__die" title={dieDescription(die)}>
                        <DieIcon
                          faces={group.faces}
                          value={die.value}
                          dropped={!die.kept}
                          className="die-icon--rolled"
                        />
                        <span className="dice-tray__spoken">{dieDescription(die)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="dice-result__detail">{result.detail}</p>
            </div>
          </details>
        </section>
      )}

      <details className="dice-tray__chances" open={chancesOpen}>
        <summary>Chances</summary>
        {chancesOf === null ? (
          <p className="dice-tray__hint">Type a valid expression to see its chances.</p>
        ) : !chancesData ? (
          <p className="dice-tray__hint" role="status">
            {chances.failed
              ? 'The chances could not be worked out. Try again.'
              : 'Working out the chances…'}
          </p>
        ) : (
          <>
            <dl className="dice-stats">
              <div>
                <dt>Lowest</dt>
                <dd>{chancesData.min ?? 'No limit'}</dd>
              </div>
              <div>
                <dt>Average</dt>
                <dd>{average(chancesData.mean)}</dd>
              </div>
              <div>
                <dt>Highest</dt>
                <dd>{chancesData.max ?? 'No limit'}</dd>
              </div>
            </dl>
            {!chancesData.exact && chancesData.samples && (
              <p className="dice-tray__hint">
                Estimated from {chancesData.samples.toLocaleString('en')} rolls.
              </p>
            )}
            <ProbabilityChart
              probabilities={chancesData}
              rolled={rolledHere}
              stale={chances.stale}
            />
          </>
        )}
      </details>
    </div>
  );
}
