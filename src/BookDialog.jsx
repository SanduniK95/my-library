import { useEffect, useRef, useState } from 'react';
import { ask } from './Confirm.jsx';
import { Cover } from './Book.jsx';
import { resizeImage } from './storage.js';
import { findCovers, keepCopy } from './covers.js';
import { findCoverForIsbn, lookupIsbn } from './isbn.js';
import { findDuplicate } from './duplicates.js';

export default function BookDialog({ mode, book, prefill, books = [], list, onClose, onSave, onDelete, onMoveToLibrary }) {
  const ref = useRef(null);
  const fileRef = useRef(null);
  const titleRef = useRef(null);
  const [title, setTitle] = useState(book?.title ?? prefill?.title ?? '');
  const [author, setAuthor] = useState(book?.author ?? '');
  const [series, setSeries] = useState(book?.series ?? '');
  const [seriesNumber, setSeriesNumber] = useState(book?.seriesNumber ?? '');
  const [cover, setCover] = useState(book?.cover ?? '');
  const [read, setRead] = useState(book?.read ?? false);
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
    const d = ref.current;
    d.showModal();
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
      if (d.open) d.close();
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
      list,
    });
  };

  const preview = { id: book?.id ?? title, title: title || 'Title', author, cover };

  return (
    <dialog ref={ref} className="dialog" onCancel={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <form onSubmit={submit} className="dialog-body">
        <div className="dialog-scroll">
        <h2>{isEdit ? 'Edit book' : isLibrary ? 'Add a book' : 'Add to wishlist'}</h2>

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
            <button type="button" className="ghost" onClick={() => fileRef.current?.click()}>
              Upload cover
            </button>
            {cover && (
              <button type="button" className="link" onClick={() => { chooseCover(''); setIsbn(''); setPickedKey(''); }}>
                Remove cover
              </button>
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
                <button type="button" className="ghost" onClick={applyUrl} disabled={!urlDraft.trim()}>
                  Use
                </button>
              </div>
            </label>
            {error && <p className="error">{error}</p>}

            {isLibrary && (
              <div className="segmented" role="group" aria-label="Read status">
                <button type="button" className={read ? 'active' : ''} aria-pressed={read} onClick={() => setRead(true)}>
                  ✓ Read
                </button>
                <button type="button" className={!read ? 'active' : ''} aria-pressed={!read} onClick={() => setRead(false)}>
                  Not read
                </button>
              </div>
            )}
          </div>
        </div>

        {search && (
          <section className="picker" aria-live="polite">
            <div className="picker-head">
              <h3>Covers for {search.for}</h3>
              <button type="button" className="link" onClick={() => setSearch(null)}>Close</button>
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
                <button type="button" className="ghost" onClick={() => onMoveToLibrary(dupBook)}>
                  Move it to the bookcase instead
                </button>
              )}
            </div>
          </div>
        )}

        </div>
        <div className="dialog-actions">
          {isEdit && (
            <button
              type="button"
              className="danger"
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
            </button>
          )}
          {isEdit && !isLibrary && (
            <button type="button" className="ghost" onClick={() => onMoveToLibrary(book)}>
              Got it → move to bookcase
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={!title.trim() || saving}>
            {isEdit ? 'Save' : dupBook ? 'Add anyway' : 'Add'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
