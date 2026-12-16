// The "Pick my next read" buttons, which open the blind date (BlindDate.jsx): one in the toolbar
// on bigger screens, and one floating above the Scan / Add bar on phones, with a one-time tip.
import { useState } from 'react';

const Dice = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <g fill="currentColor" stroke="none">
      <circle cx="8.5" cy="8.5" r="1.3" />
      <circle cx="15.5" cy="8.5" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="8.5" cy="15.5" r="1.3" />
      <circle cx="15.5" cy="15.5" r="1.3" />
    </g>
  </svg>
);

export const PickButton = ({ onClick }) => (
  <button type="button" className="pick-button" onClick={onClick}>
    <Dice />
    Pick my next read
  </button>
);

export const PickFloating = ({ onClick, tip, onHideTip }) => (
  <div className="pick-fab-wrap">
    {tip && (
      <button type="button" className="pick-tip" onClick={onHideTip} aria-label="Dismiss tip: Finished a book? Let the shelf pick your next one.">
        Finished a book? Let the shelf pick your next one.
      </button>
    )}
    <button type="button" className="pick-fab" onClick={onClick}>
      <Dice />
      Pick my next read
    </button>
  </div>
);

/** Whether to show the tip, and a way to hide it for good. */
export function usePickTip() {
  const [tip, setTip] = useState(() => {
    try {
      return !localStorage.getItem('pickTipSeen');
    } catch {
      return false;
    }
  });
  const hideTip = () => {
    setTip(false);
    try {
      localStorage.setItem('pickTipSeen', '1');
    } catch {
      /* private mode: the tip just shows again next time */
    }
  };
  return [tip, hideTip];
}
