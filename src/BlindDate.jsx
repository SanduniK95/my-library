// "Pick my next read" as a blind date with a book. First a bookcase of wrapped books (some of
// your unread ones, at random); tap one and the shelves dim while it slides forward out of its
// slot. Then it waits in brown paper with a tag of clues written by Gemini: unwrap it to meet the
// book, or put it back and choose another. Full screen on phones.
//
// Animated with Motion: the parcel on the shelf and the big parcel are one object (layoutId), so
// it glides out of its slot and back into it on a spring. Motion also follows the device's
// "reduce motion" setting.

import { useEffect, useRef, useState } from 'react';
import { LazyMotion, MotionConfig, domMax, m, useAnimate, useReducedMotion } from 'motion/react';
import { Cover } from './Book.jsx';
import { findClues } from './clues.js';

const SHELF = 12; // parcels on the shelf: 3 rows of 4
const PER_ROW = 4;
const LEAVE_MS = 900; // how long the dimmed shelf stays behind the parcel as it comes forward

// The parcel's journey between the shelf and the middle of the screen.
const GLIDE = { type: 'spring', bounce: 0.22, duration: 0.8 };

// Up to SHELF of the books, in random order.
const shelfFrom = (books) => {
  const list = [...books];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, SHELF);
};

// A small wrapped book on the shelf, each at its own slight tilt and in its own shade of kraft.
const TILTS = [-1, 1.5, 0, -2, 1, 0, -1.5, 2, 0.5, -1, 1, -0.5];
const SHADES = ['#b98b5a', '#c49a68', '#a97c4e', '#bf9262', '#b58655', '#c8a070'];
const MiniParcel = ({ i }) => (
  <span className="shelf-parcel" style={{ '--tilt': `${TILTS[i % TILTS.length]}deg`, '--kraft': SHADES[i % SHADES.length] }}>
    <svg width="30" height="21" viewBox="0 0 64 44" aria-hidden="true">
      <path d="M32 22C20 6 6 8 8 18s16 8 24 4M32 22c12-16 26-14 24-4s-16 8-24 4M32 22l-8 20M32 22l10 19" fill="none" stroke="#efe2c4" strokeWidth="5" strokeLinecap="round" />
    </svg>
  </span>
);

