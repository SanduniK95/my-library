// "Import from CSV": pick a file, see what will be added and what is skipped,
// choose where the books go, then add them all at once.

import { useMemo, useRef, useState } from 'react';
import { readBooksCsv } from './csv.js';
import { findDuplicate } from './duplicates.js';
import Button from './ui/Button.jsx';
import Dialog, { DialogActions } from './ui/Dialog.jsx';
import Segmented, { ReadChoice } from './ui/Segmented.jsx';
import './ImportDialog.css';

const LIST_NAME = { library: 'bookcase', wishlist: 'wishlist' };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function ImportDialog({ books, defaultList, onClose, onImport }) {
  const fileRef = useRef(null);
  const [file, setFile] = useState(null); // { name, result } once read
  const [error, setError] = useState('');
  const [list, setList] = useState(defaultList === 'wishlist' ? 'wishlist' : 'library');
  const [read, setRead] = useState(false);
  const [showSkipped, setShowSkipped] = useState(false);

  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setError('');
    try {
      const result = readBooksCsv(await f.text());
      if (!result.books.length) {
        setFile(null);
        setError(`No books found in “${f.name}”. The file needs a column of titles, and ideally one of authors.`);
        return;
      }
      setFile({ name: f.name, result });
      setShowSkipped(false);
    } catch {
      setFile(null);
      setError(`Couldn’t read “${f.name}”. Save it from your spreadsheet as CSV and try again.`);
    }
  };

  // Split the file into books to add and books to skip (already yours, or listed twice).
  const plan = useMemo(() => {
    if (!file) return null;
    const add = [];
    const skipped = [];
    for (const b of file.result.books) {
      const have = findDuplicate(books, b);
      if (have) {
        skipped.push({ ...b, why: `Already on your ${LIST_NAME[have.book.list] || 'bookcase'}` });
        continue;
      }
      const again = findDuplicate(add, b);
      if (again) {
        skipped.push({ ...b, why: `Listed twice in the file (row ${again.book.row})` });
        continue;
      }
      add.push(b);
    }
    return { add, skipped };
  }, [file, books]);

  const submit = (e) => {
    e.preventDefault();
    if (!plan?.add.length) return;
    onImport(
      plan.add.map(({ title, author, series, seriesNumber }) => ({ title, author, series, seriesNumber })),
      { list, read: list === 'library' && read }
    );
  };

  return (
    <Dialog className="import" aria-labelledby="import-title" onClose={onClose}>
      <form className="dialog-body" onSubmit={submit}>
        <div className="dialog-scroll">
          <h2 id="import-title">Import from CSV</h2>

          {!file && (
            <>
              <p className="import-hint">
                Choose a CSV file with a <strong>Title</strong> column and an <strong>Author</strong> column. You can save
                one from Excel or Google Sheets (File → Download → CSV). Without headings, the first column is used as
                the title and the second as the author.
              </p>
              <p className="import-hint">Books you already have are skipped. Nothing is added until you confirm.</p>
            </>
          )}

          <div className="import-file">
            <Button kind={file ? 'ghost' : 'primary'} onClick={() => fileRef.current?.click()}>
              {file ? 'Choose another file' : 'Choose CSV file'}
            </Button>
            {file && <span className="import-name">{file.name}</span>}
            <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain,.tsv,.txt" hidden onChange={pick} />
          </div>

          {error && <p className="notice warn" role="alert">{error}</p>}

          {plan && (
            <>
              <p className="import-summary" role="status">
                Found {plural(file.result.books.length, 'book')}.{' '}
                {plan.add.length ? <strong>{plan.add.length} to add</strong> : <strong>Nothing new to add</strong>}
                {plan.skipped.length > 0 && <>, {plan.skipped.length} skipped</>}
                {file.result.blank > 0 && <>, {plural(file.result.blank, 'row')} without a title left out</>}.
              </p>
              {!file.result.hasHeader && (
                <p className="notice">No headings found, so the first column is read as the title and the second as the author.</p>
              )}

              {plan.add.length > 0 && (
                <>
                  <div className="import-options">
                    <div className="import-option">
                      <span className="label">Add to</span>
                      <Segmented
                        label="Add to"
                        options={[
                          ['library', 'Bookcase'],
                          ['wishlist', 'Wishlist'],
                        ]}
                        value={list}
                        onChange={setList}
                      />
                    </div>
                    {list === 'library' && (
                      <div className="import-option">
                        <span className="label">Mark as</span>
                        <ReadChoice read={read} onChange={setRead} />
                      </div>
                    )}
                  </div>

                  <ol className="import-list" aria-label="Books to add">
                    {plan.add.map((b) => (
                      <li key={b.row}>
                        <span className="import-title">{b.title}</span>
                        {b.author ? <span className="import-author">{b.author}</span> : <span className="import-author none">No author</span>}
                        {b.series && <span className="import-author">{b.series}{b.seriesNumber ? ` #${b.seriesNumber}` : ''}</span>}
                      </li>
                    ))}
                  </ol>
                </>
              )}

              {plan.skipped.length > 0 && (
                <div className="import-skipped">
                  <Button kind="link" aria-expanded={showSkipped} onClick={() => setShowSkipped((s) => !s)}>
                    {showSkipped ? 'Hide' : 'Show'} the {plural(plan.skipped.length, 'skipped book')}
                  </Button>
                  {showSkipped && (
                    <ul className="import-list skipped" aria-label="Skipped books">
                      {plan.skipped.map((b) => (
                        <li key={b.row}>
                          <span className="import-title">{b.title}</span>
                          <span className="import-author">{b.author || 'No author'} · {b.why}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          {plan && plan.add.length > 0 && (
            <Button kind="primary" type="submit">
              Add {plural(plan.add.length, 'book')}
            </Button>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
}
