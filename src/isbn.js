// ISBN helpers and lookup (Open Library first, Google Books as a backup).
// Only the ISBN is sent, plus the title and author found for it when we have to
// search for a cover by name.

import { findCovers } from './covers.js';
import { googleBooksUrl } from './googleBooks.js';

function isbn13Valid(d) {
  if (!/^97[89]\d{10}$/.test(d)) return false;
  const sum = [...d.slice(0, 12)].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(d[12]);
}

function isbn10Valid(d) {
  if (!/^\d{9}[\dX]$/.test(d)) return false;
  const sum = [...d].reduce((s, c, i) => s + (c === 'X' ? 10 : Number(c)) * (10 - i), 0);
  return sum % 11 === 0;
}

function isbn10To13(d) {
  const core = `978${d.slice(0, 9)}`;
  const sum = [...core].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0);
  return core + ((10 - (sum % 10)) % 10);
}

/** Returns a valid ISBN-13 from whatever was scanned or typed, or null. */
export function normalizeIsbn(raw) {
  const d = String(raw || '').toUpperCase().replace(/[^\dX]/g, '');
  if (d.length === 13 && isbn13Valid(d)) return d;
  if (d.length === 10 && isbn10Valid(d)) return isbn10To13(d);
  return null;
}

async function fromOpenLibrary(isbn, signal) {
  const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  const book = Object.values(await res.json())[0];
  if (!book?.title) return null;
  return {
    title: book.subtitle && book.title.length < 12 ? `${book.title}: ${book.subtitle}` : book.title,
    author: (book.authors || []).map((a) => a.name).join(', '),
    coverUrl: book.cover?.large || book.cover?.medium || '',
  };
}

// Open Library's search knows the work an edition belongs to, so it often has the
// author and a cover when the edition's own record doesn't.
async function fromOpenLibrarySearch(isbn, signal) {
  const params = new URLSearchParams({ isbn, fields: 'title,author_name,cover_i', limit: '1' });
  const res = await fetch(`https://openlibrary.org/search.json?${params}`, { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  const doc = (await res.json()).docs?.[0];
  if (!doc?.title) return null;
  return {
    title: doc.title,
    author: (doc.author_name || []).join(', '),
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : '',
  };
}

async function fromGoogleBooks(isbn, signal) {
  const res = await fetch(googleBooksUrl({ q: `isbn:${isbn}` }), { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  const items = (await res.json()).items || [];
  const v = items[0]?.volumeInfo;
  if (!v?.title) return null;
  // The first match may have no picture while another match for the same ISBN does.
  const links = items.map((it) => it.volumeInfo?.imageLinks).find((l) => l?.thumbnail);
  return {
    title: v.title,
    author: (v.authors || []).join(', '),
    coverUrl: (links?.thumbnail || '').replace(/^http:/, 'https:').replace('&edge=curl', ''),
  };
}

// Open Library's cover-by-ISBN service sometimes has a cover its book record doesn't
// link to. "default=false" makes it answer 404 instead of a blank image.
async function openLibraryCoverByIsbn(isbn, signal) {
  const url = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
  try {
    const res = await fetch(url, { method: 'HEAD', signal });
    return res.ok ? url : '';
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return '';
  }
}

// Last resort: the same search as "Find covers", by title and author. The cover of
// the scanned edition wins; otherwise the first (most common) cover.
async function coverByName(isbn, title, author, signal) {
  if (!title) return '';
  try {
    const found = await findCovers(title, author, signal);
    const same = found.find((c) => c.isbn && (normalizeIsbn(c.isbn) === isbn));
    return (same || found[0])?.full || '';
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return '';
  }
}

/** When the lookup found no cover: try harder. Resolves to a cover link or ''. */
export async function findCoverForIsbn(isbn, title, author, signal) {
  return (await openLibraryCoverByIsbn(isbn, signal)) || (await coverByName(isbn, title, author, signal));
}

/** Looks a book up by ISBN-13. Resolves to { title, author, coverUrl } or null. */
export async function lookupIsbn(isbn, signal) {
  const ask = async (source) => {
    try {
      return await source(isbn, signal);
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      return null; // that service is down or refused: try the next one
    }
  };
  const complete = (b) => b.title && b.author && b.coverUrl;

  // Each source fills in what the ones before it were missing.
  const book = { title: '', author: '', coverUrl: '' };
  let found = false;
  for (const source of [fromOpenLibrary, fromOpenLibrarySearch, fromGoogleBooks]) {
    const answer = await ask(source);
    if (!answer) continue;
    found = true;
    for (const key of Object.keys(book)) book[key] ||= answer[key] || '';
    if (complete(book)) break;
  }
  return found ? book : null;
}
