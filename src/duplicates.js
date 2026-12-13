// Finding a book you already have: same ISBN, or same title and author.
// Accents, capitals, punctuation and spacing are ignored, and a subtitle after
// ":" doesn't count, so "The Hobbit" matches "The Hobbit: or There and Back Again".

const plain = (s) =>
  (s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const titleKey = (t) => plain((t || '').split(/[:(]/)[0]).replace(/^(the|a|an) /, '');

// "J.R.R. Tolkien", "J. R. R. Tolkien" and "Tolkien" all count as the same author.
function sameAuthor(a, b) {
  const pa = plain(a);
  const pb = plain(b);
  if (!pa || !pb) return true; // one side unknown: let the title decide
  if (pa.replace(/ /g, '') === pb.replace(/ /g, '')) return true;
  const lastA = pa.split(' ').pop();
  const lastB = pb.split(' ').pop();
  return lastA.length > 1 && lastA === lastB;
}

/**
 * Returns { book, sameEdition } for the first book that looks like the draft, or null.
 * sameEdition is true when the ISBNs match, false when both have different ISBNs,
 * and null when that can't be told.
 */
export function findDuplicate(books, draft, excludeId) {
  const isbn = (draft.isbn || '').trim();
  const tk = titleKey(draft.title);
  for (const b of books) {
    if (excludeId && b.id === excludeId) continue;
    if (isbn && b.isbn && b.isbn === isbn) return { book: b, sameEdition: true };
  }
  if (!tk) return null;
  for (const b of books) {
    if (excludeId && b.id === excludeId) continue;
    if (titleKey(b.title) === tk && sameAuthor(b.author, draft.author)) {
      const sameEdition = isbn && b.isbn ? false : null;
      return { book: b, sameEdition };
    }
  }
  return null;
}
