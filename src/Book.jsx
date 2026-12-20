import './Book.css';
// Drawn cover colours for books without an uploaded image: [background, text]. Each pair is
// readable for small text (contrast of at least 4.5 to 1); Book.test.js checks it.
export const PALETTE = [
  ['#e7dcc7', '#2d2a24'],
  ['#8c2f39', '#fbe9eb'],
  ['#f2b84b', '#3b2605'],
  ['#2f4f3e', '#e8f3ec'],
  ['#efe7da', '#5a1e28'],
  ['#c43b2f', '#fff1ee'],
  ['#1e3a5f', '#e6eef8'],
  ['#b45309', '#fff7ed'],
  ['#e9d5b5', '#5a3d14'],
  ['#3b3b44', '#f1f1f4'],
  ['#f5f0e6', '#0f766e'],
  ['#3f2a56', '#f3e8ff'],
  ['#0f766e', '#f0fdfa'],
];

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function coverLook(book) {
  const h = hash(book.id || book.title);
  const [bg, fg] = PALETTE[h % PALETTE.length];
  return { bg, fg };
}

export function Cover({ book, className = '' }) {
  const { bg, fg } = coverLook(book);
  if (book.cover) {
    return (
      <div className={`cover ${className}`}>
        <img src={book.cover} alt="" />
      </div>
    );
  }
  return (
    <div className={`cover drawn ${className}`} style={{ background: bg, color: fg }}>
      <span className="cover-title">{book.title || 'Untitled'}</span>{' '}
      <span className="cover-author">{book.author}</span>
    </div>
  );
}

export default function Book({ book, onOpen, onToggleRead, showBookmark }) {
  // What a screen reader says for the book is what's written on its cover (so it's also what you'd
  // say to voice control), then the series. A cover that's a picture has no words on it, so the
  // title and author are said instead.
  const series = book.series ? `, ${book.series}${book.seriesNumber ? ` #${book.seriesNumber}` : ''}` : '';
  // A lent book says who has it: the slip's handwriting isn't read out (only bookcase books are lent).
  const lentTo = showBookmark && book.lentTo;
  const lent = lentTo ? ` (lent to ${lentTo})` : '';
  const unseen = ((book.cover ? `${book.title || 'Untitled'}${book.author ? `, ${book.author}` : ''}` : '') + series + lent).trim();
  return (
    <div className="book">
      <button type="button" className="book-face" onClick={() => onOpen(book)}>
        {/* Lent out: a slip of paper with their name, tucked in so it sticks out of the top. */}
        {lentTo && (
          <span className="lent-slip" aria-hidden="true">
            <span className="lent-name">{lentTo}</span>
          </span>
        )}
        <Cover book={book} />
        {unseen && <span className="sr-only">{unseen}</span>}
      </button>
      {showBookmark && (
        <button
          type="button"
          className={`bookmark ${book.read ? 'is-read' : ''}`}
          aria-pressed={book.read}
          aria-label={book.read ? `${book.title}: read. Mark as not read` : `${book.title}: not read. Mark as read`}
          title={book.read ? 'Read — click to mark as not read' : 'Mark as read'}
          onClick={() => onToggleRead(book)}
        >
          <span className="ribbon" />
        </button>
      )}
    </div>
  );
}
