// Clues for "Blind date with a book", written by Gemini through Firebase AI Logic.
// The app finds the book's synopsis (Google Books or Open Library, whichever tells more of the
// story) and asks Gemini for a few warm, spoiler-free clues. Each book's clues are written
// once and saved on the book itself, so they sync to your other devices (and on this device
// too, so they're there at once). Only the book's title, author and synopsis are sent.

import { getApp, getApps, initializeApp } from 'firebase/app';
import { appCheckSiteKey, firebaseConfig } from './firebaseConfig.js';
import { googleBooksUrl } from './googleBooks.js';

// Sentences that sell the book rather than tell its story.
const BLURB = /\b(author|bestsell|best-sell|million|copies|acclaim|award|prize|booker|pulitzer|edition|publication|published|translat|readers?|new york times|bestseller|classic of|masterpiece|now a major|film|movie|series)\b/i;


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
export function storyText(description) {
  return sentences(description)
    .filter((x) => x.length >= 20 && !BLURB.test(x) && english(x))
    .join(' ');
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
  return { story, subjects: (subjects || []).slice(0, 12), pages: doc.number_of_pages_median || null, year: doc.first_publish_year || null };
}

// The synopsis with the most story in it, plus a few facts for Gemini to draw on.
async function findDetails(book, signal) {
  const [gb, ol] = await Promise.allSettled([fromGoogle(book, signal), fromOpenLibrary(book, signal)]);
  const g = gb.status === 'fulfilled' ? gb.value : null;
  const o = ol.status === 'fulfilled' ? ol.value : null;
  const synopsis = (g?.story?.length || 0) > (o?.story?.length || 0) ? g.story : o?.story || '';
  return {
    synopsis: synopsis.slice(0, 2500),
    subjects: [...(o?.subjects || []), ...(g?.subjects || [])].slice(0, 15),
    pages: o?.pages || g?.pages || null,
    year: o?.year || g?.year || null, // Open Library knows when it first came out
  };
}

// ---- Gemini ------------------------------------------------------------------------------

// Flash-Lite: quick, and inside the free allowance (3.6 Flash had little or none of it).
export const MODEL = 'gemini-3.5-flash-lite';

const INSTRUCTIONS = `You write the clue tag for a "blind date with a book": a book wrapped in brown paper so
the reader can't see what it is. Using the synopsis and facts you are given, write exactly 4 clues
that make the reader curious about the story without giving it away.

Rules:
- Never use the book's title, the author's name, the series name, or any character's name.
  You may hint at a main character with their role ("a reluctant cadet") or, at most, an initial.
- No spoilers: hint only at the premise and the first part of the story. Never mention twists,
  deaths, who did it, how it ends, or anything the synopsis says happens later.
- Each clue is one short sentence of no more than 14 words, warm and friendly, written like a
  handwritten note from a bookseller. Make one of the four a little playful or funny.
- Mix it up: something about the premise, the world or setting, the feeling or mood, and who
  might love it. Do not mention page counts or dates.
- Write in British English, with no emoji and no hashtags.
- If the synopsis is missing or too thin, rely on what you reliably know about this exact book.
  If you don't know the book well enough, return an empty list rather than guess.`;

