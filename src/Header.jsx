// The top of the app: the header (title, read counts, sync status, search, Scan and Add, your
// account), and the slim bar that stands in for it once it has scrolled out of view.
import { useRef } from 'react';
import AccountMenu from './AccountMenu.jsx';
import useSlimBar from './useSlimBar.js';

const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

const AddButtons = ({ isLibrary, onScan, onAdd }) => (
  <>
    <button type="button" className="add scan" onClick={onScan}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" />
      </svg>
      Scan
    </button>
    <button type="button" className="add add-main" onClick={onAdd}>
      + Add {isLibrary ? 'book' : 'to wishlist'}
    </button>
  </>
);

// When signed in, the sync status in a pill beside the read counts.
function SyncStatus({ user, available, sync }) {
  if (available && user === undefined) return <p className="status-pill sync-connecting" role="status">Connecting…</p>;
  if (!user) return null;
  return (
    <p className={`status-pill sync-${sync}`} role="status" title={sync === 'offline' ? 'Offline · changes will sync later' : undefined}>
      <span className="sync-dot" aria-hidden="true" />
      {sync === 'synced' && 'Synced'}
      {sync === 'saving' && 'Saving…'}
      {sync === 'offline' && (
        <>
          Offline<span className="sr-only"> · changes will sync later</span>
        </>
      )}
    </p>
  );
}

/** account: what AccountMenu needs (user, available, sync, onSignIn, onSignOut, onSettings). */
export default function Header({ readCount, unreadCount, isLibrary, query, onQuery, onScan, onAdd, account }) {
  const headerRef = useRef(null);
  const searchRef = useRef(null);
  const [slimBar, hideSlimBar] = useSlimBar(headerRef);

  // The slim bar's search box takes you back up to the real one, so results show from the top.
  const jumpToSearch = () => {
    searchRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    hideSlimBar();
  };

  return (
    <>
      {/* Slim bar: slides down when you scroll back up (always there on wide screens). */}
      <div className={`slimbar ${slimBar ? 'show' : ''}`} inert={!slimBar} aria-hidden={!slimBar}>
        <div className="slimbar-inner">
          <p className="slim-title">My Library</p>
          <button type="button" className="slim-search" onClick={jumpToSearch}>
            <SearchIcon />
            <span className={query ? 'slim-query' : ''}>{query || 'Find a book, author or series…'}</span>
          </button>
          <div className="slim-actions">
            <AddButtons isLibrary={isLibrary} onScan={onScan} onAdd={onAdd} />
          </div>
          <AccountMenu {...account} avatarSize={34} syncDot />
        </div>
      </div>

      <header className="top" ref={headerRef}>
        <div className="heading">
          <h1>My Library</h1>
          <div className="stats-row">
            <p className="stats">
              {readCount} read · {unreadCount} not read
            </p>
            <SyncStatus user={account.user} available={account.available} sync={account.sync} />
          </div>
        </div>
        <label className="search">
          <SearchIcon />
          <span className="sr-only">Search by title, author or series</span>
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Find a book, author or series…"
          />
        </label>
        {/* Scan and Add book: beside the search box, or in a bar at the bottom on phones. */}
        <div className="actions">
          <AddButtons isLibrary={isLibrary} onScan={onScan} onAdd={onAdd} />
        </div>
        <AccountMenu {...account} syncDot />
      </header>
    </>
  );
}
