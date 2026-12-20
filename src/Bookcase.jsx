// The shelves, or what to say when there's nothing on them.
import Book from './Book.jsx';
import './Bookcase.css';

/** total: how many books are on this list before searching and filtering. */
export default function Bookcase({ books, total, loaded, searching, query, isLibrary, onOpen, onToggleRead, onAdd }) {
  const empty = loaded && books.length === 0;
  return (
    // While searching, no empty shelves: the answer above (SearchAnswer.jsx) says where the book is.
    <main className="bookcase" hidden={searching && empty}>
      <div className="shelves">
        {books.map((book) => (
          <Book key={book.id} book={book} showBookmark={isLibrary} onOpen={onOpen} onToggleRead={onToggleRead} />
        ))}
      </div>
      {empty && !searching && (
        <div className="empty">
          {total === 0 ? (
            <>
              <p>{isLibrary ? 'Your shelves are empty.' : 'Nothing on your wishlist yet.'}</p>
              <button type="button" className="add" onClick={onAdd}>
                + Add your first {isLibrary ? 'book' : 'wish'}
              </button>
            </>
          ) : (
            <p>No books match{query ? ` “${query}”` : ' this filter'}.</p>
          )}
        </div>
      )}
    </main>
  );
}
