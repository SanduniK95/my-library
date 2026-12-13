// "Pick my next read" as a blind date with a book: one of your unread books comes wrapped
// in brown paper, with a tag of clues about its story. Unwrap it to meet the book, or ask
// for another parcel. Full screen on phones.

import { useEffect, useRef, useState } from 'react';
import { Cover } from './Book.jsx';
import { findClues } from './clues.js';

const pickFrom = (books, lastId) => {
  // A fresh book each time, when there's more than one to choose from.
  const pool = books.length > 1 ? books.filter((b) => b.id !== lastId) : books;
  return pool[Math.floor(Math.random() * pool.length)];
};

const monthYear = (ms) => new Date(ms).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

function shelfLine(book) {
  if (!book.addedAt) return '';
  const days = (Date.now() - book.addedAt) / 86400000;
  if (days < 31) return 'only joined your shelf recently';
  return `waiting on your shelf since ${monthYear(book.addedAt)}`;
}

function lengthLine({ pages, year }) {
  const size = !pages ? '' : pages < 220 ? `a quick read, about ${pages} pages` : pages < 450 ? `about ${pages} pages` : `a big one, about ${pages} pages`;
  const when = year ? `first published in ${year}` : '';
  return [size, when].filter(Boolean).join(', ');
}

const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

// The handwritten clue tag.
function Clues({ book, clues }) {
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
  // Story clues first (drawn from the synopsis, never quoting it), then the facts.
  const lines = [];
  if (clues?.hero) lines.push(`the main character’s name begins with ${clues.hero}`);
  if (clues?.place) lines.push(`takes you to ${clues.place}`);
  if (clues?.themes?.length) lines.push(`about ${list(clues.themes)}`);
  if (clues && lengthLine(clues)) lines.push(lengthLine(clues));
  if (book.series) lines.push('part of a series');
  if (shelfLine(book)) lines.push(shelfLine(book));
  // With little to go on, a gentle nudge about the author.
  const initial = (book.author || '').trim().split(/\s+/).at(-1)?.[0];
  if (!clues?.words?.length && initial) lines.unshift(`the author’s surname begins with ${initial.toUpperCase()}`);
  return (
    <>
      {clues?.words?.length > 0 && (
        <p className="blind-words">
          <span>the story in {clues.words.length === 3 ? 'three' : 'a few'} words</span>
          {clues.words.join(' · ')}
        </p>
      )}
      <ul className="blind-lines">
        {lines.slice(0, 4).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  );
}

const Sparkle = ({ className }) => (
  <svg className={`pick-sparkle ${className}`} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
  </svg>
);

export default function BlindDate({ books, onClose, onOpen }) {
  const ref = useRef(null);
  const [book, setBook] = useState(() => pickFrom(books, null));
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
    findClues(book, ctrl.signal)
      .then((c) => !ctrl.signal.aborted && setClues(c))
      .catch(() => !ctrl.signal.aborted && setClues(null));
    return () => ctrl.abort();
  }, [book]);

  const another = () => {
    setOpen(false);
    setBook((b) => pickFrom(books, b?.id));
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
            <p className="pick-sub">A surprise from your {n} unread {n === 1 ? 'book' : 'books'}</p>
          </div>
        </div>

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
                <Clues book={book} clues={clues} />
              </div>
            </div>
          )}
        </div>

        <div className="pick-actions">
          {open ? (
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
                Another parcel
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