let modelPromise = null;
let appCheckStarted = false;
function geminiModel() {
  modelPromise ??= Promise.all([import('firebase/ai'), appCheckSiteKey ? import('firebase/app-check') : null]).then(([aiSdk, appCheck]) => {
    const { getAI, getGenerativeModel, GoogleAIBackend, Schema } = aiSdk;
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    // AI Logic only answers requests that App Check vouches for.
    if (appCheck && !appCheckStarted) {
      appCheckStarted = true;
      appCheck.initializeAppCheck(app, {
        provider: new appCheck.ReCaptchaEnterpriseProvider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    return getGenerativeModel(ai, {
      model: MODEL,
      systemInstruction: INSTRUCTIONS,
      generationConfig: {
        temperature: 0.9,
        responseMimeType: 'application/json',
        responseSchema: Schema.object({ properties: { clues: Schema.array({ items: Schema.string() }) } }),
      },
    });
  });
  return modelPromise;
}

const KEY = 'clues:v1:';
// Clues are tied to the book's title and author, so an edited book gets fresh ones.
export const cluesFor = (book) => `${book.title}|${book.author || ''}`;
const savedKey = (book) => `${KEY}${book.id}:${cluesFor(book)}`;

function saved(book) {
  // Saved on the book (synced from your other devices)…
  if (Array.isArray(book.clues) && book.clues.length && book.cluesFor === cluesFor(book)) return book.clues;
  // …or on this device.
  try {
    const list = JSON.parse(localStorage.getItem(savedKey(book)) || 'null');
    return Array.isArray(list) && list.length ? list : null;
  } catch {
    return null;
  }
}

// Words that would give the book away; a clue containing one is dropped.
function giveaways(book) {
  const words = `${book.title} ${book.author || ''} ${book.series || ''}`.toLowerCase().match(/[a-z\u00c0-\u024f]{4,}/g) || [];
  const common = new Set(['the', 'and', 'with', 'from', 'that', 'this', 'into', 'book', 'books', 'tale', 'life', 'love', 'story', 'world', 'night', 'house', 'time']);
  return words.filter((w) => !common.has(w));
}

// Gemini's clues, minus any that would give the book away or run too long; at most four.
export function keepClues(list, book) {
  const banned = giveaways(book);
  return (list || [])
    .map((c) => String(c).trim())
    .filter((c) => c && c.length <= 140 && !banned.some((w) => c.toLowerCase().includes(w)))
    .slice(0, 4);
}

/**
 * Resolves to a list of about four clues for this book, or null when none could be written
 * (no connection, AI Logic not set up, or a book Gemini doesn't know).
 */
const writing = new Map(); // one request per book at a time

/** onWritten(clues, cluesFor) saves freshly written clues on the book. */
export function findClues(book, signal, onWritten) {
  const kept = saved(book);
  if (kept) {
    // Clues written on this device before they were saved with books: save them on the book
    // now, so your other devices get them too.
    if (book.cluesFor !== cluesFor(book)) onWritten?.(kept, cluesFor(book));
    return Promise.resolve(kept);
  }
  const key = savedKey(book);
  if (!writing.has(key)) {
    const job = writeClues(book, signal).then((clues) => {
      if (clues) onWritten?.(clues, cluesFor(book));
      return clues;
    });
    writing.set(key, job.finally(() => writing.delete(key)));
  }
  return writing.get(key);
}

async function writeClues(book, signal) {
  const details = await findDetails(book, signal).catch(() => ({}));
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const facts = [
    `Title: ${book.title}`,
    book.author && `Author: ${book.author}`,
    book.series && `Series: ${book.series} (say only that it's part of a series, if at all)`,
    details.subjects?.length && `Subjects: ${details.subjects.join('; ')}`,
    `Synopsis: ${details.synopsis || '(none found)'}`,
  ].filter(Boolean).join('\n');
  try {
    const model = await geminiModel();
    // Not cancelled when you move on to another parcel: the clues are kept for next time.
    // Gemini is sometimes briefly busy (429/503), so it gets a second try.
    const result = await model.generateContent(facts).catch(async (err) => {
      if (!/\b(429|503)\b|overloaded|unavailable/i.test(String(err?.message))) throw err;
      await new Promise((r) => setTimeout(r, 2500));
      return model.generateContent(facts);
    });
    const clues = keepClues(JSON.parse(result.response.text()).clues, book);
    if (!clues.length) return null;
    localStorage.setItem(savedKey(book), JSON.stringify(clues));
    return clues;
  } catch (err) {
    modelPromise = null; // try setting up afresh next time
    console.warn('Could not write clues', err);
    return null;
  }
}
