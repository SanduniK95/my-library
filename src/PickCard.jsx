// "Pick my next read": the unread pile becomes a deck of face-down cards. Tap one and it
// rises and flips over to show a book picked at random. Full screen on phones.

import { useEffect, useRef, useState } from 'react';
import { Cover } from './Book.jsx';

const FAN = 5; // cards in the fan

const Back = () => (
  <span className="pick-back" aria-hidden="true">
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5c-3.5-.5-6.5 0-8.5 1.5z" />
      <path d="M12 6.5v13" />
    </svg>
  </span>
);

const Sparkle = ({ className }) => (
  <svg className={`pick-sparkle ${className}`} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
  </svg>
);

export default function PickCard({ books, onClose, onOpen }) {
  const ref = useRef(null);
  const last = useRef(null);
  const [drawn, setDrawn] = useState(null); // the book you got
  const [from, setFrom] = useState(0); // which card in the fan you tapped
  const [fanned, setFanned] = useState(false); // the deck shuffles, then fans out
  const [round, setRound] = useState(0);

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);

  // Each round: gather the cards, then fan them out.
  useEffect(() => {
    setFanned(false);
    const t = setTimeout(() => setFanned(true), 60);
    return () => clearTimeout(t);
  }, [round]);

  const draw = (i) => {
    if (drawn || !books.length) return;
    // A fresh book each time, when there's more than one to choose from.
    const pool = books.length > 1 ? books.filter((b) => b.id !== last.current) : books;
    const book = pool[Math.floor(Math.random() * pool.length)];
    last.current = book.id;
    setFrom(i);
    setDrawn(book);
  };

  const again = () => {
    setDrawn(null);
    setRound((r) => r + 1);
  };

  const cards = Math.min(FAN, books.length);
  const n = books.length;

  return (
    <dialog
      ref={ref}
      className="dialog pick"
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
            <h2 id="pick-title">Draw a card</h2>
            <p className="pick-sub">Shuffled from your {n} unread {n === 1 ? 'book' : 'books'}</p>
          </div>
        </div>

        <div className="pick-stage">
          <div className="pick-top">
            {drawn ? (
              <div className="pick-big" key={drawn.id + round} style={{ '--from': from - (cards - 1) / 2 }}>
                <div className="pick-flip">
                  <div className="pick-face pick-face-back">
                    <Back />
                  </div>
                  <div className="pick-face pick-face-front">
                    <Cover book={drawn} className="pick-cover" />
                  </div>
                </div>
                <Sparkle className="s1" />
                <Sparkle className="s2" />
                <Sparkle className="s3" />
              </div>
            ) : (
              <p className="pick-hint">Tap a card to draw your next read</p>
            )}
          </div>

          <div className={`pick-fan ${fanned ? 'fanned' : ''} ${drawn ? 'done' : ''}`} style={{ '--n': cards }}>
            {Array.from({ length: cards }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`pick-card ${drawn && i === from ? 'taken' : ''}`}
                style={{ '--i': i - (cards - 1) / 2 }}
                aria-label={`Draw card ${i + 1} of ${cards}`}
                disabled={!!drawn}
                onClick={() => draw(i)}
              >
                <Back />
              </button>
            ))}
          </div>
        </div>

        <div className="pick-result" aria-live="polite">
          {drawn && (
            <>
              <p className="pick-label">Your next read</p>
              <p className="pick-title">{drawn.title}</p>
              {drawn.author && <p className="pick-author">{drawn.author}</p>}
            </>
          )}
        </div>

        <div className="pick-actions">
          {drawn ? (
            <>
              <button type="button" className="ghost" onClick={again}>
                Pick again
              </button>
              <button type="button" className="pick-open" onClick={() => onOpen(drawn)}>
                Open this book
              </button>
            </>
          ) : (
            <button type="button" className="ghost" onClick={onClose}>
              Not now
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
