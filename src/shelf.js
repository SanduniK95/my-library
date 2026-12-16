// Which books to show, and in what order: searching, filtering and sorting.

// Capitals and accents don't matter when searching or sorting.
const normalize = (s) =>
  (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const matches = (b, q) => normalize(b.title).includes(q) || normalize(b.author).includes(q) || normalize(b.series).includes(q);

const byText = (key) => (a, b) => normalize(a[key]).localeCompare(normalize(b[key]));

// Series order: each series A–Z, in its own reading order (1, 2, 2.5, 3…); books without a series last, by title.
const seriesNo = (b) => {
  const n = parseFloat(String(b.seriesNumber || '').replace(',', '.'));
  return Number.isFinite(n) ? n : Infinity;
};
const bySeries = (a, b) =>
  (!a.series - !b.series) ||
  byText('series')(a, b) ||
  seriesNo(a) - seriesNo(b) ||
  byText('title')(a, b);

const ORDER = {
  added: (a, b) => b.addedAt - a.addedAt,
  title: byText('title'),
  author: (a, b) => byText('author')(a, b) || byText('title')(a, b),
  series: bySeries,
};

/**
 * The books on one list, as they should appear.
 * tab: 'library' | 'wishlist'; filter: 'all' | 'read' | 'unread' (bookcase only);
 * sort: 'added' (newest first) | 'title' | 'author' | 'series'.
 */
export function booksToShow(books, { tab, query = '', filter = 'all', sort = 'added' }) {
  const q = normalize(query);
  let list = books.filter((b) => b.list === tab);
  if (q) list = list.filter((b) => matches(b, q));
  if (tab === 'library' && filter !== 'all') list = list.filter((b) => (filter === 'read' ? b.read : !b.read));
  return [...list].sort(ORDER[sort] || ORDER.added);
}

/** Where a search finds books, in both lists whatever the filter; null when nothing is searched for. */
export function findInLists(books, query) {
  const q = normalize(query);
  if (!q) return null;
  const hits = books.filter((b) => matches(b, q));
  return { library: hits.filter((b) => b.list === 'library'), wishlist: hits.filter((b) => b.list === 'wishlist') };
}
