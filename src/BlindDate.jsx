// "Pick my next read" as a blind date with a book. First a bookcase of wrapped books (some of
// your unread ones, at random); tap one and the shelves dim while it slides forward out of its
// slot. Then it waits in brown paper with a tag of clues written by Gemini: unwrap it to meet the
// book, or put it back and choose another. Full screen on phones.

import { useEffect, useRef, useState } from 'react';
import { Cover } from './Book.jsx';
import { findClues } from './clues.js';

const SHELF = 12; // parcels on the shelf: 3 rows of 4
const PER_ROW = 4;
const SLIDE_MS = 850; // how long the chosen parcel takes to come forward

// Up to SHELF of the books, in random order.
const shelfFrom = (books) => {
  const list = [...books];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, SHELF);
};

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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

// The bookcase of parcels. Tapping one dims the shelves and slides it forward, towards the
// middle of the stage, leaving its slot empty; then onChosen(book) moves on to the clues.
function Shelf({ books, stageRef, onChosen }) {
  const [chosen, setChosen] = useState(null); // { index, x, y, scale } while it slides
  const rows = [];
  for (let i = 0; i < books.length; i += PER_ROW) rows.push(books.slice(i, i + PER_ROW));

  useEffect(() => {
    if (!chosen) return undefined;
    const t = setTimeout(() => onChosen(books[chosen.index]), reducedMotion() ? 150 : SLIDE_MS);
    return () => clearTimeout(t);
  }, [chosen]);

  const choose = (index, el) => {
    if (chosen) return;
    // How far this parcel is from the middle of the stage, and how much to grow it on the way.
    const p = el.getBoundingClientRect();
    const st = stageRef.current.getBoundingClientRect();
    setChosen({
      index,
      x: st.left + st.width / 2 - (p.left + p.width / 2),
      y: st.top + st.height * 0.42 - (p.top + p.height / 2),
      scale: Math.min(2.4, (st.height * 0.42) / p.height),
    });
  };

  return (
    <div className={`shelf-case ${chosen ? 'dim' : ''}`}>
      {rows.map((row, r) => (
        <div className="shelf-row" key={r}>
          {row.map((book, c) => {
            const i = r * PER_ROW + c;
            const isChosen = chosen?.index === i;
            return (
              <span className="shelf-slot" key={book.id}>
                <button
                  type="button"
                  className={`shelf-pick ${isChosen ? 'chosen' : ''}`}
                  aria-label={`Wrapped book ${i + 1}`}
                  disabled={!!chosen}
                  style={isChosen ? { '--dx': `${chosen.x}px`, '--dy': `${chosen.y}px`, '--scale': chosen.scale } : undefined}
                  onClick={(e) => choose(i, e.currentTarget)}
                >
                  <MiniParcel i={i} />
                </button>
              </span>
            );
          })}
        </div>
      ))}
    </div>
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

export default function BlindDate({ books, onClose, onOpen, onClues }) {
  const ref = useRef(null);
  const stageRef = useRef(null);
  const [shelf, setShelf] = useState(() => shelfFrom(books));
  const [shelfRound, setShelfRound] = useState(0);
  const [book, setBook] = useState(null); // the parcel you chose; null while at the shelf
  const [round, setRound] = useState(0);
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

  // Back to the shelf (the parcel goes back in its slot) to choose another.
  const another = () => {
    setOpen(false);
    setBook(null);
    setShelfRound((r) => r + 1);
  };
  const shuffle = () => {
    setShelf(shelfFrom(books));
    setShelfRound((r) => r + 1);
  };
  const chosen = (b) => {
    setBook(b);
    setRound((r) => r + 1);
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

        {!book ? (
          <div className="blind-stage shelf" ref={stageRef}>
            <Shelf key={shelfRound} books={shelf} stageRef={stageRef} onChosen={chosen} />
            <p className="shelf-note">
              {shelf.length < n ? `${shelf.length} of your ${n} unread books, wrapped at random` : 'All your unread books, wrapped'}
            </p>
          </div>
        ) : (
        <div className={`blind-stage ${open ? 'open' : ''}`}>
          <div className="blind-parcel" key={round}>
            <div className="blind-book" aria-hidden={!open}>
              <Cover book={book} className="pick-cover" />
            </div>
            <div className="blind-paper left" aria-hidden="true" />
            <div className="blind-paper right" aria-hidden="true" />
            <div className="blind-twine v" aria-hidden="true" />
            <div className="blind-twine h" aria-hidden="true" />
            <svg className="blind-bow" width="64" height="44" viewBox="0 0 64 44" aria-hidden="true">
              <path d="M32 22C20 6 6 8 8 18s16 8 24 4M32 22c12-16 26-14 24-4s-16 8-24 4M32 22l-8 20M32 22l10 19" fill="none" stroke="#efe2c4" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="32" cy="22" r="4" fill="#d9c49a" />
            </svg>
            <p className="blind-readme" aria-hidden="true">Read me?</p>
            {open && (
              <>
                <Sparkle className="s1" />
                <Sparkle className="s2" />
                <Sparkle className="s3" />
              </>
            )}
          </div>

          {open ? (
            <div className="pick-result blind-result" aria-live="polite">
              <p className="pick-label">Your next read</p>
              <p className="pick-title">{book.title}</p>
              {book.author && <p className="pick-author">{book.author}</p>}
            </div>
          ) : (
            <div className="blind-tag-wrap" key={`tag${round}`}>
              <div className="blind-tag" aria-live="polite">
                <p className="blind-tag-head">Clues</p>
                <Clues clues={clues} />
              </div>
            </div>
          )}
        </div>
        )}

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
    </dialog>
  );
}
