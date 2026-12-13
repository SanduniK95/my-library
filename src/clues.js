// Facts for the clues on a "Blind date with a book" tag: from its synopsis, the main
// character's initial and where the story goes (whichever synopsis, Google Books' or Open
// Library's, tells more of the story); its genres; its length; when it first came out.
// The synopsis itself is never shown, and words that would give the book away (title,
// author, series) are never used. Only the ISBN, title and author are sent to these services.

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

const sentences = (text) =>
  (text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // markdown links
    .replace(/[*_#]+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/--/g, '—')
    .split(/(?<!\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs)\.)(?<=[.!?])\s+(?=[A-Z“"'])/)
    .map((x) => x.trim());

// Descriptions sometimes carry other languages too; keep the English sentences.
const english = (x) => (x.match(/\b(the|and|of|to|his|her|is|was|with|who|their)\b/gi) || []).length >= 2;

// The story, minus the sales talk: every sentence of the description that tells the story.
function storyText(description) {
  return sentences(description)
    .filter((x) => x.length >= 20 && !BLURB.test(x) && english(x))
    .join(' ');
}

// Capitalised words that are not people.
const NOT_NAME = /^(The|A|An|And|But|When|Then|Now|After|Before|As|In|On|At|Of|For|With|From|To|By|Her|His|Their|Its|One|Two|Three|This|That|These|Those|What|Who|Why|How|Where|If|So|Yet|Or|It|He|She|They|We|You|I|Mr|Mrs|Ms|Dr|Sir|Lady|Lord|King|Queen|Prince|Princess|God|New|North|South|East|West|Civil|War|World|Great|United|States|American|British|English|European|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Christmas|Earth|Book|Part|Chapter|Volume|Now|Here|There|Soon|Once|Only|Even|Yet)$/;

// The main character: the name the story mentions most, ideally given in full somewhere.
function namesIn(story, secrets) {
  const counts = new Map();
  for (const m of story.matchAll(/(?<![\w’'-])[A-Z][a-z]{2,}/g)) {
    const word = m[0];
    if (NOT_NAME.test(word) || secrets.has(word.toLowerCase())) continue;
    const before = story.slice(Math.max(0, m.index - 12), m.index);
    if (/\b(in|at|from|across|near|into)\s+(the\s+)?$/.test(before)) continue; // a place
    const next = /^\s+([A-Z][a-z]+)/.exec(story.slice(m.index + word.length))?.[1];
    const full = next && !NOT_NAME.test(next);
    const sentenceStart = m.index === 0 || /[.!?]\s*["“]?$/.test(before);
    // A capital at the start of a sentence is only a name when a surname follows.
    if (sentenceStart && !full) continue;
    // Skip the surname itself: it was counted with the first name.
    if (/[A-Z][a-z]+\s+$/.test(before) && !/[.!?,;]\s*$/.test(before) && !NOT_NAME.test(before.trim().split(/\s+/).at(-1))) continue;
    counts.set(word, (counts.get(word) || 0) + (full ? 2 : 1));
  }
  return counts;
}

function heroOf(counts) {
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  // Named in full once and mentioned again, or mentioned three times.
  return best && best[1] >= 3 ? best[0] : '';
}

// Where it happens: a capitalised place after "in" or "across".
function placeOf(story, secrets, names) {
  const re = /\b(?:in|across|around)\s+(the\s+)?((?:[A-Z][a-z]+)(?:\s+[A-Z][a-z]+){0,2})/g;
  for (const m of story.matchAll(re)) {
    const place = m[2];
    const first = place.split(' ')[0];
    if (NOT_NAME.test(first) || names.has(first) || place.split(' ').some((w) => secrets.has(w.toLowerCase()))) continue;
    return `${m[1] ? 'the ' : ''}${place}`;
  }
  return '';
}

/** Turns the story part of a synopsis into clues that point at it without quoting it. */
function storyClues(text, book) {
  const story = (text || '').slice(0, 1500);
  if (!story) return {};
  const secrets = secretsFor(book);
  const names = namesIn(story, secrets);
  const hero = heroOf(names);
  return { hero: hero ? hero[0] : '', place: placeOf(story, secrets, names) };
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
  // The edition whose description tells the most story.
  const story = infos.map((v) => storyText(v.description)).sort((a, b) => b.length - a.length)[0] || '';

  return {
    story,
    subjects: infos.flatMap((v) => v.categories || []),
    pages: infos.find((v) => v.pageCount > 40)?.pageCount || null,
    year: Number(String(infos.find((v) => v.publishedDate)?.publishedDate || '').slice(0, 4)) || null,
  };
}

// Genres, found in Open Library's subjects and Google's categories. The friendly wording for
// each lives in BlindDate.jsx. Earlier ones win a tie.
const GENRES = [
  ['myth', /mytholog|\bgods\b|goddess/i],
  ['fantasy', /fantasy|magic|dragons?\b|wizards?|witch/i],
  ['scifi', /science fiction|dystopi|space opera|time travel|robots?\b|aliens?\b/i],
  ['horror', /horror|ghost|haunted|supernatural/i],
  ['thriller', /thriller|suspense/i],
  ['mystery', /mystery|detective|\bcrime\b|murder/i],
  ['romance', /romance|love stories|man-woman relationships/i],
  ['historical', /historical|world war|1[6-9]th century|civil war|slavery/i],
  ['growingUp', /coming of age|bildungsroman|college students|teenagers|young (men|women)\b/i],
  ['family', /\bfamil(y|ies)\b|mothers and daughters|fathers and sons|sisters|brothers/i],
  ['friendship', /friendship/i],
  ['funny', /humou?r|comedy|comic novel/i],
  ['trueLife', /biography|memoir|autobiography/i],
  ['selfHelp', /self-help|\bhabits?\b|personal development|success|productivity|behavior modification/i],
];

// Subject lists are long and a little noisy (one edition's "science fiction" on The Hobbit), so
// genres are ranked by how many subjects point to them, and stray ones are dropped.
function genresFrom(subjects) {
  const counts = GENRES.map(([key, re], order) => ({ key, order, n: (subjects || []).filter((x) => re.test(x)).length }));
  const found = counts.filter((g) => g.n > 0).sort((a, b) => b.n - a.n || a.order - b.order);
  const top = found[0]?.n || 0;
  return found.filter((g) => g.n >= Math.max(1, top / 3)).slice(0, 2).map((g) => g.key);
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
      story = storyText(typeof d === 'object' ? d?.value : d);
      if (!subjects?.length) subjects = work.subjects;
    } catch {
      /* the details are a bonus */
    }
  }
  return { story, subjects: subjects || [], pages: doc.number_of_pages_median || null, year: doc.first_publish_year || null };
}

/**
 * Resolves to { hero, place, genres, pages, year } (any of them may be empty),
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
    // Both sources may have a synopsis: use the one that tells more of the story once the
    // sales talk is gone (Google's are publisher blurbs, Open Library's are written by readers).
    ...storyClues((g?.story?.length || 0) > (o?.story?.length || 0) ? g.story : o?.story, book),
    source: (g?.story?.length || 0) > (o?.story?.length || 0) ? 'google' : 'openlibrary',
    genres: genresFrom([...(o?.subjects || []), ...(g?.subjects || [])]),
    pages: o?.pages || g?.pages || null,
    year: o?.year || g?.year || null, // Open Library knows when it first came out
  };
  cache.set(book.id, clues);
  return clues;
}
