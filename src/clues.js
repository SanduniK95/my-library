// Clues for "Blind date with a book": a hint of the story, its themes, length and age,
// found online (Open Library, then Google Books) by the book's ISBN or title and author.
// Words that would give the book away (title, author, series) are blacked out.
// Only the ISBN, title and author are sent to these services.

import { googleBooksUrl } from './googleBooks.js';

const cache = new Map();

const STOP = new Set(['the', 'and', 'a', 'an', 'of', 'in', 'on', 'to', 'for', 'with', 'from', 'at', 'by', 'or', 'is', 'my', 'your', 'our', 'his', 'her', 'its']);
// Sentences that sell the book rather than tell its story.
const BLURB = /\b(author|bestsell|best-sell|million|copies|acclaim|award|prize|booker|pulitzer|edition|publication|published|translat|readers?|new york times|bestseller|classic of|masterpiece|now a major|film|movie|series)\b/i;

const words = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9']+/g) || [];

// "secret" words: from the title, the author's name and the series name.
function secretsFor(book) {
  const set = new Set();
  for (const w of [...words(book.title), ...words(book.series)]) if (w.length > 2 && !STOP.has(w)) set.add(w.replace(/'s$/, ''));
  for (const w of words(book.author)) if (w.length > 1) set.add(w.replace(/'s$/, ''));
  return set;
}

/** Splits text into parts, marking the secret words: [{ text, hidden }]. */
export function redact(text, book) {
  const secrets = secretsFor(book);
  const parts = [];
  const re = /[\p{L}\p{N}']+/gu;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const plain = m[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/'s$/, '');
    if (!secrets.has(plain)) continue;
    if (m.index > last) parts.push({ text: text.slice(last, m.index), hidden: false });
    parts.push({ text: m[0], hidden: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hidden: false });
  return parts;
}

const sentences = (text) =>
  (text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // markdown links
    .replace(/[*_#]+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/--/g, '—')
    .split(/(?<!\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs)\.)(?<=[.!?])\s+(?=[A-Z“"'])/)
    .map((x) => x.trim());

// The opening of the story (one or two sentences, skipping the sales talk), kept tag-sized.
function storyLine(description) {
  const list = sentences(description);
  const start = list.findIndex((x) => x.length >= 30 && !BLURB.test(x));
  if (start < 0) return '';
  let out = list[start];
  const next = list[start + 1];
  if (out.length < 90 && next && !BLURB.test(next) && out.length + next.length < 200) out += ` ${next}`;
  if (out.length <= 200) return out;
  // Stop at the end of a clause where there is one, else at a word.
  const cut = out.slice(0, 190);
  const clause = Math.max(cut.lastIndexOf('; '), cut.lastIndexOf(', '), cut.lastIndexOf(' — '));
  return `${clause > 100 ? cut.slice(0, clause) : cut.replace(/\s+\S*$/, '')}…`;
}

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

async function fromGoogle(book, signal) {
  const q = book.isbn ? `isbn:${book.isbn}` : `intitle:${book.title}${book.author ? ` inauthor:${book.author}` : ''}`;
  const data = await getJson(googleBooksUrl({ q, maxResults: '5', langRestrict: 'en', printType: 'books' }), signal);
  const infos = (data.items || []).map((it) => it.volumeInfo || {});
  const story = infos.map((v) => storyLine(v.description)).find(Boolean) || '';
  const category = infos.flatMap((v) => v.categories || []).find((c) => !/^fiction$/i.test(c)) || '';
  return {
    story,
    themes: category ? [category.replace(/^fiction\s*\/\s*/i, '').toLowerCase()] : [],
    pages: infos.find((v) => v.pageCount > 40)?.pageCount || null,
    year: Number(String(infos.find((v) => v.publishedDate)?.publishedDate || '').slice(0, 4)) || null,
  };
}

const SKIP_SUBJECT = /general|translation|large type|accessible|protected|lending|in library|open library|award|bestseller|reviewed|reading level|^fiction$|^novels?$|^adult$|literature|contemporary|^history$|^juvenile|\(/i;
// Open Library mixes in subjects from other languages' editions; keep the English ones.
const FOREIGN = /sch|ung\b|ische|ción|ciones|ficciones|tico\b|joven|roman\b|romántic|littérature|literatur\b/i;

function themesFrom(subjects) {
  const themes = [];
  for (const raw of subjects || []) {
    const x = raw.replace(/\s+and\s+/gi, ' & ').replace(/^(genre|subject):/i, '').replace(/,\s*fiction$/i, '').replace(/\s+in fiction$/i, '').trim();
    if (!/^[A-Za-z ,'&-]+$/.test(x) || /:/.test(raw) && !/^genre:/i.test(raw)) continue;
    if (SKIP_SUBJECT.test(x) || FOREIGN.test(x) || x.length > 28) continue;
    const low = x.toLowerCase();
    // Skip near-repeats ("african american history", "african american women").
    if (themes.some((t) => t === low || t.split(" ")[0] === low.split(" ")[0])) continue;
    themes.push(low);
    if (themes.length === 3) break;
  }
  return themes;
}

async function fromOpenLibrary(book, signal) {
  const params = new URLSearchParams({ fields: 'key,subject,number_of_pages_median,first_publish_year', limit: '1' });
  if (book.isbn) params.set('isbn', book.isbn);
  else {
    params.set('title', book.title);
    if (book.author) params.set('author', book.author);
  }
  const doc = (await getJson(`https://openlibrary.org/search.json?${params}`, signal)).docs?.[0];
  if (!doc) return null;
  let story = '';
  let subjects = doc.subject;
  if (doc.key) {
    try {
      const work = await getJson(`https://openlibrary.org${doc.key}.json`, signal);
      const d = work.description;
      story = storyLine(typeof d === 'object' ? d?.value : d);
      if (!subjects?.length) subjects = work.subjects;
    } catch {
      /* the details are a bonus */
    }
  }
  return { story, themes: themesFrom(subjects), pages: doc.number_of_pages_median || null, year: doc.first_publish_year || null };
}

/**
 * Resolves to { story, themes, pages, year } (any of them may be empty),
 * or null when nothing could be found.
 */
export async function findClues(book, signal) {
  if (cache.has(book.id)) return cache.get(book.id);
  const timeout = AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined;
  const both = timeout && AbortSignal.any ? AbortSignal.any([signal, timeout].filter(Boolean)) : signal;
  const [gb, ol] = await Promise.allSettled([fromGoogle(book, both), fromOpenLibrary(book, both)]);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const g = gb.status === 'fulfilled' ? gb.value : null;
  const o = ol.status === 'fulfilled' ? ol.value : null;
  if (!g && !o) return null;
  const clues = {
    story: o?.story || g?.story || '',
    themes: (o?.themes?.length ? o.themes : g?.themes) || [],
    pages: o?.pages || g?.pages || null,
    year: o?.year || g?.year || null, // Open Library knows when it first came out
  };
  cache.set(book.id, clues);
  return clues;
}
