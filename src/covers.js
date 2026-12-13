// Cover search: Open Library (one cover per edition) plus Google Books as a backup.
// Only the title and author typed in the dialog are sent to these services.

import { resizeImage } from './storage.js';

const MAX_RESULTS = 30;

const year = (d) => (d && String(d).match(/\d{4}/)?.[0]) || '';
const label = (...parts) => parts.filter(Boolean).join(' · ');

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

async function fromOpenLibrary(title, author, signal) {
  const params = new URLSearchParams({ title, fields: 'key,cover_i', limit: '3' });
  if (author) params.set('author', author);
  const search = await getJson(`https://openlibrary.org/search.json?${params}`, signal);
  const works = (search.docs || []).slice(0, 2);
  const out = [];

  for (const work of works) {
    if (work.cover_i) {
      out.push({ coverId: work.cover_i, label: 'Most common cover', english: true });
    }
    try {
      const eds = await getJson(`https://openlibrary.org${work.key}/editions.json?limit=100`, signal);
      for (const e of eds.entries || []) {
        const coverId = (e.covers || []).find((c) => c > 0);
        if (!coverId) continue;
        const langs = (e.languages || []).map((l) => l.key);
        out.push({
          coverId,
          isbn: e.isbn_13?.[0] || e.isbn_10?.[0] || '',
          label: label(e.publishers?.[0], year(e.publish_date)),
          english: langs.length === 0 || langs.includes('/languages/eng'),
        });
      }
    } catch (err) {
      if (err.name === 'AbortError') throw err;
    }
  }

  // English (or unknown-language) editions first; keep original order otherwise.
  out.sort((a, b) => Number(b.english) - Number(a.english));
  return out.map((c) => ({
    key: `ol-${c.coverId}`,
    thumb: `https://covers.openlibrary.org/b/id/${c.coverId}-M.jpg`,
    full: `https://covers.openlibrary.org/b/id/${c.coverId}-L.jpg`,
    isbn: c.isbn || '',
    label: c.label,
    source: 'Open Library',
  }));
}

async function fromGoogleBooks(title, author, signal) {
  let q = `intitle:${title}`;
  if (author) q += ` inauthor:${author}`;
  const params = new URLSearchParams({ q, maxResults: '20', printType: 'books' });
  const data = await getJson(`https://www.googleapis.com/books/v1/volumes?${params}`, signal);
  return (data.items || [])
    .filter((it) => it.volumeInfo?.imageLinks?.thumbnail)
    .map((it) => {
      const v = it.volumeInfo;
      const thumb = v.imageLinks.thumbnail.replace(/^http:/, 'https:').replace('&edge=curl', '');
      const ids = v.industryIdentifiers || [];
      const isbn = (ids.find((i) => i.type === 'ISBN_13') || ids.find((i) => i.type === 'ISBN_10'))?.identifier || '';
      return {
        key: `gb-${it.id}`,
        thumb,
        full: thumb,
        isbn,
        label: label(v.publisher, year(v.publishedDate)),
        source: 'Google Books',
      };
    });
}

export async function findCovers(title, author, signal) {
  const [ol, gb] = await Promise.allSettled([
    fromOpenLibrary(title, author, signal),
    fromGoogleBooks(title, author, signal),
  ]);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (ol.status === 'rejected' && gb.status === 'rejected') {
    throw new Error('Could not reach the cover services. Check your internet connection and try again.');
  }
  const seen = new Set();
  const all = [];
  for (const c of [...(ol.value || []), ...(gb.value || [])]) {
    if (seen.has(c.key)) continue;
    seen.add(c.key);
    all.push(c);
    if (all.length >= MAX_RESULTS) break;
  }
  return all;
}

// Keep a small copy of the chosen cover so it still shows offline or if the
// site changes. Falls back to the link when the site doesn't allow copying.
export async function keepCopy(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status}`);
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) throw new Error('not an image');
    return await resizeImage(blob);
  } catch {
    return url;
  }
}
