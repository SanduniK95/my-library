// Lending a book: who has it now. Only the name is kept, on the book (lentTo), and only while
// it's lent; when it's back, the name goes.

// The longest name for who has a book (firestore.rules allows the same).
export const LENT_TO_MAX = 60;

/** A name as it's saved: one line, spaces tidied, no longer than the limit. */
export const cleanName = (name) =>
  (typeof name === 'string' ? name : '').replace(/\s+/g, ' ').trim().slice(0, LENT_TO_MAX);

// Names you've lent to before, kept on this device so the panel can offer them again after the
// books are back. (Who has a book now comes from the books themselves, so it's on every device.)
const KEY = 'my-library:lent-to';
const MAX_NAMES = 8;

const remembered = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.map(cleanName).filter(Boolean) : [];
  } catch {
    return [];
  }
};

export function rememberName(name) {
  const n = cleanName(name);
  if (!n) return;
  const rest = remembered().filter((m) => m.toLowerCase() !== n.toLowerCase());
  try {
    localStorage.setItem(KEY, JSON.stringify([n, ...rest].slice(0, MAX_NAMES)));
  } catch {
    // Private browsing can refuse; the panel just offers fewer names.
  }
}

/** The names to offer: people who have one of your books now, then ones you've lent to before. */
export function lendNames(books) {
  const seen = new Set();
  const out = [];
  for (const n of [...books.map((b) => b.lentTo), ...remembered()].map(cleanName)) {
    if (n && !seen.has(n.toLowerCase())) {
      seen.add(n.toLowerCase());
      out.push(n);
    }
  }
  return out.slice(0, MAX_NAMES);
}
