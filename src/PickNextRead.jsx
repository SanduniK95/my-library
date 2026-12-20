// The "Pick my next read" buttons, which open the blind date (BlindDate.jsx): one in the toolbar
// on bigger screens, and one floating above the Scan / Add bar on phones, with a one-time tip.
import { useState } from 'react';
import { DiceIcon } from './ui/icons.jsx';
import './PickNextRead.css';

export const PickButton = ({ onClick }) => (
  <button type="button" className="pick-button" onClick={onClick}>
    <DiceIcon />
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
      <DiceIcon />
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
