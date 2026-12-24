import type { ReactNode } from 'react';
import type { ParsedDice } from 'juanderer-rules';
import DieIcon from './DieIcon';
import { dieDesigns } from './labels';
import NumberBlock from './NumberBlock';
import { groupNote, MAX_DRAWN, previewSentence, previewTokens, type PreviewToken } from './preview';

const SYMBOLS = { '+': '+', '-': '−', '*': '×' } as const;

// One line of drawn dice; `die` draws each die, given its faces, and `number` each plain number
function PreviewRow({
  tokens,
  die,
  number,
}: {
  tokens: PreviewToken[];
  die: (faces: number) => ReactNode;
  number: (value: number) => ReactNode;
}) {
  return (
    <div className="dice-preview__row" aria-hidden="true">
      {tokens.map((token, i) => {
        if (token.kind === 'number') {
          return (
            <span key={i} className="dice-preview__number">
              {number(token.value)}
            </span>
          );
        }
        if (token.kind === 'op') {
          return (
            <span key={i} className="dice-preview__op">
              {SYMBOLS[token.op]}
            </span>
          );
        }
        if (token.kind === 'paren') {
          return (
            <span key={i} className="dice-preview__op">
              {token.side === 'open' ? '(' : ')'}
            </span>
          );
        }
        const { count, faces } = token.group;
        const note = groupNote(token.group);
        const drawn = count > MAX_DRAWN ? 1 : count;
        return (
          <span key={i} className="dice-preview__group">
            <span className="dice-preview__dice">
              {Array.from({ length: drawn }, (_, d) => (
                <span key={d} className="dice-preview__die">
                  {die(faces)}
                </span>
              ))}
              {count > MAX_DRAWN && <span className="dice-preview__count">×{count}</span>}
            </span>
            {note && <span className="dice-preview__note">{note}</span>}
          </span>
        );
      })}
    </div>
  );
}

// The dice of the expression being typed, drawn as they are typed: "2d6+3" shows two d6 and +3
export default function DicePreview({ parsed }: { parsed: ParsedDice | null }) {
  if (!parsed) return <div className="dice-preview dice-preview--empty" />;
  const tokens = previewTokens(parsed);

  return (
    <div className="dice-preview">
      <p className="dice-tray__spoken">You are rolling {previewSentence(tokens)}.</p>
      {dieDesigns.map((design) => (
        <div key={design.id} className="dice-preview__design">
          <p className="dice-preview__design-name" aria-hidden="true">
            {design.name}
          </p>
          <PreviewRow
            tokens={tokens}
            number={(value) => <NumberBlock value={value} design={design.id} />}
            die={(faces) => (
              // The kind of die on a tag at its corner, the same size on every die
              <span className="dice-preview__tagged">
                <DieIcon faces={faces} design={design.id} />
                <span className="dice-preview__tag">d{faces}</span>
              </span>
            )}
          />
        </div>
      ))}
    </div>
  );
}
