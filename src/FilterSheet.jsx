// Filter and sort, as a sheet from the bottom of the screen. Phones only: on bigger
// screens the read filter and the sort menu sit in the toolbar.

import { useEffect, useRef } from 'react';
import { SORT_OPTIONS } from './SortMenu.jsx';

export default function FilterSheet({ isLibrary, filter, sort, counts, onFilter, onSort, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);

  const filters = [
    ['all', 'All', counts.all],
    ['read', 'Read', counts.read],
    ['unread', 'Not read', counts.unread],
  ];

  return (
    <dialog
      ref={ref}
      className="dialog sheet"
      aria-labelledby="sheet-title"
      onCancel={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="sheet-body">
        <span className="sheet-handle" aria-hidden="true" />
        <h2 id="sheet-title" className="sr-only">Filter and sort</h2>

        {isLibrary && (
          <>
            <h3 className="sheet-label">Show</h3>
            <div className="sheet-filters" role="group" aria-label="Filter by read status">
              {filters.map(([key, text, n]) => (
                <button key={key} type="button" className={filter === key ? 'active' : ''} aria-pressed={filter === key} onClick={() => onFilter(key)}>
                  <span>{text}</span>
                  <span className="sheet-count">{n}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <h3 className="sheet-label">Sort by</h3>
        <div className="sheet-sorts" role="radiogroup" aria-label="Sort by">
          {SORT_OPTIONS.map(([key, text]) => (
            <button key={key} type="button" role="radio" aria-checked={sort === key} className={sort === key ? 'active' : ''} onClick={() => onSort(key)}>
              {text}
              {sort === key && (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              )}
            </button>
          ))}
        </div>

        <button type="button" className="primary sheet-done" onClick={onClose}>
          Done
        </button>
      </div>
    </dialog>
  );
}
