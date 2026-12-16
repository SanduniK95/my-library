// Under the header: the two lists, and filtering and sorting (behind one button on phones).
import { PickButton } from './PickNextRead.jsx';
import SortMenu from './SortMenu.jsx';

const FILTERS = [
  ['all', 'All'],
  ['read', 'Read'],
  ['unread', 'Not read'],
];

export default function Toolbar({ tab, onTab, counts, filter, onFilter, sort, onSort, onOpenSheet, onPick }) {
  const isLibrary = tab === 'library';
  // On phones the filter and sort live behind one button; a dot shows when either is changed.
  const viewChanged = (isLibrary && filter !== 'all') || sort !== 'added';

  return (
    <div className="toolbar">
      <nav className="tabs" aria-label="Lists">
        <button type="button" className={`tab ${isLibrary ? 'active' : ''}`} aria-pressed={isLibrary} onClick={() => onTab('library')}>
          Bookcase <span className="tab-count">{counts.library}</span>
        </button>
        <button type="button" className={`tab ${!isLibrary ? 'active' : ''}`} aria-pressed={!isLibrary} onClick={() => onTab('wishlist')}>
          Wishlist <span className="tab-count">{counts.wishlist}</span>
        </button>
      </nav>
      <button
        type="button"
        className="filter-button"
        aria-label={`Filter and sort${viewChanged ? ' (changed)' : ''}`}
        aria-haspopup="dialog"
        onClick={onOpenSheet}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2.2" />
          <circle cx="10" cy="17" r="2.2" />
        </svg>
        {viewChanged && <span className="filter-dot" aria-hidden="true" />}
      </button>
      <div className="controls">
        {onPick && <PickButton onClick={onPick} />}
        {isLibrary && (
          <div className="pills" role="group" aria-label="Filter by read status">
            {FILTERS.map(([key, text]) => (
              <button key={key} type="button" className={`pill ${filter === key ? 'active' : ''}`} aria-pressed={filter === key} onClick={() => onFilter(key)}>
                {text}
              </button>
            ))}
          </div>
        )}
        <SortMenu value={sort} onChange={onSort} />
      </div>
    </div>
  );
}
