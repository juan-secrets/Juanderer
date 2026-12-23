import type { DiceProbabilities } from 'juanderer-shared';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { barIndexOf, labelEvery, percentTicks } from './chart-scale';
import { average, barLabel, chance } from './labels';

// Drawn at the width of its box, so the labels keep their size on a phone
const FALLBACK_WIDTH = 520;
const HEIGHT = 220;
const LEFT = 48;
const RIGHT = 12;
const TOP = 24;
const BOTTOM = 28;
const PLOT_H = HEIGHT - TOP - BOTTOM;
const MAX_BAR = 24;
const GAP = 2;

// A column with a rounded top and a square foot on the baseline
function columnPath(x: number, w: number, h: number): string {
  const base = TOP + PLOT_H;
  const top = base - h;
  const r = Math.min(4, w / 2, h);
  return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${base}Z`;
}

interface ProbabilityChartProps {
  probabilities: DiceProbabilities;
  // The total just rolled, marked on its bar
  rolled?: number;
  // A newer expression is loading: the chart stays, dimmed
  stale?: boolean;
}

// Chance of each total, one column per total (or per range of totals)
export default function ProbabilityChart({ probabilities, rolled, stale }: ProbabilityChartProps) {
  const { distribution, mean } = probabilities;
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(FALLBACK_WIDTH);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(240, Math.round(entry.contentRect.width)));
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const PLOT_W = width - LEFT - RIGHT;

  const ticks = percentTicks(Math.max(...distribution.map((bar) => bar.probability)));
  const top = ticks[ticks.length - 1];
  const band = PLOT_W / distribution.length;
  const barW = Math.max(1, Math.min(MAX_BAR, band - GAP));
  const every = labelEvery(distribution.length, Math.floor(PLOT_W / 40));
  const rolledIndex = rolled === undefined ? -1 : barIndexOf(distribution, rolled);
  const likeliest = distribution.reduce(
    (best, bar, i) => (bar.probability > distribution[best].probability ? i : best),
    0,
  );

  const first = distribution[0].from;
  const span = distribution[distribution.length - 1].to - first + 1;
  const meanX = LEFT + ((mean - first + 0.5) / span) * PLOT_W;
  const meanAnchor = meanX < LEFT + 60 ? 'start' : meanX > width - RIGHT - 60 ? 'end' : 'middle';

  // Arrow keys read the columns one by one: the readout below is announced
  function onKeyDown(event: KeyboardEvent) {
    const last = distribution.length - 1;
    const from = active ?? (rolledIndex >= 0 ? rolledIndex : likeliest);
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.max(0, Math.min(last, next)));
  }

  const shown = active === null ? null : distribution[active];
  const shownX = active === null ? 0 : ((LEFT + (active + 0.5) * band) / width) * 100;

  return (
    <div className={stale ? 'dice-chart dice-chart--stale' : 'dice-chart'}>
      <div
        ref={frameRef}
        className="dice-chart__frame"
        role="group"
        tabIndex={0}
        aria-label={`Chances of each total of ${probabilities.expression}`}
        aria-describedby={`${id}-keys`}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? (rolledIndex >= 0 ? rolledIndex : likeliest))}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
      >
        <p id={`${id}-keys`} className="dice-chart__spoken">
          Use the left and right arrow keys to read each total.
        </p>
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          aria-hidden="true"
          focusable="false"
        >
          {ticks.map((tick) => {
            const y = TOP + PLOT_H - (tick / top) * PLOT_H;
            return (
              <g key={tick}>
                <line className="dice-chart__grid" x1={LEFT} x2={width - RIGHT} y1={y} y2={y} />
                <text className="dice-chart__tick" x={LEFT - 6} y={y + 4} textAnchor="end">
                  {chance(tick)}
                </text>
              </g>
            );
          })}
          {distribution.map((bar, i) => {
            const h = (bar.probability / top) * PLOT_H;
            const x = LEFT + i * band + (band - barW) / 2;
            const classes = ['dice-chart__bar'];
            if (i === rolledIndex) classes.push('dice-chart__bar--rolled');
            if (i === active) classes.push('dice-chart__bar--active');
            return (
              <g key={bar.from}>
                {h > 0 && <path className={classes.join(' ')} d={columnPath(x, barW, h)} />}
                {i % every === 0 && (
                  <text
                    className="dice-chart__tick"
                    x={LEFT + (i + 0.5) * band}
                    y={HEIGHT - 8}
                    textAnchor="middle"
                  >
                    {bar.from}
                  </text>
                )}
                {/* The whole height of the column's slot answers the pointer, not only the bar */}
                <rect
                  className="dice-chart__hit"
                  x={LEFT + i * band}
                  y={TOP}
                  width={band}
                  height={PLOT_H}
                  onPointerEnter={() => setActive(i)}
                />
              </g>
            );
          })}
          <line className="dice-chart__mean" x1={meanX} x2={meanX} y1={TOP - 4} y2={TOP + PLOT_H} />
          <text className="dice-chart__mean-label" x={meanX} y={TOP - 8} textAnchor={meanAnchor}>
            Average {average(mean)}
          </text>
          <line
            className="dice-chart__axis"
            x1={LEFT}
            x2={width - RIGHT}
            y1={TOP + PLOT_H}
            y2={TOP + PLOT_H}
          />
        </svg>
        {/* Always in the page, empty when nothing is pointed at: a live region must stay to speak */}
        <p
          className="dice-chart__readout"
          aria-live="polite"
          style={{ left: `${Math.min(88, Math.max(12, shownX))}%` }}
        >
          {shown && (
            <>
              <strong>{chance(shown.probability)}</strong>{' '}
              {shown.from === shown.to ? `to roll ${shown.from}` : `to roll ${barLabel(shown)}`}
            </>
          )}
        </p>
      </div>

      {rolledIndex >= 0 && (
        <p className="dice-chart__key">
          <span className="dice-chart__swatch" aria-hidden="true" /> Your roll: {rolled}, a{' '}
          {chance(distribution[rolledIndex].probability)} chance
          {distribution[rolledIndex].from !== distribution[rolledIndex].to &&
            ` for ${barLabel(distribution[rolledIndex])}`}
        </p>
      )}

      <details className="dice-chart__table">
        <summary>Show the chances as a table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Total</th>
              <th scope="col">Chance</th>
            </tr>
          </thead>
          <tbody>
            {distribution.map((bar) => (
              <tr key={bar.from}>
                <th scope="row">{barLabel(bar)}</th>
                <td>{chance(bar.probability)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
