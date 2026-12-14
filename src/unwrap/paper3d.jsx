// Unwrap style "Paper 3D": the parcel is a real box with depth, the paper folds round its edge,
// and the paper bends. Pure CSS 3D and Motion, nothing extra to download.
//
// How the paper bends: a piece is cut into thin bands nested inside one another, each hinged on
// the edge of the one before. Turning every band a little makes the whole piece curve, so:
//   - the tear strip rolls up from the top as it peels (bands hinged one above the other),
//   - each half curls outwards from the tear before it drops (bands hinged side by side).
// Nothing in the 3D chain may use opacity, filter or clip-path on a parent, as those flatten it;
// fades and ragged edges sit only on the innermost pieces.
import { Book, Ribbon, UNTIE as RIBBON_UNTIE, FADE_UNTIE as RIBBON_FADE } from './classic.jsx';
import './paper3d.css';

const STRIP_BANDS = 10;
const HALF_BANDS = 5;

// Bands nested inside one another: band 0 is the outermost, and the rest hang off its edge in turn.
function Bands({ count, className, children }) {
  let inner = children;
  for (let i = count - 1; i >= 0; i--) {
    inner = (
      <div className={`${className} b${i}`}>
        <span className="p3-face front" />
        <span className="p3-face back" />
        {inner}
      </div>
    );
  }
  return inner;
}

export function Paper({ book, open }) {
  return (
    <div className="p3-box">
      {/* The book: its cover in front, and its page edges along the right and the bottom. */}
      <Book book={book} open={open} />
      <div className="p3-pages right" aria-hidden="true" />
      <div className="p3-pages bottom" aria-hidden="true" />

      {/* The wrapping: paper folded round the edges, two halves and the strip between them. */}
      <div className="p3-wrap" aria-hidden="true">
        <div className="p3-edge right">
          <span className="p3-edge-twine" />
        </div>
        <div className="p3-edge bottom" />
        <div className="p3-half left">
          <Bands count={HALF_BANDS} className="p3-band" />
        </div>
        <div className="p3-half right">
          <Bands count={HALF_BANDS} className="p3-band" />
        </div>
        <div className="p3-strip">
          <Bands count={STRIP_BANDS} className="p3-seg" />
        </div>
      </div>
      <div className="p3-ribbon">
        <Ribbon />
      </div>
    </div>
  );
}

export const UNTIE = [...RIBBON_UNTIE, ['.p3-edge-twine', { opacity: 0, y: 40 }, { duration: 0.35, at: 0.55, ease: 'easeIn' }]];
export const FADE_UNTIE = `${RIBBON_FADE}, .p3-edge-twine`;

// The strip peels from the top: band by band it lifts and rolls down towards you, with a catch
// after the first couple of bands, then the roll drops away.
const seg = (i) => (i < 2 ? 0.08 * i : 0.3 + 0.055 * i);
const STRIP = Array.from({ length: STRIP_BANDS }, (_, i) => [
  `.p3-strip .b${STRIP_BANDS - 1 - i}`,
  { rotateX: -34 },
  { duration: 0.2, at: seg(i), ease: 'easeOut' },
]);
const ROLLED = seg(STRIP_BANDS - 1) + 0.2;

// Each half curls back from the tear, its inner bands most, then it lets go and falls.
const curl = (side, at) =>
  Array.from({ length: HALF_BANDS }, (_, i) => [
    `.p3-half.${side} .b${i}`,
    { rotateY: (side === 'left' ? -1 : 1) * (8 + i * 7) },
    { duration: 0.35, at: at + i * 0.03, ease: 'easeOut' },
  ]);
const OPEN_AT = ROLLED + 0.05;
const FALL_AT = OPEN_AT + 0.35;
export const REVEAL_MS = Math.round((FALL_AT + 0.1) * 1000);
export const TEAR = [
  ...STRIP,
  ['.p3-strip', { y: 260, z: 0.6, rotateZ: 12 }, { duration: 0.5, at: ROLLED - 0.05, ease: 'easeIn' }],
  ...curl('left', OPEN_AT),
  ...curl('right', OPEN_AT + 0.04),
  // The paper round the edges springs loose as the halves go.
  ['.p3-edge.right', { rotateY: [90, 150] }, { duration: 0.4, at: OPEN_AT + 0.1, ease: 'easeIn' }],
  ['.p3-edge.bottom', { rotateX: [-90, -160] }, { duration: 0.4, at: OPEN_AT + 0.12, ease: 'easeIn' }],
  ['.p3-half.left', { x: -40, y: 420, rotateZ: -24 }, { duration: 0.6, at: FALL_AT, ease: 'easeIn' }],
  ['.p3-half.right', { x: 40, y: 440, rotateZ: 20 }, { duration: 0.6, at: FALL_AT + 0.05, ease: 'easeIn' }],
  // The book turns a little towards you as it comes out, and catches the light.
  ['.p3-box', { rotateX: [10, 4], rotateY: [-16, -6] }, { duration: 0.7, at: FALL_AT, ease: 'easeOut' }],
  ['.blind-gleam', { x: ['-130%', '130%'] }, { duration: 0.7, at: FALL_AT + 0.05, ease: 'easeInOut' }],
];
export const FADE_TEAR = '.p3-wrap, .blind-hint';
