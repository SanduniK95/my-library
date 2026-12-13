// Clues for "Blind date with a book": hints drawn from the story (a few words that sum it
// up, where it is set, the main character's initial), its themes, length and age,
// found online (Open Library and Google Books, using whichever synopsis says more) by the book's ISBN or title and author.
// The synopsis itself is never shown, and words that would give the book away
// (title, author, series) are never used.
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

// Everyday words that make poor clues.
const COMMON = new Set(`about above after again against almost alone along already also although always among another anyone anything around away back became because become becomes before began begin begins behind being believe below beside best better between beyond both bring brings brought came cannot chance change changed changes come comes coming could course day days decide decides different does doing done down during each early either else end ends enough even ever every everyone everything eyes face faced faces fact family find finds first follow following force forced found from full gets getting give given gives going gone good great hand hands happen hard have having head hear heart help here herself high himself home hope house however idea into itself just keep kind knew know known knows last later learn learns least leave leaves left less life like little live lives living long look looking lose lost love made make makes making many matter maybe mean meet meets might mind more most mother father much must myself name near need needs never new next night nothing now number often once only open order other others otherwise over own part past people perhaps place plan point power question quite rather real really reason right same says second seems seen self sets several shall short should show side since small some someone something sometimes soon start starts still story such sure take takes taking tell tells than that their them themselves then there these they thing things think this those though thought three through time times today together told too took toward towards true truth trying turn turns under until upon very want wants watch what when where whether which while whole whose will with within without woman women world would year years young yet your able along already else ever finally himself herself itself until among across whose seems become becoming everything nothing anything something someone everyone anyone whatever whoever twenty thirty forty fifty hundred thousand thousands million first second third last next another every each friends friend enter somewhere forever understands understand undertaken strength influence novel novels tale tales story stories book books reader readers author authors fiction page pages publisher written writer classic instant discover discovers discovery begins beginning ending person persons other`.split(/\s+/));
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

// Three words that sum up the story: unusual words it leans on, never names or giveaways.
function keywordsOf(story, secrets) {
  const firstSentence = sentences(story)[0] || '';
  const scores = new Map();
  for (const m of story.matchAll(/(?<![\w’'-])[a-zA-Z][a-z]{4,}(?![\w’'-])/g)) {
    const w = m[0];
    if (/^[A-Z]/.test(w) && !/[.!?]\s*["“]?$/.test(story.slice(Math.max(0, m.index - 3), m.index)) && m.index > 0) continue; // a name
    const low = w.toLowerCase();
    if (COMMON.has(low) || secrets.has(low) || /ly$/.test(low)) continue;
    if ([...secrets].some((x) => x.length > 3 && low.includes(x))) continue; // e.g. a run-together author name
    let s = (scores.get(low) || 0) + 2 + low.length / 3;
    if (firstSentence.includes(w)) s += 1;
    if (/(ing|ed)$/.test(low)) s -= 1.5;
    scores.set(low, s);
  }
  const picked = [];
  for (const [w] of [...scores].sort((a, b) => b[1] - a[1])) {
    if (picked.some((p) => p.slice(0, 5) === w.slice(0, 5))) continue; // statue / statues
    picked.push(w);
    if (picked.length === 3) break;
  }
  return picked;
}

/** Turns the story part of a synopsis into clues that point at it without quoting it. */
function storyClues(text, book) {
  const story = (text || '').slice(0, 1500);
  if (!story) return {};
  const secrets = secretsFor(book);
  const names = namesIn(story, secrets);
  const hero = heroOf(names);
  return { words: keywordsOf(story, secrets), hero: hero ? hero[0] : '', place: placeOf(story, secrets, names) };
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
      story = storyText(typeof d === 'object' ? d?.value : d);
      if (!subjects?.length) subjects = work.subjects;
    } catch {
      /* the details are a bonus */
    }
  }
  return { story, themes: themesFrom(subjects), pages: doc.number_of_pages_median || null, year: doc.first_publish_year || null };
}

/**
 * Resolves to { words, hero, place, themes, pages, year } (any of them may be empty),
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
    themes: (o?.themes?.length ? o.themes : g?.themes) || [],
    pages: o?.pages || g?.pages || null,
    year: o?.year || g?.year || null, // Open Library knows when it first came out
  };
  // A theme that only repeats one of the story words (labyrinth, labyrinths) adds nothing.
  const stems = (clues.words || []).map((w) => w.slice(0, 5));
  clues.themes = clues.themes.filter((t) => !t.split(/\W+/).some((w) => stems.includes(w.slice(0, 5))));
  cache.set(book.id, clues);
  return clues;
}
