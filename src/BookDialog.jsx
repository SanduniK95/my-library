import { useEffect, useRef, useState } from 'react';
import { ask } from './Confirm.jsx';
import { Cover } from './Book.jsx';
import { resizeImage } from './storage.js';
import { findCovers, keepCopy } from './covers.js';
import { findCoverForIsbn, lookupIsbn } from './isbn.js';
import { findDuplicate } from './duplicates.js';
import Button from './ui/Button.jsx';
import Dialog, { DialogActions } from './ui/Dialog.jsx';
import { ReadChoice } from './ui/Segmented.jsx';
import { LendIcon } from './ui/icons.jsx';
import LendSheet from './LendSheet.jsx';
import { rememberName } from './lending.js';
import './BookDialog.css';

/** onLend(name): lend the book now ('' when it's back), without waiting for Save. lendNames: names to offer. */
export default function BookDialog({ mode, book, prefill, books = [], list, lendNames = [], onClose, onSave, onDelete, onMoveToLibrary, onLend }) {
  const fileRef = useRef(null);
  const titleRef = useRef(null);
  const [title, setTitle] = useState(book?.title ?? prefill?.title ?? '');
  const [author, setAuthor] = useState(book?.author ?? '');
  const [series, setSeries] = useState(book?.series ?? '');
  const [seriesNumber, setSeriesNumber] = useState(book?.seriesNumber ?? '');
  const [cover, setCover] = useState(book?.cover ?? '');
  const [read, setRead] = useState(book?.read ?? false);
  const [lentTo, setLentTo] = useState(book?.lentTo ?? '');
  const [lending, setLending] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [error, setError] = useState('');
  const [isbn, setIsbn] = useState(book?.isbn ?? prefill?.isbn ?? '');
  const [lookup, setLookup] = useState(prefill?.isbn ? 'loading' : null); // 'loading' | 'cover' | 'found' | 'nocover' | 'missing'
  const typedRef = useRef(false); // stop the lookup overwriting what the user typed
  const chosenCover = useRef(false); // same for a cover the user picked
  const chooseCover = (value) => {
    chosenCover.current = true;
    setCover(value);
  };
  const [search, setSearch] = useState(null); // { status: 'loading'|'done'|'error', results, message, for }
  const [pickedKey, setPickedKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [broken, setBroken] = useState(() => new Set()); // result images that failed to load
  const hide = (key) => setBroken((prev) => new Set(prev).add(key));
  const searchAbort = useRef(null);

  useEffect(() => {
    if (mode === 'add') titleRef.current?.focus();
    const ctrl = new AbortController();
    if (prefill?.isbn) {
      lookupIsbn(prefill.isbn, ctrl.signal)
        .then(async (found) => {
          if (!found) return setLookup('missing');
          if (!typedRef.current) {
            setTitle(found.title);
            setAuthor(found.author);
          }
          // Title and author show straight away; a missing cover is searched for after.
          let coverUrl = found.coverUrl;
          if (!coverUrl) {
            setLookup('cover');
            coverUrl = await findCoverForIsbn(prefill.isbn, found.title, found.author, ctrl.signal);
            if (ctrl.signal.aborted) return;
          }
          setLookup(coverUrl ? 'found' : 'nocover');
          if (coverUrl && !chosenCover.current) {
            setCover(coverUrl);
            setSaving(true);
            const kept = await keepCopy(coverUrl);
            if (!ctrl.signal.aborted && !chosenCover.current) setCover(kept);
            setSaving(false);
          }
        })
        .catch((err) => err.name !== 'AbortError' && setLookup('missing'));
    }
    return () => {
      searchAbort.current?.abort();
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isLibrary = list === 'library';
  const isEdit = mode === 'edit';
  const dup = isEdit ? null : findDuplicate(books, { title, author, isbn });
  const dupBook = dup?.book;
  const dupWhere = dupBook?.list === 'wishlist' ? 'on your wishlist' : 'on your bookcase';
  const edition =
    dup?.sameEdition === true ? ' (same edition)' : dup?.sameEdition === false ? ' (a different edition)' : '';

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      chooseCover(await resizeImage(file));
      setIsbn('');
      setPickedKey('');
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  const applyUrl = () => {
    const u = urlDraft.trim();
    if (!/^https?:\/\//i.test(u)) {
      setError('Paste a full image link starting with http:// or https://');
      return;
    }
    chooseCover(u);
    setIsbn('');
    setPickedKey('');
    setUrlDraft('');
    setError('');
  };

  const runSearch = async () => {
    const t = title.trim();
    if (!t) return;
    searchAbort.current?.abort();
    const ctrl = new AbortController();
    searchAbort.current = ctrl;
    const forText = author.trim() ? `“${t}” by ${author.trim()}` : `“${t}”`;
    setSearch({ status: 'loading', results: [], for: forText });
    try {
      const results = await findCovers(t, author.trim(), ctrl.signal);
      setSearch({ status: 'done', results, for: forText });
    } catch (err) {
      if (err.name === 'AbortError') return;
      setSearch({ status: 'error', results: [], message: err.message, for: forText });
    }
  };

  const pickCover = async (c) => {
    setPickedKey(c.key);
    setSaving(true);
    chooseCover(c.thumb); // show it straight away
    const kept = await keepCopy(c.full);
    setCover(kept);
    setIsbn(c.isbn);
    setSaving(false);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      ...(book ?? {}),
      title: title.trim(),
      author: author.trim(),
      series: series.trim(),
      seriesNumber: series.trim() ? seriesNumber.trim() : '',
      cover,
      isbn,
      read: isLibrary ? read : false,
      lentTo: isLibrary ? lentTo : '',
      list,
    });
  };

  // Lending happens straight away, like Remove: the book's other changes still wait for Save.
  const lend = (name) => {
    setLending(false);
    setLentTo(name);
    if (name) rememberName(name);
    onLend(name);
  };

  const preview = { id: book?.id ?? title, title: title || 'Title', author, cover };

  return (
    <Dialog aria-labelledby="book-dialog-title" onClose={onClose}>
      <form onSubmit={submit} className="dialog-body">
        <div className="dialog-scroll">
        <h2 id="book-dialog-title">{isEdit ? 'Edit book' : isLibrary ? 'Add a book' : 'Add to wishlist'}</h2>

        {lookup && (
          <div className="notices" role="status">
            {lookup === 'loading' && <p className="notice">Looking up ISBN {isbn}…</p>}
            {lookup === 'found' && <p className="notice ok">Found ISBN {isbn}. Check the details, then add it.</p>}
            {lookup === 'cover' && <p className="notice ok">Found ISBN {isbn}. Looking for a cover…</p>}
            {lookup === 'nocover' && (
              <p className="notice ok">Found ISBN {isbn}, but no cover for it. Try Find covers, or upload a photo of it.</p>
            )}
            {lookup === 'missing' && (
              <p className="notice">ISBN {isbn} isn’t in the book databases yet. Type the title and author, then try Find covers or upload a photo.</p>
            )}
          </div>
        )}

        <div className="dialog-grid">
          <div className="cover-edit">
            <Cover book={preview} className="cover-preview" />
            <div className="cover-tools">
            <button type="button" className="find" onClick={runSearch} disabled={!title.trim() || search?.status === 'loading'}>
              {search?.status === 'loading' ? 'Searching…' : 'Find covers'}
            </button>
            <Button onClick={() => fileRef.current?.click()}>
              Upload cover
            </Button>
            {cover && (
              <Button kind="link" onClick={() => { chooseCover(''); setIsbn(''); setPickedKey(''); }}>
                Remove cover
              </Button>
            )}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
            </div>
          </div>

          <div className="fields">
            <label>
              <span>Title</span>
              <input value={title} onChange={(e) => { typedRef.current = true; setTitle(e.target.value); }} required ref={titleRef} />
            </label>
            <label>
              <span>Author</span>
              <input value={author} onChange={(e) => { typedRef.current = true; setAuthor(e.target.value); }} />
            </label>
            <div className="series-row">
              <label className="series-name">
                <span>Series <em className="optional">(optional)</em></span>
                <input value={series} onChange={(e) => setSeries(e.target.value)} maxLength={200} autoComplete="off" />
              </label>
              <label className="series-number">
                <span>Book no.</span>
                <input
                  value={seriesNumber}
                  onChange={(e) => setSeriesNumber(e.target.value)}
                  inputMode="decimal"
                  maxLength={10}
                  placeholder="#"
                  disabled={!series.trim()}
                  aria-label="Number in the series"
                />
              </label>
            </div>
            <label>
              <span>…or cover image link</span>
              <div className="url-row">
                <input
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://…"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyUrl();
                    }
                  }}
                />
                <Button onClick={applyUrl} disabled={!urlDraft.trim()}>
                  Use
                </Button>
              </div>
            </label>
            {error && <p className="error">{error}</p>}

            {isLibrary && <ReadChoice read={read} onChange={setRead} />}

            {isEdit && isLibrary && (
              <div className={`lend-row ${lentTo ? 'lent' : ''}`}>
                <button type="button" className="lend-open" onClick={() => setLending(true)}>
                  <span className="lend-icon"><LendIcon /></span>
                  <span className="lend-text">
                    <span className="lend-title">{lentTo ? `With ${lentTo}` : 'Lend this book'}</span>
                    <span className="lend-desc">{lentTo ? 'Lent out · change the name' : 'Note who you gave it to'}</span>
                  </span>
                </button>
                {lentTo && (
                  <Button className="lend-back" onClick={() => lend('')}>
                    It’s back
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {search && (
          <section className="picker" aria-live="polite">
            <div className="picker-head">
              <h3>Covers for {search.for}</h3>
              <Button kind="link" onClick={() => setSearch(null)}>Close</Button>
            </div>
            {search.status === 'loading' && <p className="picker-note">Looking through editions…</p>}
            {search.status === 'error' && <p className="picker-note error">{search.message}</p>}
            {search.status === 'done' && search.results.length === 0 && (
              <p className="picker-note">No covers found. Try a shorter title or check the spelling, or upload a photo of your copy.</p>
            )}
            {search.results.length > 0 && (
              <>
                <p className="picker-note">Pick the one that looks like your copy.</p>
                <div className="picker-grid">
                  {search.results.filter((c) => !broken.has(c.key)).map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      className={`pick ${pickedKey === c.key ? 'picked' : ''}`}
                      aria-pressed={pickedKey === c.key}
                      aria-label={`Use this cover${c.label ? `: ${c.label}` : ''}`}
                      onClick={() => pickCover(c)}
                    >
                      <img
                        src={c.thumb}
                        alt=""
                        loading="lazy"
                        onLoad={(e) => e.currentTarget.naturalWidth < 20 && hide(c.key)}
                        onError={() => hide(c.key)}
                      />
                      <span>{c.label || c.source}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {dupBook && (
          <div className="dup" role="status">
            <Cover book={dupBook} className="dup-cover" />
            <div className="dup-text">
              <p className="dup-title">
                {isLibrary && dupBook.list === 'wishlist'
                  ? 'This book is on your wishlist.'
                  : !isLibrary && dupBook.list === 'library'
                    ? 'You already own this book.'
                    : `You already have this book ${dupWhere}.`}
              </p>
              <p className="dup-detail">
                “{dupBook.title}”{dupBook.author ? ` by ${dupBook.author}` : ''}{edition}
              </p>
              {isLibrary && dupBook.list === 'wishlist' && (
                <Button onClick={() => onMoveToLibrary(dupBook)}>
                  Move it to the bookcase instead
                </Button>
              )}
            </div>
          </div>
        )}

        </div>
        <DialogActions
          left={
            <>
              {isEdit && (
                <Button
                  kind="danger"
                  onClick={async () => {
                    const ok = await ask({
                      title: 'Remove this book?',
                      message: `“${book.title}” will be taken off your ${isLibrary ? 'bookcase' : 'wishlist'}. This can’t be undone.`,
                      confirmLabel: 'Remove',
                      danger: true,
                    });
                    if (ok) onDelete(book);
                  }}
                >
                  Remove
                </Button>
              )}
              {isEdit && !isLibrary && (
                <Button onClick={() => onMoveToLibrary(book)}>
                  Got it → move to bookcase
                </Button>
              )}
            </>
          }
        >
          <Button onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" type="submit" disabled={!title.trim() || saving}>
            {isEdit ? 'Save' : dupBook ? 'Add anyway' : 'Add'}
          </Button>
        </DialogActions>
      </form>
      {lending && (
        <LendSheet title={book?.title} current={lentTo} names={lendNames} onLend={lend} onClose={() => setLending(false)} />
      )}
    </Dialog>
  );
}
