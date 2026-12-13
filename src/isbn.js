// ISBN helpers and lookup (Open Library first, Google Books as a backup).
// Only the ISBN itself is sent to these services.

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

async function fromGoogleBooks(isbn, signal) {
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`, { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  const v = (await res.json()).items?.[0]?.volumeInfo;
  if (!v?.title) return null;
  return {
    title: v.title,
    author: (v.authors || []).join(', '),
    coverUrl: (v.imageLinks?.thumbnail || '').replace(/^http:/, 'https:').replace('&edge=curl', ''),
  };
}

/** Looks a book up by ISBN-13. Resolves to { title, author, coverUrl } or null. */
export async function lookupIsbn(isbn, signal) {
  let ol = null;
  try {
    ol = await fromOpenLibrary(isbn, signal);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }
  if (ol?.title && ol.author && ol.coverUrl) return ol;

  let gb = null;
  try {
    gb = await fromGoogleBooks(isbn, signal);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }
  if (!ol && !gb) return null;
  // Fill any gaps in one answer from the other.
  return {
    title: ol?.title || gb?.title || '',
    author: ol?.author || gb?.author || '',
    coverUrl: ol?.coverUrl || gb?.coverUrl || '',
  };
}
