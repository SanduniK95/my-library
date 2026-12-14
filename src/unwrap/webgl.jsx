// Unwrap style "WebGL peel": the paper is drawn with WebGL (src/unwrap/peel-gl.js), so it truly
// bends and catches the light. The strip rolls up from the top like a carpet, the halves curl back
// from the tear and fall away fluttering. The book, ribbon and bow are the same as today's.
import { useEffect, useRef, useState } from 'react';
import { Book, Ribbon, UNTIE as RIBBON_UNTIE, FADE_UNTIE as RIBBON_FADE } from './classic.jsx';
import { DIAL_NAMES, startPeel } from './peel-gl.js';
import './webgl.css';

export function Paper({ book, open }) {
  const canvas = useRef(null);
  const [failed, setFailed] = useState(false); // no WebGL: plain paper that fades instead

  useEffect(() => {
    const stop = startPeel(canvas.current);
    if (!stop) setFailed(true);
    return stop || undefined;
  }, []);

  return (
    <>
      <Book book={book} open={open} />
      <canvas ref={canvas} className="glp-canvas" aria-hidden="true" />
      {failed && <div className="glp-fallback" aria-hidden="true" />}
      <div className="glp-dials" aria-hidden="true">
        {DIAL_NAMES.map((d) => (
          <span key={d} className={`glp-dial ${d}`} />
        ))}
      </div>
      <Ribbon />
    </>
  );
}

export const UNTIE = RIBBON_UNTIE;
export const FADE_UNTIE = RIBBON_FADE;

// Each dial runs 0 → 1, and the paper follows it (see peel-gl.js).
const RIP = { duration: 0.9, at: 0, times: [0, 0.25, 0.42, 1], ease: 'easeInOut' }; // a catch near the top, then the rest
export const REVEAL_MS = 1500;
export const TEAR = [
  ['.glp-dial.peel', { opacity: [0, 0.17, 0.17, 1] }, RIP],
  ['.glp-dial.drop', { opacity: 1 }, { duration: 0.55, at: 0.85, ease: 'linear' }],
  ['.glp-dial.curl-l', { opacity: 1 }, { duration: 0.45, at: 0.95, ease: 'easeInOut' }],
  ['.glp-dial.curl-r', { opacity: 1 }, { duration: 0.45, at: 1.0, ease: 'easeInOut' }],
  ['.glp-dial.fall-l', { opacity: 1 }, { duration: 0.65, at: 1.3, ease: 'linear' }],
  ['.glp-dial.fall-r', { opacity: 1 }, { duration: 0.65, at: 1.36, ease: 'linear' }],
  ['.glp-fallback', { opacity: 0 }, { duration: 0.6, at: 0.3 }],
  ['.blind-gleam', { x: ['-130%', '130%'] }, { duration: 0.7, at: 1.4, ease: 'easeInOut' }],
  ['.blind-book', { scale: [1, 1.05, 1] }, { duration: 0.5, at: 1.5, ease: 'easeOut' }],
];
export const FADE_TEAR = '.glp-canvas, .glp-fallback, .blind-hint';