// The bookcase of parcels. The chosen one (takenId) has left its slot, leaving a gap; while
// `leaving`, the shelves dim and then fade away behind it.
function Shelf({ books, total, takenId, leaving, onChoose }) {
  const rows = [];
  for (let i = 0; i < books.length; i += PER_ROW) rows.push(books.slice(i, i + PER_ROW));
  return (
    <m.div
      className={`blind-stage shelf ${leaving ? 'leaving' : ''}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={leaving ? { delay: 0.5, duration: 0.35 } : { duration: 0.25 }}
    >
      <div className="shelf-case">
        {rows.map((row, r) => (
          <div className="shelf-row" key={r}>
            {row.map((book, c) => {
              const i = r * PER_ROW + c;
              return (
                <span className="shelf-slot" key={book.id}>
                  {book.id !== takenId && (
                    <m.button
                      type="button"
                      className="shelf-pick"
                      layoutId={`parcel-${book.id}`}
                      transition={{ layout: GLIDE }}
                      aria-label={`Wrapped book ${i + 1}`}
                      disabled={leaving}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => onChoose(book)}
                    >
                      <MiniParcel i={i} />
                    </m.button>
                  )}
                </span>
              );
            })}
          </div>
        ))}
        <m.div
          className="shelf-shade"
          aria-hidden="true"
          initial={false}
          animate={{ opacity: leaving ? 1 : 0 }}
          transition={{ duration: 0.3 }}
        />
      </div>
      <p className="shelf-note">
        {books.length < total ? `${books.length} of your ${total} unread books, wrapped at random` : 'All your unread books, wrapped'}
      </p>
    </m.div>
  );
}

// The handwritten clue tag: clues written by Gemini (see clues.js).
function Clues({ clues }) {
  if (clues === undefined) {
    return (
      <div className="blind-writing" role="status">
        <span>Writing your clues…</span>
        <i />
        <i />
        <i />
      </div>
    );
  }
  if (!clues) {
    return <p className="blind-none">No clues this time. It’s a true blind date. Brave enough to unwrap it?</p>;
  }
  return (
    <ul className="blind-lines">
      {clues.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

const Sparkle = ({ className }) => (
  <svg className={`pick-sparkle ${className}`} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
  </svg>
);

// Unwrapping, like the real thing, in two steps you can do with a finger (or the Unwrap it button):
//  1. Pull the ribbon: the bow comes undone and the twine slips off.
//  2. Tear it open: a strip tears down the middle, then the two halves swing open and fall away.
// Each is a Motion sequence of [element, keyframes, options], with `at` in seconds from its start.
const UNTIE = [
  ['.blind-readme, .blind-hint', { opacity: 0 }, { duration: 0.2, at: 0 }],
  // The tail is pulled: the knot slides that way while the loops unravel.
  ['.blind-bow', { x: 16, y: 10 }, { duration: 0.25, at: 0, ease: 'easeOut' }],
  ['.bow-loop.l', { strokeDashoffset: 1 }, { duration: 0.3, at: 0.05, ease: 'easeIn' }],
  ['.bow-loop.r', { strokeDashoffset: 1 }, { duration: 0.3, at: 0.12, ease: 'easeIn' }],
  ['.bow-tail', { strokeDashoffset: 1 }, { duration: 0.25, at: 0.22, ease: 'easeIn' }],
  ['.bow-knot', { opacity: 0 }, { duration: 0.2, at: 0.2 }],
  ['.blind-bow', { x: 90, y: 70, rotate: 35, opacity: 0 }, { duration: 0.35, at: 0.32, ease: 'easeIn' }],
  // The twine goes slack and slips off: across to the right, and down off the bottom.
  ['.blind-twine.h', { x: ['0%', '-3%', '115%'], rotate: [0, 2, 6], opacity: [1, 1, 0] }, { duration: 0.5, at: 0.3, ease: 'easeIn' }],
  ['.blind-twine.v', { y: ['0%', '-2%', '110%'], rotate: [0, -2, -5], opacity: [1, 1, 0] }, { duration: 0.5, at: 0.38, ease: 'easeIn' }],
];
const RIP = { duration: 0.85, at: 0, times: [0, 0.25, 0.42, 1], ease: 'easeInOut' }; // a catch near the top, then the rest
const OPEN_AT = 0.95; // the halves swing open…
const FALL_AT = 1.2; // …and drop away
const REVEAL_MS = 1250; // when the book counts as unwrapped (title, sparkles)
const TEAR = [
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
const SKIP_SPEED = 20; // a tap while unwrapping plays the rest this much faster
const FADE_OUT = (what) => [[what, { opacity: 0 }, { duration: 0.2 }]]; // for "reduce motion"

// A drag (of 20px or so) or a tap on an element calls onAct once. Enter and Space count too.
function useFlick(onAct) {
  const start = useRef(null);
  return {
    onPointerDown: (e) => {
      start.current = { x: e.clientX, y: e.clientY, done: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e) => {
      const s = start.current;
      if (!s || s.done || Math.hypot(e.clientX - s.x, e.clientY - s.y) < 20) return;
      s.done = true;
      onAct();
    },
    onPointerUp: () => {
      const s = start.current;
      start.current = null;
      if (s && !s.done) onAct();
    },
    onPointerCancel: () => {
      start.current = null;
    },
    onClick: (e) => e.detail === 0 && onAct(),
  };
}

export default function BlindDate({ books, onClose, onOpen, onClues }) {
  const ref = useRef(null);
  const [shelf, setShelf] = useState(() => shelfFrom(books));
  const [shelfRound, setShelfRound] = useState(0);
  const [showShelf, setShowShelf] = useState(true);
  const [book, setBook] = useState(null); // the parcel you chose; null while at the shelf
  // wrapped → untying → untied → tearing → open (the book is out) → done (the paper has fallen away)
  const [phase, setPhase] = useState('wrapped');
  const open = phase === 'open' || phase === 'done';
  const busy = phase === 'untying' || phase === 'tearing';
  const [scope, animate] = useAnimate();
  const reduced = useReducedMotion();
  const running = useRef(null); // { controls, timer } of the animation playing now, so a tap can skip it
  const skipping = useRef(false); // skip the rest of this unwrap, including a step still to come
  const [clues, setClues] = useState(undefined); // undefined while looking, null if none found

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);

  useEffect(() => {
    if (!book) return undefined;
    const ctrl = new AbortController();
    setClues(undefined);
    findClues(book, ctrl.signal, (list, written) => onClues?.(book.id, list, written))
      .then((c) => !ctrl.signal.aborted && setClues(c))
      .catch(() => !ctrl.signal.aborted && setClues(null));
    return () => ctrl.abort();
  }, [book]);

  // Once the chosen parcel has come forward, the dimmed shelf behind it goes.
  useEffect(() => {
    if (!book || !showShelf) return undefined;
    const t = setTimeout(() => setShowShelf(false), LEAVE_MS);
    return () => clearTimeout(t);
  }, [book, showShelf]);

  const play = (sequence, then, revealMs) => {
    // When skipping, a step still to come races through too.
    const fast = skipping.current;
    const quick = ([el, kf, o]) => [el, kf, { ...o, duration: o.duration / SKIP_SPEED, at: (o.at ?? 0) / SKIP_SPEED }];
    const controls = animate(fast ? sequence.map(quick) : sequence);
    const timer = revealMs != null && !fast ? setTimeout(() => setPhase('open'), revealMs) : null;
    running.current = { controls, timer };
    controls.then(() => {
      if (running.current?.controls !== controls) return;
      running.current = null;
      then();
    });
  };

  const tear = (force = false) => {
    if (phase !== 'untied' && !force) return;
    if (!force) skipping.current = false;
    setPhase('tearing');
    navigator.vibrate?.([18, 40, 26]);
    if (reduced) play(FADE_OUT('.blind-paper, .blind-strip, .blind-sheen, .blind-curl, .blind-hint'), () => setPhase('done'));
    else play(TEAR, () => setPhase('done'), REVEAL_MS);
  };

  const untie = (andTear = false) => {
    if (phase !== 'wrapped') return;
    skipping.current = false;
    setPhase('untying');
    play(reduced ? FADE_OUT('.blind-bow, .blind-twine, .blind-readme, .blind-hint') : UNTIE, () =>
      andTear ? tear(true) : setPhase('untied')
    );
  };

  // A tap while it's unwrapping skips to the end of that step.
  const skip = () => {
    const r = running.current;
    skipping.current = true;
    if (!r) return;
    clearTimeout(r.timer);
    r.controls.speed = SKIP_SPEED; // race through the rest
  };

  const unwrap = () => (phase === 'wrapped' ? untie(true) : tear());
  const pullRibbon = useFlick(() => untie());
  const tearIt = useFlick(() => tear());

  // Back to the shelf: the parcel glides back into its gap, so you can choose another.
  const another = () => {
    skip();
    running.current = null;
    skipping.current = false;
    setPhase('wrapped');
    setBook(null);
    setShowShelf(true);
  };
  const shuffle = () => {
    setShelf(shelfFrom(books));
    setShelfRound((r) => r + 1);
  };

  const n = books.length;

  return (
    <dialog
      ref={ref}
      className="dialog next-read"
      aria-labelledby="pick-title"
      onCancel={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <LazyMotion features={domMax} strict>
        <MotionConfig reducedMotion="user">
          <div className="pick-body">
            <div className="pick-head">
              <button type="button" className="pick-close" aria-label="Back to your bookcase" onClick={onClose}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
              <div>
                <h2 id="pick-title">Blind date with a book</h2>
                <p className="pick-sub">
                  {book ? `A surprise from your ${n} unread ${n === 1 ? 'book' : 'books'}` : 'Tap a parcel to choose your date'}
                </p>
              </div>
            </div>

            <div className="blind-scene">
              {showShelf && (
                <Shelf key={shelfRound} books={shelf} total={n} takenId={book?.id} leaving={!!book} onChoose={setBook} />
              )}

              {book && (
                <div className={`blind-stage ${open ? 'open' : ''} ${phase === 'tearing' || phase === 'open' ? 'tearing' : ''}`}>
                  <m.div
                    ref={scope}
                    className={`blind-parcel ${phase}`}
                    layoutId={`parcel-${book.id}`}
                    initial={false}
                    animate={{ rotate: open ? 0 : -3 }}
                    transition={{ layout: GLIDE, rotate: { type: 'spring', bounce: 0.45, duration: 0.7 } }}
                    onPointerDownCapture={busy || phase === 'open' ? skip : undefined}
                  >
                    <div className="blind-book" aria-hidden={!open}>
                      <Cover book={book} className="pick-cover" />
                      <span className="blind-gleam" aria-hidden="true" />
                    </div>
                    <div className="blind-paper left" aria-hidden="true" />
                    <div className="blind-paper right" aria-hidden="true" />
                    <div className="blind-strip" aria-hidden="true" />
                    <div className="blind-sheen" aria-hidden="true" />
                    <div className="blind-curl-track" aria-hidden="true">
                      <span className="blind-curl" />
                    </div>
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
                    {phase === 'wrapped' && (
                      <>
                        <button type="button" className="blind-grab pull" aria-label="Pull the ribbon" {...pullRibbon} />
                        <p className="blind-hint pull" aria-hidden="true">pull the ribbon</p>
                      </>
                    )}
                    {phase === 'untied' && (
                      <>
                        <button type="button" className="blind-grab tear" aria-label="Tear the paper open" {...tearIt} />
                        <p className="blind-hint tear" aria-hidden="true">now tear it open</p>
                      </>
                    )}
                    {open && (
                      <>
                        <Sparkle className="s1" />
                        <Sparkle className="s2" />
                        <Sparkle className="s3" />
                      </>
                    )}
                  </m.div>

                  {open ? (
                    <div className="pick-result blind-result" aria-live="polite">
                      <p className="pick-label">Your next read</p>
                      <p className="pick-title">{book.title}</p>
                      {book.author && <p className="pick-author">{book.author}</p>}
                    </div>
                  ) : (
                    // The tag swings in once the parcel has landed.
                    <m.div
                      className="blind-tag-wrap"
                      initial={{ opacity: 0, y: -18, rotate: 7 }}
                      animate={{ opacity: 1, y: 0, rotate: 0 }}
                      transition={{ type: 'spring', bounce: 0.4, duration: 0.7, delay: 0.55 }}
                    >
                      <div className="blind-tag" aria-live="polite">
                        <p className="blind-tag-head">Clues</p>
                        <Clues clues={clues} />
                      </div>
                    </m.div>
                  )}
                </div>
              )}
            </div>

            <div className="pick-actions">
              {!book ? (
                <button type="button" className="ghost" onClick={shuffle} disabled={n <= SHELF}>
                  Shuffle the shelf
                </button>
              ) : open ? (
                <>
                  <button type="button" className="ghost" onClick={another}>
                    Pick again
                  </button>
                  <button type="button" className="pick-open" onClick={() => onOpen(book)}>
                    Open this book
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="ghost" onClick={another} disabled={n < 2 || busy}>
                    Choose another
                  </button>
                  <button type="button" className="pick-open" onClick={unwrap} disabled={busy}>
                    Unwrap it
                  </button>
                </>
              )}
            </div>
          </div>
        </MotionConfig>
      </LazyMotion>
    </dialog>
  );
}
