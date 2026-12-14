// Unwrap style "three.js": the paper is a lit three.js scene over the real book, with shadows
// on the book and paper that's simulated once it lets go (src/unwrap/three-scene.js). three.js
// is downloaded only when this style is used; until it's there, plain paper stands in.
import { useEffect, useRef, useState } from 'react';
import { Book, Ribbon, UNTIE as RIBBON_UNTIE, FADE_UNTIE as RIBBON_FADE } from './classic.jsx';
import './three.css';

const DIALS = ['peel', 'drop', 'curl-l', 'curl-r', 'fall-l', 'fall-r']; // as in three-scene.js

export function Paper({ book, open }) {
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stop = null;
    let cancelled = false;
    import('./three-scene.js')
      .then(({ startScene }) => {
        if (cancelled) return;
        stop = startScene(canvas.current, canvas.current.parentElement);
        if (stop) setReady(true);
      })
      .catch((err) => console.warn('three.js unwrap:', err));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return (
    <>
      <Book book={book} open={open} />
      <canvas ref={canvas} className={`t3-canvas ${ready ? 'ready' : ''}`} aria-hidden="true" />
      {!ready && <div className="t3-fallback" aria-hidden="true" />}
      <div className="t3-dials" aria-hidden="true">
        {DIALS.map((d) => (
          <span key={d} className={`t3-dial ${d}`} />
        ))}
      </div>
      <Ribbon />
    </>
  );
}

export const UNTIE = RIBBON_UNTIE;
export const FADE_UNTIE = RIBBON_FADE;

const RIP = { duration: 0.9, at: 0, times: [0, 0.25, 0.42, 1], ease: 'easeInOut' }; // a catch near the top, then the rest
export const REVEAL_MS = 1550;
export const TEAR = [
  ['.t3-dial.peel', { opacity: [0, 0.17, 0.17, 1] }, RIP],
  ['.t3-dial.drop', { opacity: 1 }, { duration: 0.55, at: 0.85, ease: 'linear' }],
  ['.t3-dial.curl-l', { opacity: 1 }, { duration: 0.45, at: 0.95, ease: 'easeInOut' }],
  ['.t3-dial.curl-r', { opacity: 1 }, { duration: 0.45, at: 1.0, ease: 'easeInOut' }],
  // The fall dials are the simulation's clock: it runs as they turn.
  ['.t3-dial.fall-l', { opacity: 1 }, { duration: 0.8, at: 1.3, ease: 'linear' }],
  ['.t3-dial.fall-r', { opacity: 1 }, { duration: 0.8, at: 1.36, ease: 'linear' }],
  ['.t3-fallback', { opacity: 0 }, { duration: 0.6, at: 0.3 }],
  ['.blind-gleam', { x: ['-130%', '130%'] }, { duration: 0.7, at: 1.45, ease: 'easeInOut' }],
  ['.blind-book', { scale: [1, 1.05, 1] }, { duration: 0.5, at: 1.55, ease: 'easeOut' }],
];
export const FADE_TEAR = '.t3-canvas, .t3-fallback, .blind-hint';
