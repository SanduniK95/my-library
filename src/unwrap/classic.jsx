// Unwrap style "Today": flat paper. A strip tears down the middle, then the two halves swing
// open and fall away. (Its styles are in styles.css, under the blind-date section.)
//
// Every unwrap style gives BlindDate the same things:
//   Paper            what's inside the parcel: the book, and the wrapping over it
//   UNTIE, TEAR      Motion sequences of [element, keyframes, options], `at` in seconds from the start
//   REVEAL_MS        when, after the tear starts, the book counts as unwrapped (title, sparkles)
//   FADE_UNTIE/TEAR  what to fade instead, for "reduce motion"
import { Cover } from '../Book.jsx';

// The ribbon: twine both ways round, a bow, and the "Read me?" note. Shared by the styles.
export const Ribbon = () => (
  <>
    <div className="blind-twine v" aria-hidden="true" />
    <div className="blind-twine h" aria-hidden="true" />
    <svg className="blind-bow" width="64" height="44" viewBox="0 0 64 44" aria-hidden="true">
      <g fill="none" stroke="#efe2c4" strokeWidth="3.5" strokeLinecap="round">
        <path className="bow-loop l" pathLength="1" d="M32 22C20 6 6 8 8 18s16 8 24 4" />
        <path className="bow-loop r" pathLength="1" d="M32 22c12-16 26-14 24-4s-16 8-24 4" />
        <path className="bow-tail" pathLength="1" d="M32 22l-8 20M32 22l10 19" />
      </g>
      <circle className="bow-knot" cx="32" cy="22" r="4" fill="#d9c49a" />
    </svg>
    <p className="blind-readme" aria-hidden="true">Read me?</p>
  </>
);

// The book itself, with the gleam that sweeps across it once it's out.
export const Book = ({ book, open }) => (
  <div className="blind-book" aria-hidden={!open}>
    <Cover book={book} className="pick-cover" />
    <span className="blind-gleam" aria-hidden="true" />
  </div>
);

// Pulling the ribbon: the knot slides towards the pulled tail while the loops unravel, the bow
// comes away, and the twine goes slack and slips off (across to the right, and down).
export const UNTIE = [
  ['.blind-readme, .blind-hint', { opacity: 0 }, { duration: 0.2, at: 0 }],
  ['.blind-bow', { x: 16, y: 10 }, { duration: 0.25, at: 0, ease: 'easeOut' }],
  ['.bow-loop.l', { strokeDashoffset: 1 }, { duration: 0.3, at: 0.05, ease: 'easeIn' }],
  ['.bow-loop.r', { strokeDashoffset: 1 }, { duration: 0.3, at: 0.12, ease: 'easeIn' }],
  ['.bow-tail', { strokeDashoffset: 1 }, { duration: 0.25, at: 0.22, ease: 'easeIn' }],
  ['.bow-knot', { opacity: 0 }, { duration: 0.2, at: 0.2 }],
  ['.blind-bow', { x: 90, y: 70, rotate: 35, opacity: 0 }, { duration: 0.35, at: 0.32, ease: 'easeIn' }],
  ['.blind-twine.h', { x: ['0%', '-3%', '115%'], rotate: [0, 2, 6], opacity: [1, 1, 0] }, { duration: 0.5, at: 0.3, ease: 'easeIn' }],
  ['.blind-twine.v', { y: ['0%', '-2%', '110%'], rotate: [0, -2, -5], opacity: [1, 1, 0] }, { duration: 0.5, at: 0.38, ease: 'easeIn' }],
];
export const FADE_UNTIE = '.blind-bow, .blind-twine, .blind-readme, .blind-hint';

export function Paper({ book, open }) {
  return (
    <>
      <Book book={book} open={open} />
      <div className="blind-paper left" aria-hidden="true" />
      <div className="blind-paper right" aria-hidden="true" />
      <div className="blind-strip" aria-hidden="true" />
      <div className="blind-sheen" aria-hidden="true" />
      <div className="blind-curl-track" aria-hidden="true">
        <span className="blind-curl" />
      </div>
      <Ribbon />
    </>
  );
}

const RIP = { duration: 0.85, at: 0, times: [0, 0.25, 0.42, 1], ease: 'easeInOut' }; // a catch near the top, then the rest
const OPEN_AT = 0.95; // the halves swing open…
const FALL_AT = 1.2; // …and drop away
export const REVEAL_MS = 1250;
export const TEAR = [
  // The sheet's sheen goes, so the pieces read as separate bits of paper.
  ['.blind-sheen', { opacity: 0 }, { duration: 0.25, at: 0 }],
  // A strip rips down the middle. The rolled-up strip rides along the tear, then drops off the bottom.
  ['.blind-strip', { clipPath: ['inset(0% 0% 0% 0%)', 'inset(16% 0% 0% 0%)', 'inset(16% 0% 0% 0%)', 'inset(100% 0% 0% 0%)'] }, RIP],
  ['.blind-curl', { top: ['0%', '16%', '16%', '100%'], opacity: [0, 1, 1, 1] }, RIP],
  ['.blind-curl', { y: 160, rotate: 30, opacity: 0 }, { duration: 0.45, at: 0.85, ease: 'easeIn' }],
  // The halves swing open from their outer edges, then fall with a little spin.
  ['.blind-paper.left', { rotateY: -72 }, { duration: 0.32, at: OPEN_AT, ease: 'easeOut' }],
  ['.blind-paper.right', { rotateY: 72 }, { duration: 0.32, at: OPEN_AT + 0.04, ease: 'easeOut' }],
  ['.blind-paper.left', { y: 240, rotateZ: -22, opacity: 0 }, { duration: 0.55, at: FALL_AT, ease: 'easeIn' }],
  ['.blind-paper.right', { y: 260, rotateZ: 18, opacity: 0 }, { duration: 0.55, at: FALL_AT + 0.05, ease: 'easeIn' }],
  // The cover catches the light and settles.
  ['.blind-gleam', { x: ['-130%', '130%'] }, { duration: 0.7, at: 1.15, ease: 'easeInOut' }],
  ['.blind-book', { scale: [1, 1.05, 1] }, { duration: 0.5, at: 1.25, ease: 'easeOut' }],
];
export const FADE_TEAR = '.blind-paper, .blind-strip, .blind-sheen, .blind-curl, .blind-hint';
