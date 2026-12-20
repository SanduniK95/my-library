// Saving your library to a file, and reading it back.
import { newId } from './newId.js';
import { cleanName } from './lending.js';

export const makeBackup = (books) => JSON.stringify({ app: 'my-library', version: 1, books }, null, 2);

export function downloadBackup(books) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([makeBackup(books)], { type: 'application/json' }));
  a.download = `my-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

const text = (value) => (typeof value === 'string' ? value : '');

// The blind-date clues, kept only when they're whole and within what the online library accepts
// (firestore.rules): one refused book would stop the others with it.
const cluesOf = ({ clues, cluesFor }) =>
  Array.isArray(clues) && clues.length > 0 && clues.length <= 6 && clues.every((c) => typeof c === 'string') &&
  typeof cluesFor === 'string' && cluesFor.length <= 1100
    ? { clues, cluesFor }
    : {};

// A new field on books must be added here too, or restoring a backup loses it (backup.test.js checks).
const restoreBook = (b) => ({
  id: typeof b.id === 'string' ? b.id : newId(),
  title: b.title.trim(),
  author: text(b.author).trim(),
  series: text(b.series).trim().slice(0, 200),
  seriesNumber: text(b.seriesNumber).trim().slice(0, 10),
  cover: text(b.cover),
  isbn: text(b.isbn),
  read: !!b.read,
  ...(cleanName(b.lentTo) ? { lentTo: cleanName(b.lentTo) } : {}),
  list: b.list === 'wishlist' ? 'wishlist' : 'library',
  addedAt: Number(b.addedAt) || Date.now(),
  ...cluesOf(b),
});

/** The books in a backup file's text. Throws an Error with a message to show when there are none. */
export function readBackup(contents) {
  let data;
  try {
    data = JSON.parse(contents);
  } catch {
    throw new Error('That file isn’t a My Library backup.');
  }
  const incoming = Array.isArray(data) ? data : data?.books;
  if (!Array.isArray(incoming)) throw new Error('No books found in that file.');
  const books = incoming.filter((b) => b && typeof b.title === 'string' && b.title.trim()).map(restoreBook);
  if (!books.length) throw new Error('There are no books in that file.');
  return books;
}
