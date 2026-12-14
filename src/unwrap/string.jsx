// The string round the parcel, shared by every unwrap style: one cord, tied in a bow.
//
// Pulling the ribbon undoes it the way a real bow comes undone:
//   1. Pull: you tug the right-hand tail. It stretches out that way, and the loops shrink back
//      into the knot, the other tail with them.
//   2. Slip: the knot gives, and the four lengths of string go slack at once: they lift off the
//      paper, sag and wobble.
//   3. Slide out: the string is drawn out through the knot, the way you pulled, so its far ends
//      travel in along the paper; then the whole loose cord goes with your pull.
//
// Drawn in SVG in the parcel's own units: 100 wide and 150 tall (the parcel is 2:3), with the
// knot where the lengths cross. Each length is drawn from its far end to the knot, so trimming it
// from its start (stroke-dashoffset 0 → -1, with pathLength 1) draws it in towards the knot.
import { useId } from 'react';

const K = [62, 54]; // the knot
const P = (d) => d; // (a path, for readability)

// Each length: straight, then slack, then settling slack. All "M x y C x y x y x y" so they morph.
const STRANDS = {
  up: [P('M62 -2 C62 15 62 37 62 54'), P('M62.6 0.5 C66 17 58.5 36 62 54'), P('M62.4 0 C60 16 64.5 37 62 54')],
  down: [P('M62 152 C62 120 62 85 62 54'), P('M61.3 149 C57.5 120 66.5 86 62 54'), P('M61.6 150 C64.5 119 59.5 85 62 54')],
  left: [P('M-2 54 C19 54 41 54 62 54'), P('M0.5 54.9 C18 59 42 49.5 62 54'), P('M0 54.6 C19 51.5 41 56.5 62 54')],
  right: [P('M102 54 C89 54 75 54 62 54'), P('M99.5 53 C88 50 74 58 62 54'), P('M100 53.4 C88 56 75 52 62 54')],
};
const LOOP = {
  l: [P('M62 54 C55.5 45.4 48 46.4 49 51.8 C50 57 57.7 56.2 62 54'), P('M62 54 C59.5 50.5 56.5 51 57 53.2 C57.4 55.4 60.4 55 62 54')],
  r: [P('M62 54 C68.5 45.4 76 46.4 75 51.8 C74 57 66.3 56.2 62 54'), P('M62 54 C64.5 50.5 67.5 51 67 53.2 C66.6 55.4 63.6 55 62 54')],
};
// The left tail is drawn from its end to the knot (it gets pulled in); the right one from the
// knot out (it's the one you pull, so it grows).
const TAIL_L = P('M57.7 64.8 C59 61 60.6 57.6 62 54');
const TAIL_R = [P('M62 54 C64 58 66 61.5 67.4 64.3'), P('M62 54 C67 60 74 66 82 72'), P('M62 54 C76 64 93 76 114 89')];

const Strands = () =>
  Object.entries(STRANDS).map(([k, d]) => <path key={k} className={`str-len ${k}`} pathLength="1" d={d[0]} />);
const Bow = () => (
  <>
    <path className="str-loop l" pathLength="1" d={LOOP.l[0]} />
    <path className="str-loop r" pathLength="1" d={LOOP.r[0]} />
    <path className="str-tail l" pathLength="1" d={TAIL_L} />
    <path className="str-tail r" pathLength="1" d={TAIL_R[0]} />
  </>
);

export function Ribbon() {
  const id = `cord${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <>
      <svg className="blind-string" viewBox="0 0 100 150" aria-hidden="true">
        <defs>
          {/* Twisted cord: pale with darker diagonal twists. */}
          <pattern id={id} width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
            <rect width="2.6" height="2.6" fill="#efe2c4" />
            <rect width="1" height="2.6" fill="#d6bf92" />
          </pattern>
        </defs>
        <g className="str-lengths">
          <g className="str-shade" transform="translate(0.5 1)">
            <Strands />
          </g>
          <g className="str-cord" stroke={`url(#${id})`}>
            <Strands />
          </g>
        </g>
        <g className="str-pulled">
          <g className="str-shade" transform="translate(0.5 1)">
            <Bow />
          </g>
          <g className="str-cord" stroke={`url(#${id})`}>
            <Bow />
          </g>
          <circle className="str-knot" cx={K[0]} cy={K[1]} r="2.4" />
        </g>
      </svg>
      <p className="blind-readme" aria-hidden="true">Read me?</p>
    </>
  );
}

const len = (k, kf, o) => [`.str-len.${k}`, kf, o];
export const UNTIE = [
  ['.blind-readme, .blind-hint', { opacity: 0 }, { duration: 0.2, at: 0 }],
  // 1. Pull: the right tail stretches out, the loops shrink back through the knot and go, and
  //    the left tail is drawn in after them.
  ['.str-tail.r', { d: TAIL_R.slice(0, 2) }, { duration: 0.3, at: 0, ease: 'easeOut' }],
  ['.str-loop.l', { d: LOOP.l, strokeDashoffset: [0, -1] }, { duration: 0.26, at: 0.02, ease: 'easeIn' }],
  ['.str-loop.r', { d: LOOP.r, strokeDashoffset: [0, -1] }, { duration: 0.26, at: 0.08, ease: 'easeIn' }],
  ['.str-tail.l', { strokeDashoffset: [0, -1] }, { duration: 0.22, at: 0.14, ease: 'easeIn' }],
  ['.str-knot', { r: [2.4, 1.5] }, { duration: 0.15, at: 0.22, ease: 'easeOut' }],
  // 2. Slip: all four lengths go slack and wobble.
  ...Object.entries(STRANDS).map(([k, d], i) => len(k, { d }, { duration: 0.32, at: 0.26 + i * 0.015, times: [0, 0.55, 1], ease: 'easeOut' })),
  // 3. Slide out: drawn in through the knot, nearest the pull first, while the pulled tail grows…
  len('right', { strokeDashoffset: [0, -1] }, { duration: 0.32, at: 0.48, ease: 'easeIn' }),
  len('down', { strokeDashoffset: [0, -1] }, { duration: 0.36, at: 0.5, ease: 'easeIn' }),
  len('up', { strokeDashoffset: [0, -1] }, { duration: 0.36, at: 0.53, ease: 'easeIn' }),
  len('left', { strokeDashoffset: [0, -1] }, { duration: 0.38, at: 0.55, ease: 'easeIn' }),
  ['.str-tail.r', { d: TAIL_R.slice(1) }, { duration: 0.42, at: 0.5, ease: 'easeIn' }],
  // …and the loose cord goes with your pull.
  ['.str-pulled', { x: 46, y: 34, opacity: [1, 1, 0] }, { duration: 0.32, at: 0.8, ease: 'easeIn' }],
];
export const FADE_UNTIE = '.blind-string, .blind-readme, .blind-hint';
