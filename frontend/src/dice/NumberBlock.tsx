import type { CSSProperties } from 'react';
import { NEUTRAL_COLOR } from './DieIcon';

// A plain number of the expression ("+ 3") drawn among the dice as a thin block, seen like the
// cube: front, top and right side, with the same strokes and shades as the dice.
// A neutral brown among the coloured dice. Decorative: the preview's sentence says the number.

// How deep the block looks
const DEPTH = 5;

export default function NumberBlock({ value }: { value: number }) {
  const text = String(value);
  // Wider for more digits, never narrower than a die
  const w = Math.max(32, 14 + 9 * text.length);
  const front = w - 2 - DEPTH;
  const style = {
    width: `${(w / 40) * 2.75}rem`,
    '--die-tint': NEUTRAL_COLOR,
  } as CSSProperties;

  return (
    <svg
      className="die-icon"
      style={style}
      viewBox={`0 0 ${w} 40`}
      aria-hidden="true"
      focusable="false"
    >
      <g className="die-icon__body">
        <polygon className="die-icon__face--light" points={`2,10 ${front},10 ${front},36 2,36`} />
        <polygon
          className="die-icon__face--mid"
          points={`2,10 ${2 + DEPTH},${10 - DEPTH} ${w - 2},${10 - DEPTH} ${front},10`}
        />
        <polygon
          className="die-icon__face--dark"
          points={`${front},10 ${w - 2},${10 - DEPTH} ${w - 2},${36 - DEPTH} ${front},36`}
        />
      </g>
      <text x={(w - DEPTH) / 2} y={28} textAnchor="middle" fontSize={14} className="die-icon__text">
        {text}
      </text>
    </svg>
  );
}
