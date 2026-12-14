// "Pick my next read" as a blind date with a book. First a bookcase of wrapped books (some of
// your unread ones, at random); tap one and the shelves dim while it slides forward out of its
// slot. Then it waits in brown paper with a tag of clues written by Gemini: unwrap it to meet the
// book, or put it back and choose another. Full screen on phones.
//
// Animated with Motion: the parcel on the shelf and the big parcel are one object (layoutId), so
// it glides out of its slot and back into it on a spring. Motion also follows the device's
// "reduce motion" setting.

import { useEffect, useRef, useState } from 'react';
import { LazyMotion, MotionConfig, domMax, m } from 'motion/react';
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

// Unwrapping: each half of the paper (side -1 is the left, 1 the right) gives a little tug,
// then tears away and falls.
const tear = (side) => ({
  x: [0, side * 6, side * 120],
  y: [0, -6, 170],
  rotate: [0, side * -4, side * 40],
  opacity: [1, 1, 0],
  transition: { duration: 0.95, times: [0, 0.18, 1], ease: [0.45, 0, 0.8, 0.5] },
});
const WRAPPED = { x: 0, y: 0, rotate: 0, opacity: 1 };

export default function BlindDate({ books, onClose, onOpen, onClues }) {
  const ref = useRef(null);
  const [shelf, setShelf] = useState(() => shelfFrom(books));
  const [shelfRound, setShelfRound] = useState(0);
  const [showShelf, setShowShelf] = useState(true);
  const [book, setBook] = useState(null); // the parcel you chose; null while at the shelf
  const [open, setOpen] = useState(false); // unwrapped?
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

  // Back to the shelf: the parcel glides back into its gap, so you can choose another.
  const another = () => {
    setOpen(false);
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
                <div className={`blind-stage ${open ? 'open' : ''}`}>
                  <m.div
                    className="blind-parcel"
                    layoutId={`parcel-${book.id}`}
                    initial={false}
                    animate={open ? { rotate: 0, scale: [1, 1.06, 1] } : { rotate: -3, scale: 1 }}
                    transition={{
                      layout: GLIDE,
                      rotate: { type: 'spring', bounce: 0.45, duration: 0.7 },
                      scale: { delay: 0.45, duration: 0.55 },
                    }}
                  >
                    <div className="blind-book" aria-hidden={!open}>
                      <Cover book={book} className="pick-cover" />
                    </div>
                    <m.div className="blind-paper left" aria-hidden="true" initial={false} animate={open ? tear(-1) : WRAPPED} />
                    <m.div className="blind-paper right" aria-hidden="true" initial={false} animate={open ? tear(1) : WRAPPED} />
                    <div className="blind-twine v" aria-hidden="true" />
                    <div className="blind-twine h" aria-hidden="true" />
                    <m.svg
                      className="blind-bow"
                      width="64"
                      height="44"
                      viewBox="0 0 64 44"
                      aria-hidden="true"
                      initial={false}
                      animate={open ? { y: -46, rotate: 28, opacity: 0 } : WRAPPED}
                      transition={{ type: 'spring', bounce: 0.3, duration: 0.6, opacity: { delay: 0.15, duration: 0.3 } }}
                    >
                      <path d="M32 22C20 6 6 8 8 18s16 8 24 4M32 22c12-16 26-14 24-4s-16 8-24 4M32 22l-8 20M32 22l10 19" fill="none" stroke="#efe2c4" strokeWidth="3.5" strokeLinecap="round" />
                      <circle cx="32" cy="22" r="4" fill="#d9c49a" />
                    </m.svg>
                    <p className="blind-readme" aria-hidden="true">Read me?</p>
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
                  <button type="button" className="ghost" onClick={another} disabled={n < 2}>
                    Choose another
                  </button>
                  <button type="button" className="pick-open" onClick={() => setOpen(true)}>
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
