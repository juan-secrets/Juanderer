import type { CSSProperties, ReactNode } from 'react';

// A die drawn as a faceted solid, with the value rolled on its main face, the same size on every die.
// Without a value the die is drawn bare: the preview writes its kind on a tag beside it.
// Two looks for now, left for the pull request reviewers to choose from:
// "faceted" in parchment shades, "set" with one colour per kind of die.
// Decorative: the text next to it says the same for screen readers.

export type DieDesign = 'faceted' | 'set';

type Shade = 'light' | 'mid' | 'dark';
type Point = [number, number];

interface Art {
  body: ReactNode;
  // The middle of the main face, where the value goes: not always the middle of the box (a cube)
  center: Point;
}

const pts = (list: Point[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function at(cx: number, cy: number, r: number, degrees: number): Point {
  const a = (degrees * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

// A regular polygon with one flat side at the bottom: 3 → triangle, 4 → square, 7 → heptagon
function regular(sides: number, r: number, cx = 20, cy = 20): Point[] {
  // An odd polygon is taller above its centre: move it down to sit in the middle of the box
  const shift = sides % 2 ? (r - r * Math.cos(Math.PI / sides)) / 2 : 0;
  return Array.from({ length: sides }, (_, i) =>
    at(cx, cy + shift, r, 90 + 180 / sides + (360 * i) / sides),
  );
}

// The visible faces of each die, lit from the top left
interface Face {
  points: Point[];
  shade: Shade;
}

function lit(points: Point[], center: Point): Shade {
  const cx = points.reduce((s, [x]) => s + x, 0) / points.length - center[0];
  const cy = points.reduce((s, [, y]) => s + y, 0) / points.length - center[1];
  return -cx - cy * 1.5 > 0 ? 'mid' : 'dark';
}

// A d10 with its middle at (cx, cy), scaled by k: the d100 is drawn as two of them
function d10(cx: number, cy: number, k: number): { faces: Face[]; center: Point } {
  const place = ([x, y]: Point): Point => [cx + (x - 20) * k, cy + (y - 20) * k];
  const [p0, p1, p2, p3, p4, p5] = (
    [
      [20, 2],
      [37, 17],
      [36, 24],
      [20, 38],
      [4, 24],
      [3, 17],
    ] as Point[]
  ).map(place);
  const [f1, f2, f3] = (
    [
      [30, 19],
      [20, 26],
      [10, 19],
    ] as Point[]
  ).map(place);
  return {
    faces: [
      { points: [p0, f1, f2, f3], shade: 'light' },
      { points: [p0, p1, f1], shade: 'mid' },
      { points: [p0, f3, p5], shade: 'mid' },
      { points: [f1, p1, p2, p3, f2], shade: 'dark' },
      { points: [f3, f2, p3, p4, p5], shade: 'dark' },
    ],
    center: place([20, 17]),
  };
}

function solid(faces: number): { faces: Face[]; center: Point } {
  const c: Point = [20, 20];
  switch (faces) {
    case 4: {
      const a: Point = [20, 3];
      const b: Point = [3, 34];
      const d: Point = [23, 38];
      const e: Point = [37, 33];
      return {
        faces: [
          { points: [a, b, d], shade: 'light' },
          { points: [a, d, e], shade: 'dark' },
        ],
        center: [15, 25],
      };
    }
    case 6:
      return {
        faces: [
          {
            points: [
              [4, 13],
              [28, 13],
              [28, 37],
              [4, 37],
            ],
            shade: 'light',
          },
          {
            points: [
              [4, 13],
              [13, 4],
              [37, 4],
              [28, 13],
            ],
            shade: 'mid',
          },
          {
            points: [
              [28, 13],
              [37, 4],
              [37, 28],
              [28, 37],
            ],
            shade: 'dark',
          },
        ],
        center: [16, 25],
      };
    case 8: {
      // Seen with one face towards us: a hexagon around a big triangle
      const v = Array.from({ length: 6 }, (_, i) => {
        const [x, y] = at(0, 0, 1, -90 + 60 * i);
        return [20 + x * 17, 20 + y * 18] as Point;
      });
      return {
        faces: [
          { points: [v[5], v[1], v[3]], shade: 'light' },
          { points: [v[5], v[0], v[1]], shade: 'mid' },
          { points: [v[1], v[2], v[3]], shade: 'dark' },
          { points: [v[3], v[4], v[5]], shade: 'mid' },
        ],
        center: [20, 20],
      };
    }
    case 10:
      return d10(20, 20, 1);
    case 100: {
      // Percentile dice: a d10 for the tens behind, one for the units in front
      const tens = d10(28, 13, 0.6);
      const units = d10(16, 23, 0.9);
      return { faces: [...tens.faces, ...units.faces], center: units.center };
    }
    case 12: {
      // A pentagon facing us, ringed by five more
      const outer = Array.from({ length: 10 }, (_, i) => at(20, 20, 18, -90 + 36 * i));
      const inner = Array.from({ length: 5 }, (_, i) => at(20, 20, 10, -90 + 72 * i));
      const ring = inner.map((p, k): Face => {
        const next = inner[(k + 1) % 5];
        const points = [p, outer[2 * k], outer[2 * k + 1], outer[(2 * k + 2) % 10], next];
        return { points, shade: lit(points, c) };
      });
      return {
        faces: [{ points: inner, shade: 'light' }, ...ring],
        center: [20, 20],
      };
    }
    case 20: {
      // A triangle facing us inside a hexagon, as on most d20 drawings
      const h = Array.from({ length: 6 }, (_, i) => at(20, 20, 18, -90 + 60 * i));
      const [t0, t1, t2] = [at(20, 21, 11, -90), at(20, 21, 11, 30), at(20, 21, 11, 150)];
      const around: Point[][] = [
        [t0, h[0], h[1]],
        [t0, h[1], t1],
        [t1, h[1], h[2]],
        [t1, h[2], h[3]],
        [t1, h[3], t2],
        [t2, h[3], h[4]],
        [t2, h[4], h[5]],
        [t2, h[5], t0],
        [t0, h[5], h[0]],
      ];
      return {
        faces: [
          { points: [t0, t1, t2], shade: 'light' },
          ...around.map((points) => ({ points, shade: lit(points, c) })),
        ],
        center: [20, 21],
      };
    }
    default: {
      // Any other die: its polygon cut like a gem, a flat face in the middle
      const n = Math.min(faces, 30);
      const outer = regular(n, 18);
      const inner = regular(n, n <= 4 ? 12.5 : 10.5);
      const ring = outer.map((p, i): Face => {
        const points = [p, outer[(i + 1) % n], inner[(i + 1) % n], inner[i]];
        return { points, shade: lit(points, c) };
      });
      return {
        faces: [{ points: inner, shade: 'light' }, ...ring],
        center: [20, inner.reduce((sum, [, y]) => sum + y, 0) / n],
      };
    }
  }
}

// A d2 is a coin: its top and its edge
function coinArt(): Art {
  return {
    body: (
      <>
        <path className="die-icon__face--dark" d="M3 17 V23 A17 11 0 0 0 37 23 V17 Z" />
        <ellipse className="die-icon__face--light" cx="20" cy="17" rx="17" ry="11" />
      </>
    ),
    center: [20, 17],
  };
}

function solidArt(faces: number): Art {
  if (faces < 3) return coinArt();
  const s = solid(faces);
  return {
    body: s.faces.map((face, i) => (
      <polygon key={i} points={pts(face.points)} className={`die-icon__face--${face.shade}`} />
    )),
    center: s.center,
  };
}

// "set": a colour per kind of die, like a set of resin dice
const SET_COLORS: Record<number, string> = {
  4: '#8e1f1a',
  6: '#2e6b55',
  8: '#2f4f86',
  10: '#5e3b73',
  // A lighter purple than the d10, so the two don't look alike
  100: '#8a5a9e',
  12: '#4a3424',
  20: '#c8973f',
};

interface DieIconProps {
  faces: number;
  design: DieDesign;
  // The value rolled; none: the die is drawn bare
  value?: number;
  dropped?: boolean;
  className?: string;
}

export default function DieIcon({ faces, design, value, dropped, className }: DieIconProps) {
  const art = solidArt(faces);
  const classes = ['die-icon', `die-icon--${design}`];
  if (dropped) classes.push('die-icon--dropped');
  // The gold d20 is too pale for white numbers
  if (design === 'set' && faces === 20) classes.push('die-icon--pale');
  if (className) classes.push(className);
  const style =
    design === 'set'
      ? ({ '--die-tint': SET_COLORS[faces] ?? '#6f5a45' } as CSSProperties)
      : undefined;

  return (
    <svg
      className={classes.join(' ')}
      style={style}
      viewBox="0 0 40 40"
      aria-hidden="true"
      focusable="false"
    >
      <g className="die-icon__body">{art.body}</g>
      {value !== undefined && (
        // Baseline a third of the size below the middle: the digits sit centred on the face
        <text
          x={art.center[0]}
          y={art.center[1] + 4.2}
          textAnchor="middle"
          fontSize={12}
          className="die-icon__text"
        >
          {value}
        </text>
      )}
      {/* Dropped: crossed out as well as faded, so not by color alone */}
      {dropped && <line className="die-icon__strike" x1="6" y1="34" x2="34" y2="6" />}
    </svg>
  );
}
