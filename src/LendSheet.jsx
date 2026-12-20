// Lending a book: a sheet that asks who's borrowing it, offering the names you've lent to before.
import { useEffect, useRef, useState } from 'react';
import { LENT_TO_MAX, cleanName } from './lending.js';
import Button from './ui/Button.jsx';
import Dialog, { DialogActions } from './ui/Dialog.jsx';
import './LendSheet.css';

/** names: people to offer (lending.js lendNames); onLend(name) is called with a tidied name. */
export default function LendSheet({ title, current = '', names, onLend, onClose }) {
  const [name, setName] = useState(current);
  const inputRef = useRef(null);
  const done = useRef(null); // what to do once our history entry has gone

  useEffect(() => {
    inputRef.current?.focus();
    // The phone's back button closes this sheet only, not the book's window underneath.
    history.pushState({ modal: true, lend: true }, '');
    const onPop = () => {
      if (history.state?.lend) return;
      (done.current ?? onClose)();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Closed here: take our history entry away first, then act, so the window below starts clean.
  const finish = (then) => {
    if (done.current) return;
    done.current = then;
    if (history.state?.lend) history.back();
    else then();
  };

  const picked = cleanName(name);
  const lend = (e) => {
    e.preventDefault();
    if (picked) finish(() => onLend(picked));
  };

  return (
    <Dialog className="sheet lend" aria-labelledby="lend-title" onClose={() => finish(onClose)}>
      <form className="sheet-body" onSubmit={lend}>
        <span className="sheet-handle" aria-hidden="true" />
        <h2 id="lend-title">Who’s borrowing {title || 'this book'}?</h2>
        <label className="lend-field">
          <span className="sr-only">Their name</span>
          <input
            ref={inputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="A name"
            maxLength={LENT_TO_MAX}
            autoComplete="off"
            enterKeyHint="done"
          />
        </label>
        {names.length > 0 && (
          <>
            <h3 className="lend-label" id="lend-names">You’ve lent books to</h3>
            <div className="lend-names" role="group" aria-labelledby="lend-names">
              {names.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={picked === n ? 'active' : ''}
                  aria-pressed={picked === n}
                  onClick={() => setName(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </>
        )}
        <p className="lend-note">A slip with their name sticks out of the book on your shelf until it’s back.</p>
        <DialogActions>
          <Button onClick={() => finish(onClose)}>Cancel</Button>
          <Button kind="primary" type="submit" disabled={!picked}>
            Lend
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
