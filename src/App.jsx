import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import Book from './Book.jsx';
import BookDialog from './BookDialog.jsx';
import Scanner from './Scanner.jsx';
import SortMenu from './SortMenu.jsx';
import ImportDialog from './ImportDialog.jsx';
import AccountMenu from './AccountMenu.jsx';
import Settings from './Settings.jsx';
import FilterSheet from './FilterSheet.jsx';
import SearchAnswer from './SearchAnswer.jsx';
import useSlimBar from './useSlimBar.js';
import { ConfirmHost, ask, tell } from './Confirm.jsx';
import { useLibrary, newId } from './library.js';
import { hideSplash, setSplashStatus, updateChecked } from './startup.js';

// Pick my next read (and the animation library it uses) loads separately, so the bookcase opens
// faster; it's fetched quietly once the app is idle, so the first tap doesn't wait for it.
const loadBlindDate = () => import('./BlindDate.jsx');
const BlindDate = lazy(loadBlindDate);
if (typeof window !== 'undefined') (window.requestIdleCallback || ((f) => setTimeout(f, 3000)))(() => loadBlindDate());

// Series order: each series A–Z, in its own reading order (1, 2, 2.5, 3…); books without a series last, by title.
const seriesNo = (b) => {
  const n = parseFloat(String(b.seriesNumber || '').replace(',', '.'));
  return Number.isFinite(n) ? n : Infinity;
};
const bySeries = (a, b) =>
  (!a.series - !b.series) ||
  normalize(a.series).localeCompare(normalize(b.series)) ||
  seriesNo(a) - seriesNo(b) ||
  normalize(a.title).localeCompare(normalize(b.title));

const matches = (b, q) => normalize(b.title).includes(q) || normalize(b.author).includes(q) || normalize(b.series).includes(q);

