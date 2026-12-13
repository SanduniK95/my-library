// Drawn cover colours for books without an uploaded image: [background, text].
const PALETTE = [
  ['#e7dcc7', '#2d2a24'],
  ['#8c2f39', '#fbe9eb'],
  ['#f2b84b', '#3b2605'],
  ['#2f4f3e', '#e8f3ec'],
  ['#efe7da', '#5a1e28'],
  ['#c43b2f', '#fff1ee'],
  ['#1e3a5f', '#e6eef8'],
  ['#d97706', '#fff7ed'],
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
  // Slightly different heights make the shelf feel real.
  const ratio = 1.4 + ((h >> 4) % 12) / 100;
  return { bg, fg, ratio };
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
      <span className="cover-title">{book.title || 'Untitled'}</span>
      <span className="cover-author">{book.author}</span>
    </div>
  );
}

export default function Book({ book, onOpen, onToggleRead, showBookmark }) {
  const { ratio } = coverLook(book);
  const label =
    `${book.title}${book.author ? ` by ${book.author}` : ''}` +
    (book.series ? `, ${book.series}${book.seriesNumber ? ` #${book.seriesNumber}` : ''}` : '');
  return (
    <div className="book" style={{ '--r': ratio }}>
      <button type="button" className="book-face" onClick={() => onOpen(book)} aria-label={`Open ${label}`}>
        <Cover book={book} />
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
