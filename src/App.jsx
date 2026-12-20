// The whole app on one page: what's showing (list, search, filter, sort), which window is open, and
// what each window does with the books. The books themselves are kept by library.js.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import Bookcase from './Bookcase.jsx';
import BookDialog from './BookDialog.jsx';
import { ConfirmHost, ask, tell } from './Confirm.jsx';
import FilterSheet from './FilterSheet.jsx';
import Header from './Header.jsx';
import ImportDialog from './ImportDialog.jsx';
import { PickFloating, usePickTip } from './PickNextRead.jsx';
import Scanner from './Scanner.jsx';
import SearchAnswer from './SearchAnswer.jsx';
import { lendNames } from './lending.js';
import Settings from './Settings.jsx';
import Toolbar from './Toolbar.jsx';
import { downloadBackup, readBackup } from './backup.js';
import { useLibrary } from './library.js';
import { booksToShow, findInLists } from './shelf.js';
import { hideSplash, setSplashStatus, updateChecked } from './startup.js';
import './App.css';

// Pick my next read (and the animation library it uses) loads separately, so the bookcase opens
// faster; it's fetched quietly once the app is idle, so the first tap doesn't wait for it.
const loadBlindDate = () => import('./BlindDate.jsx');
const BlindDate = lazy(loadBlindDate);
if (typeof window !== 'undefined') (window.requestIdleCallback || ((f) => setTimeout(f, 3000)))(() => loadBlindDate());

export default function App() {
  const lib = useLibrary();
  const { books, loaded } = lib;
  const [tab, setTab] = useState('library'); // 'library' | 'wishlist'
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'read' | 'unread'
  const [sort, setSort] = useState('added'); // 'added' | 'title' | 'author' | 'series'
  const [dialog, setDialog] = useState(null); // { mode: 'add', prefill? } | { mode: 'edit', book }
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pickTip, hidePickTip] = usePickTip();
  const openPicker = () => {
    hidePickTip();
    setPicking(true);
  };
  const closedByBack = useRef(false);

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
  const lentCount = library.filter((b) => b.lentTo).length;

  const visible = useMemo(() => booksToShow(books, { tab, query, filter, sort }), [books, tab, query, filter, sort]);
  // Search looks in both lists, so it can say plainly whether you have the book.
  const found = useMemo(() => findInLists(books, query), [books, query]);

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

  // Returns true once the library has been replaced.
  const restoreBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return false;
    try {
      const restored = readBackup(await file.text());
      const count = (n) => `${n} ${n === 1 ? 'book' : 'books'}`;
      const ok = await ask({
        title: 'Replace your library?',
        message: `Your ${count(books.length)} will be replaced with the ${count(restored.length)} in this backup. This can’t be undone.`,
        confirmLabel: 'Replace',
        danger: true,
      });
      if (!ok) return false;
      lib.replaceAll(restored);
      return true;
    } catch (err) {
      tell({ title: 'Couldn’t restore the backup', message: err.message });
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
  const canPick = loaded && isLibrary && unread.length > 0 && !query.trim();
  const openAdd = () => setDialog({ mode: 'add' });

  return (
    <div className="page">
      {lib.message && (
        <div className={`banner ${lib.message.kind}`} role={lib.message.kind === 'error' ? 'alert' : 'status'}>
          <span>{lib.message.text}</span>
          <button type="button" className="banner-close" aria-label="Dismiss message" onClick={lib.clearMessage}>×</button>
        </div>
      )}
      <Header
        readCount={readCount}
        unreadCount={unread.length}
        lentCount={lentCount}
        isLibrary={isLibrary}
        query={query}
        onQuery={setQuery}
        onScan={() => setScanning(true)}
        onAdd={openAdd}
        account={{
          user: lib.user,
          available: lib.available,
          sync: lib.sync,
          onSignIn: lib.signIn,
          onSignOut: signOut,
          onSettings: () => setSettingsOpen(true),
        }}
      />

      <Toolbar
        tab={tab}
        onTab={setTab}
        counts={{ library: library.length, wishlist: wishlist.length }}
        filter={filter}
        onFilter={setFilter}
        sort={sort}
        onSort={setSort}
        onOpenSheet={() => setSheetOpen(true)}
        onPick={canPick ? openPicker : undefined}
      />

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

      <Bookcase
        books={visible}
        total={isLibrary ? library.length : wishlist.length}
        loaded={loaded}
        searching={!!found}
        query={query}
        isLibrary={isLibrary}
        onOpen={(book) => setDialog({ mode: 'edit', book })}
        onToggleRead={toggleRead}
        onAdd={openAdd}
      />

      {canPick && <PickFloating onClick={openPicker} tip={pickTip} onHideTip={hidePickTip} />}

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
          counts={{ all: library.length, read: readCount, unread: unread.length }}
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
          onDownload={() => downloadBackup(books)}
          onRestore={async (e) => {
            if (await restoreBackup(e)) setSettingsOpen(false);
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
          lendNames={lendNames(books)}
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
          onLend={(name) => lib.update(dialog.book.id, { lentTo: name })}
        />
      )}
    </div>
  );
}
