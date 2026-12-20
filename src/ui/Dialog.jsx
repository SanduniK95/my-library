// Every pop-up window in the app. It's open for as long as it's rendered; onClose is called when
// you press Escape or tap outside it. (The phone's back button is handled in App.jsx, and in
// Confirm.jsx for its own window.)
import { useLayoutEffect, useRef } from 'react';
import './Dialog.css';

/** className adds to "dialog"; anything else (aria-labelledby, role…) goes on the <dialog>. */
export default function Dialog({ className = '', onClose, children, ...rest }) {
  const ref = useRef(null);
  const pressedOutside = useRef(false);

  // A layout effect, so the window is closed before it's taken off the page: that's what lets the
  // browser put the focus back on the button that opened it.
  useLayoutEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);

  return (
    <dialog
      {...rest}
      ref={ref}
      className={`dialog ${className}`.trim()}
      // Only the window's own "cancel" (Escape): backing out of a file picker inside it sends one too.
      onCancel={(e) => e.target === e.currentTarget && onClose()}
      // A tap outside has to start there: selecting text and letting go past the edge doesn't count.
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => e.target === e.currentTarget && pressedOutside.current && onClose()}
    >
      {children}
    </dialog>
  );
}

/** The buttons along the bottom of a window: `left` on the left, the rest on the right. */
export const DialogActions = ({ left, className = '', children }) => (
  <div className={`dialog-actions ${className}`.trim()}>
    {left}
    <span className="spacer" />
    {children}
  </div>
);
