// The sort menu. A styled list of our own instead of the phone's built-in picker,
// so it matches the rest of the app. Works with touch, mouse and keyboard.

import { useEffect, useId, useRef, useState } from 'react';

export const SORT_OPTIONS = [
  ['added', 'Newest first'],
  ['title', 'Title A–Z'],
  ['author', 'Author A–Z'],
  ['series', 'Series'],
];

export default function SortMenu({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const optionRefs = useRef([]);
  const listId = useId();
  const current = SORT_OPTIONS.find(([key]) => key === value) || SORT_OPTIONS[0];

  // While open: close on a tap outside, and start with the chosen option focused.
  useEffect(() => {
    if (!open) return;
    const selected = SORT_OPTIONS.findIndex(([key]) => key === value);
    optionRefs.current[Math.max(0, selected)]?.focus();
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, value]);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };

  const choose = (key) => {
    onChange(key);
    close();
  };

  const onListKey = (e) => {
    const items = optionRefs.current;
    const at = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      close(false);
    }
  };

  const onButtonKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    }
  };

  return (
    <div className={`sort ${open ? 'open' : ''}`} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="sort-button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Sort by: ${current[1]}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onButtonKey}
      >
        <span className="sort-label">Sort:</span>
        <strong className="sort-value">{current[1]}</strong>
        <svg className="sort-arrow" width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul className="sort-menu" id={listId} role="listbox" aria-label="Sort by" onKeyDown={onListKey}>
          {SORT_OPTIONS.map(([key, text], i) => (
            <li
              key={key}
              ref={(el) => (optionRefs.current[i] = el)}
              role="option"
              tabIndex={-1}
              aria-selected={key === value}
              className="sort-option"
              onClick={() => choose(key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  choose(key);
                }
              }}
            >
              <span>{text}</span>
              {key === value && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