const normalize = (s) =>
  (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export default function App() {
  const lib = useLibrary();
  const { books, loaded } = lib;
  const [tab, setTab] = useState('library'); // 'library' | 'wishlist'
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'read' | 'unread'
  const [sort, setSort] = useState('added'); // 'added' | 'title' | 'author'
  const [dialog, setDialog] = useState(null); // { mode: 'add', prefill? } | { mode: 'edit', book }
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  // A one-time tip beside the "Pick my next read" button on phones.
  const [pickTip, setPickTip] = useState(() => {
    try {
      return !localStorage.getItem('pickTipSeen');
    } catch {
      return false;
    }
  });
  const hidePickTip = () => {
    setPickTip(false);
    try {
      localStorage.setItem('pickTipSeen', '1');
    } catch {
      /* private mode: the tip just shows again next time */
    }
  };
  const openPicker = () => {
    hidePickTip();
    setPicking(true);
  };
  const closedByBack = useRef(false);
  const headerRef = useRef(null);
  const searchRef = useRef(null);
  const [slimBar, hideSlimBar] = useSlimBar(headerRef);

  // The slim bar's search box takes you back up to the real one, so results show from the top.
  const jumpToSearch = () => {
    searchRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    hideSlimBar();
  };

  // Loading screen: once the version check is done, wait for the latest books, then open.
  const { ready } = lib;
  useEffect(() => {
    let current = true;
    updateChecked.then(() => {
      if (!current) return;
      if (ready) hideSplash();
      else setSplashStatus('Getting your latest books…');
    });
    return () => {
      current = false;
    };
  }, [ready]);

  // Phone back button: close the open dialog or scanner instead of leaving the app.
  const modalOpen = !!dialog || scanning || importing || settingsOpen || sheetOpen || picking;
  useEffect(() => {
    if (!modalOpen) return;
    history.pushState({ modal: true }, '');
    const onPop = () => {
      if (history.state?.modal) return; // still on a dialog entry
      closedByBack.current = true;
      setDialog(null);
      setScanning(false);
      setImporting(false);
      setSettingsOpen(false);
      setSheetOpen(false);
      setPicking(false);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (!closedByBack.current && history.state?.modal) history.back();
      closedByBack.current = false;
    };
  }, [modalOpen]);

  const library = books.filter((b) => b.list === 'library');
  const wishlist = books.filter((b) => b.list === 'wishlist');
  const readCount = library.filter((b) => b.read).length;
  const unread = library.filter((b) => !b.read);

  const visible = useMemo(() => {
    const q = normalize(query);
    let list = books.filter((b) => b.list === tab);
    if (q) list = list.filter((b) => matches(b, q));
    if (tab === 'library' && filter !== 'all') list = list.filter((b) => (filter === 'read' ? b.read : !b.read));
    const byText = (key) => (a, b) => normalize(a[key]).localeCompare(normalize(b[key]));
    if (sort === 'title') list = [...list].sort(byText('title'));
    else if (sort === 'author') list = [...list].sort((a, b) => byText('author')(a, b) || byText('title')(a, b));
    else if (sort === 'series') list = [...list].sort(bySeries);
    else list = [...list].sort((a, b) => b.addedAt - a.addedAt);
    return list;
  }, [books, tab, query, filter, sort]);

  const upsert = (data) => {
    if (data.id && books.some((b) => b.id === data.id)) {
      const { id, ...patch } = data;
      lib.update(id, patch);
    } else {
      lib.add(data);
    }
  };

  const toggleRead = (book) => lib.update(book.id, { read: !book.read });

  const remove = (book) => lib.remove(book.id);

  const moveToLibrary = (book) => lib.update(book.id, { list: 'library', read: false, addedAt: Date.now() });

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ app: 'my-library', version: 1, books }, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `my-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // Returns true once the library has been replaced.
  const importBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return false;
    try {
      const data = JSON.parse(await file.text());
      const incoming = Array.isArray(data) ? data : data.books;
      if (!Array.isArray(incoming)) throw new Error('No books found in that file.');
      const clean = incoming
        .filter((b) => b && typeof b.title === 'string' && b.title.trim())
        .map((b) => ({
          id: typeof b.id === 'string' ? b.id : newId(),
          title: b.title.trim(),
          author: typeof b.author === 'string' ? b.author.trim() : '',
          series: typeof b.series === 'string' ? b.series.trim().slice(0, 200) : '',
          seriesNumber: typeof b.seriesNumber === 'string' ? b.seriesNumber.trim().slice(0, 10) : '',
          cover: typeof b.cover === 'string' ? b.cover : '',
          isbn: typeof b.isbn === 'string' ? b.isbn : '',
          read: !!b.read,
          list: b.list === 'wishlist' ? 'wishlist' : 'library',
          addedAt: Number(b.addedAt) || Date.now(),
        }));
      if (!clean.length) throw new Error('There are no books in that file.');
      const count = (n) => `${n} ${n === 1 ? 'book' : 'books'}`;
      const ok = await ask({
        title: 'Replace your library?',
        message: `Your ${count(books.length)} will be replaced with the ${count(clean.length)} in this backup. This can’t be undone.`,
        confirmLabel: 'Replace',
        danger: true,
      });
      if (!ok) return false;
      lib.replaceAll(clean);
      return true;
    } catch (err) {
      tell({
        title: 'Couldn’t restore the backup',
        message: err instanceof SyntaxError ? 'That file isn’t a My Library backup.' : err.message,
      });
      return false;
    }
  };

  const signOut = async () => {
    const ok = await ask({
      title: 'Sign out?',
      message: 'Your books stay safe online. This device forgets its copy until you sign in again.',
      confirmLabel: 'Sign out',
    });
    if (ok) {
      setSettingsOpen(false);
      lib.signOut();
    }
  };

  const isLibrary = tab === 'library';
  const totalHere = isLibrary ? library.length : wishlist.length;

  // Search looks in both lists, so it can say plainly whether you have the book.
  const found = useMemo(() => {
    const q = normalize(query);
    if (!q) return null;
    const hits = books.filter((b) => matches(b, q));
    return { library: hits.filter((b) => b.list === 'library'), wishlist: hits.filter((b) => b.list === 'wishlist') };
  }, [books, query]);

  // On phones the filter and sort live behind one button; a dot shows when either is changed.
  const viewChanged = (isLibrary && filter !== 'all') || sort !== 'added';
  const canPick = loaded && isLibrary && unread.length > 0 && !query.trim();

  const dice = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <g fill="currentColor" stroke="none">
        <circle cx="8.5" cy="8.5" r="1.3" />
        <circle cx="15.5" cy="8.5" r="1.3" />
        <circle cx="12" cy="12" r="1.3" />
        <circle cx="8.5" cy="15.5" r="1.3" />
        <circle cx="15.5" cy="15.5" r="1.3" />
      </g>
    </svg>
  );

  return (
    <div className="page">
      {lib.message && (
        <div className={`banner ${lib.message.kind}`} role={lib.message.kind === 'error' ? 'alert' : 'status'}>
          <span>{lib.message.text}</span>
          <button type="button" className="banner-close" aria-label="Dismiss message" onClick={lib.clearMessage}>×</button>
        </div>
      )}
      {/* Slim bar: slides down when you scroll back up (always there on wide screens). */}
      <div className={`slimbar ${slimBar ? 'show' : ''}`} inert={!slimBar} aria-hidden={!slimBar}>
        <div className="slimbar-inner">
          <p className="slim-title">My Library</p>
          <button type="button" className="slim-search" onClick={jumpToSearch}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <span className={query ? 'slim-query' : ''}>{query || 'Find a book, author or series…'}</span>
          </button>
          <div className="slim-actions">
            <button type="button" className="add scan" onClick={() => setScanning(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" />
            </svg>
              Scan
            </button>
            <button type="button" className="add add-main" onClick={() => setDialog({ mode: 'add' })}>
              + Add {isLibrary ? 'book' : 'to wishlist'}
            </button>
          </div>
          <AccountMenu
            user={lib.user}
            available={lib.available}
            sync={lib.sync}
            onSignIn={lib.signIn}
            onSignOut={signOut}
            onSettings={() => setSettingsOpen(true)}
            avatarSize={34}
            syncDot
          />
        </div>
      </div>

      <header className="top" ref={headerRef}>
        <div className="heading">
          <h1>My Library</h1>
          {/* Read counts and, when signed in, the sync status in a pill on the same line. */}
          <div className="stats-row">
            <p className="stats">
              {readCount} read · {library.length - readCount} not read
            </p>
            {lib.available && lib.user === undefined && (
              <p className="status-pill sync-connecting" role="status">Connecting…</p>
            )}
            {lib.user && (
              <p className={`status-pill sync-${lib.sync}`} role="status" title={lib.sync === 'offline' ? 'Offline · changes will sync later' : undefined}>
                <span className="sync-dot" aria-hidden="true" />
                {lib.sync === 'synced' && 'Synced'}
                {lib.sync === 'saving' && 'Saving…'}
                {lib.sync === 'offline' && (
                  <>
                    Offline<span className="sr-only"> · changes will sync later</span>
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        <label className="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <span className="sr-only">Search by title, author or series</span>
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a book, author or series…"
          />
        </label>
        {/* Scan and Add book: beside the search box, or in a bar at the bottom on phones. */}
        <div className="actions">
          <button type="button" className="add scan" onClick={() => setScanning(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" />
            </svg>
            Scan
          </button>
          <button type="button" className="add add-main" onClick={() => setDialog({ mode: 'add' })}>
            + Add {isLibrary ? 'book' : 'to wishlist'}
          </button>
        </div>
        <AccountMenu
          user={lib.user}
          available={lib.available}
          sync={lib.sync}
          onSignIn={lib.signIn}
          onSignOut={signOut}
          onSettings={() => setSettingsOpen(true)}
          syncDot
        />
      </header>

      <div className="toolbar">
        <nav className="tabs" aria-label="Lists">
          <button type="button" className={`tab ${isLibrary ? 'active' : ''}`} aria-pressed={isLibrary} onClick={() => setTab('library')}>
            Bookcase <span className="tab-count">{library.length}</span>
          </button>
          <button type="button" className={`tab ${!isLibrary ? 'active' : ''}`} aria-pressed={!isLibrary} onClick={() => setTab('wishlist')}>
            Wishlist <span className="tab-count">{wishlist.length}</span>
          </button>
        </nav>
        <button
          type="button"
          className="filter-button"
          aria-label={`Filter and sort${viewChanged ? ' (changed)' : ''}`}
          aria-haspopup="dialog"
          onClick={() => setSheetOpen(true)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2.2" />
            <circle cx="10" cy="17" r="2.2" />
          </svg>
          {viewChanged && <span className="filter-dot" aria-hidden="true" />}
        </button>
        <div className="controls">
          {canPick && (
            <button type="button" className="pick-button" onClick={openPicker}>
              {dice}
              Pick my next read
            </button>
          )}
          {isLibrary && (
            <div className="pills" role="group" aria-label="Filter by read status">
              {[
                ['all', 'All'],
                ['read', 'Read'],
                ['unread', 'Not read'],
              ].map(([key, text]) => (
                <button key={key} type="button" className={`pill ${filter === key ? 'active' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                  {text}
                </button>
              ))}
            </div>
          )}
          <SortMenu value={sort} onChange={setSort} />
        </div>
      </div>

      {found && loaded && (
        <SearchAnswer
          query={query.trim()}
          tab={tab}
          found={found}
          hiddenByFilter={isLibrary && filter !== 'all' ? found.library.length - visible.length : 0}
          onShowAll={() => setFilter('all')}
          onShowList={(list) => setTab(list)}
          onAdd={(list) => setDialog({ mode: 'add', list, prefill: { title: query.trim() } })}
        />
      )}

      {/* While searching, no empty shelves: the answer above says where the book is. */}
      <main className="bookcase" hidden={!!found && loaded && visible.length === 0}>
        <div className="shelves">
          {visible.map((book) => (
            <Book
              key={book.id}
              book={book}
              showBookmark={isLibrary}
              onOpen={(b) => setDialog({ mode: 'edit', book: b })}
              onToggleRead={toggleRead}
            />
          ))}
        </div>
        {loaded && visible.length === 0 && !found && (
          <div className="empty">
            {totalHere === 0 ? (
              <>
                <p>{isLibrary ? 'Your shelves are empty.' : 'Nothing on your wishlist yet.'}</p>
                <button type="button" className="add" onClick={() => setDialog({ mode: 'add' })}>
                  + Add your first {isLibrary ? 'book' : 'wish'}
                </button>
              </>
            ) : (
              <p>No books match{query ? ` “${query}”` : ' this filter'}.</p>
            )}
          </div>
        )}
      </main>

      {/* Phones: "Pick my next read" floats above the Scan / Add bar. */}
      {canPick && (
        <div className="pick-fab-wrap">
          {pickTip && (
            <button type="button" className="pick-tip" onClick={hidePickTip} aria-label="Dismiss tip: Finished a book? Let the shelf pick your next one.">
              Finished a book? Let the shelf pick your next one.
            </button>
          )}
          <button type="button" className="pick-fab" onClick={openPicker}>
            {dice}
            Pick my next read
          </button>
        </div>
      )}

      {isLibrary && library.length > 0 && !(found && visible.length === 0) && (
        <p className="legend">
          <span className="legend-ribbon" aria-hidden="true" /> A gold bookmark means you’ve read it. Click the bookmark spot to change it.
        </p>
      )}

      {sheetOpen && (
        <FilterSheet
          isLibrary={isLibrary}
          filter={filter}
          sort={sort}
          counts={{ all: library.length, read: readCount, unread: library.length - readCount }}
          onFilter={setFilter}
          onSort={setSort}
          onClose={() => setSheetOpen(false)}
        />
      )}

      {picking && (
        <Suspense fallback={null}>
          <BlindDate
            books={unread}
            onClose={() => setPicking(false)}
            onClues={(id, clues, written) => lib.update(id, { clues, cluesFor: written })}
            onOpen={(book) => {
              setPicking(false);
              setDialog({ mode: 'edit', book });
            }}
          />
        </Suspense>
      )}

      {settingsOpen && (
        <Settings
          user={lib.user}
          available={lib.available}
          sync={lib.sync}
          bookCount={books.length}
          onClose={() => setSettingsOpen(false)}
          onSignIn={lib.signIn}
          onSignOut={signOut}
          onImportCsv={() => {
            setSettingsOpen(false);
            setImporting(true);
          }}
          onDownload={exportBackup}
          onRestore={async (e) => {
            if (await importBackup(e)) setSettingsOpen(false);
          }}
        />
      )}

      <ConfirmHost />

      {importing && (
        <ImportDialog
          books={books}
          defaultList={tab}
          onClose={() => setImporting(false)}
          onImport={(list, options) => {
            lib.addMany(list, options);
            setImporting(false);
            setTab(options.list);
            setFilter('all');
            setQuery('');
          }}
        />
      )}

      {scanning && (
        <Scanner
          onClose={() => setScanning(false)}
          onIsbn={(isbn) => {
            setScanning(false);
            setDialog({ mode: 'add', prefill: { isbn } });
          }}
        />
      )}

      {dialog && (
        <BookDialog
          key={dialog.prefill?.isbn ?? dialog.book?.id ?? 'new'}
          mode={dialog.mode}
          book={dialog.book}
          prefill={dialog.prefill}
          books={books}
          list={dialog.book?.list ?? dialog.list ?? tab}
          onClose={() => setDialog(null)}
          onSave={(data) => {
            upsert(data);
            if (dialog.list && dialog.list !== tab) setTab(dialog.list);
            setDialog(null);
          }}
          onDelete={(b) => {
            remove(b);
            setDialog(null);
          }}
          onMoveToLibrary={(b) => {
            moveToLibrary(b);
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
