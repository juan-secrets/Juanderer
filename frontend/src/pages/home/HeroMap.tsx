// Decorative battle map for the hero: grid, path, trees, party and enemies
const CELL = 40;
const COLS = 12;
const ROWS = 8;

const TREES = [
  [1, 1],
  [3, 0.6],
  [9.5, 1.2],
  [10.8, 6.3],
  [0.8, 6.6],
  [7.2, 7],
];

const ALLIES = [
  { letter: 'A', col: 3, row: 4 },
  { letter: 'M', col: 2, row: 5 },
  { letter: 'T', col: 4, row: 5 },
];

const ENEMIES = [
  { letter: 'G', col: 8, row: 3 },
  { letter: 'G', col: 9, row: 5 },
  { letter: 'W', col: 7, row: 5 },
];

const center = (n: number) => n * CELL + CELL / 2;

export default function HeroMap() {
  const width = COLS * CELL;
  const height = ROWS * CELL;

  return (
    <svg
      className="hero-map"
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
    >
      <rect width={width} height={height} fill="#e9d9b4" />
      <path
        d={`M0 ${5 * CELL} C ${3 * CELL} ${3.5 * CELL}, ${7 * CELL} ${6.5 * CELL}, ${width} ${4 * CELL}`}
        stroke="#cfb07a"
        strokeWidth={CELL * 1.4}
        fill="none"
      />
      {Array.from({ length: COLS + 1 }, (_, i) => (
        <line key={`c${i}`} x1={i * CELL} y1={0} x2={i * CELL} y2={height} stroke="#c9b48c" />
      ))}
      {Array.from({ length: ROWS + 1 }, (_, i) => (
        <line key={`r${i}`} x1={0} y1={i * CELL} x2={width} y2={i * CELL} stroke="#c9b48c" />
      ))}
      {TREES.map(([col, row]) => (
        <circle
          key={`${col}-${row}`}
          cx={col * CELL + CELL / 2}
          cy={row * CELL + CELL / 2}
          r={CELL * 0.9}
          fill="#a99a73"
          stroke="#6f5a45"
          strokeWidth={2}
          opacity={0.8}
        />
      ))}
      <line
        x1={center(3)}
        y1={center(4)}
        x2={center(8)}
        y2={center(3)}
        stroke="#8e1f1a"
        strokeWidth={3}
        strokeDasharray="8 6"
      />
      {ALLIES.map((token) => (
        <g key={token.letter}>
          <circle
            cx={center(token.col)}
            cy={center(token.row)}
            r={CELL * 0.42}
            fill="#f8efda"
            stroke="#2e6b55"
            strokeWidth={3}
          />
          <text
            x={center(token.col)}
            y={center(token.row) + 7}
            textAnchor="middle"
            fontSize={20}
            fill="#2e6b55"
          >
            {token.letter}
          </text>
        </g>
      ))}
      {ENEMIES.map((token) => (
        <g key={`${token.col}-${token.row}`}>
          <rect
            x={center(token.col) - CELL * 0.3}
            y={center(token.row) - CELL * 0.3}
            width={CELL * 0.6}
            height={CELL * 0.6}
            transform={`rotate(45 ${center(token.col)} ${center(token.row)})`}
            fill="#f8efda"
            stroke="#8e1f1a"
            strokeWidth={3}
          />
          <text
            x={center(token.col)}
            y={center(token.row) + 7}
            textAnchor="middle"
            fontSize={18}
            fill="#8e1f1a"
          >
            {token.letter}
          </text>
        </g>
      ))}
    </svg>
  );
}
