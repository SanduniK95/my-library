import { useEffect, useRef, useState } from 'react';

// App-styled replacement for window.confirm / window.alert.
//   if (await ask({ title, message, confirmLabel, danger })) …   → true when confirmed
//   await tell({ title, message })                                → a message with just OK
// <ConfirmHost /> is rendered once, in App.

let show = null;
let nextId = 0;

export function ask({ title, message, confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    if (!show) return resolve(window.confirm(message ? `${title}\n\n${message}` : title));
    show({ title, message, confirmLabel, cancelLabel, danger, resolve });
  });
}

export function tell({ title, message, confirmLabel = 'OK' }) {
  return new Promise((resolve) => {
    if (!show) {
      window.alert(message ? `${title}\n\n${message}` : title);
      return resolve();
    }
    show({ title, message, confirmLabel, cancelLabel: null, resolve: () => resolve() });
  });
}

export function ConfirmHost() {
  const [req, setReq] = useState(null);

  useEffect(() => {
    show = (next) =>
      setReq((prev) => {
        prev?.resolve(false); // a newer question replaces one still open
        return { ...next, id: ++nextId };
      });
    return () => {
      show = null;
    };
  }, []);

  if (!req) return null;
  return (
    <ConfirmDialog
      key={req.id}
      req={req}
      onDone={(answer) => {
        req.resolve(answer);
        setReq((cur) => (cur?.id === req.id ? null : cur));
      }}
    />
  );
}

function ConfirmDialog({ req, onDone }) {
  const ref = useRef(null);
  const cancelRef = useRef(null);
  const okRef = useRef(null);
  const pushed = useRef(false);
  const answer = useRef(null); // set while we wait for our history entry to go

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
    // Destructive questions start on Cancel, so a stray Enter doesn't remove anything.
    (req.danger && cancelRef.current ? cancelRef.current : okRef.current)?.focus();

    // Phone back button cancels this window only, not the one underneath it.
    if (!pushed.current) {
      history.pushState({ modal: true, confirm: true }, '');
      pushed.current = true;
    }
    const onPop = () => {
      if (history.state?.confirm) return;
      onDone(answer.current ?? false); // the back button counts as Cancel
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Closed with a button, Escape or a tap outside: take our history entry away first,
  // then answer, so whatever happens next (like closing the window below) starts clean.
  const finish = (value) => {
    if (answer.current !== null) return;
    answer.current = value;
    if (history.state?.confirm) history.back();
    else onDone(value);
  };

  const titleId = 'confirm-title';
  const textId = 'confirm-text';
  return (
    <dialog
      ref={ref}
      className="dialog confirm"
      role={req.cancelLabel ? 'alertdialog' : 'dialog'}
      aria-labelledby={titleId}
      aria-describedby={req.message ? textId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        finish(false);
      }}
      onClick={(e) => e.target === ref.current && finish(false)}
    >
      <div className="dialog-body">
        <h2 id={titleId}>{req.title}</h2>
        {req.message && <p id={textId} className="confirm-text">{req.message}</p>}
        <div className="dialog-actions">
          <span className="spacer" />
          {req.cancelLabel && (
            <button ref={cancelRef} type="button" className="ghost" onClick={() => finish(false)}>
              {req.cancelLabel}
            </button>
          )}
          <button ref={okRef} type="button" className={req.danger ? 'primary destructive' : 'primary'} onClick={() => finish(true)}>
            {req.confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
