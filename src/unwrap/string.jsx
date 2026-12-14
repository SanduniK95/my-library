// The string round the parcel, shared by every unwrap style: one simulated cord, tied in a bow
// (src/unwrap/string-sim.js). Pulling the ribbon pulls its tail: it follows your finger while
// you drag, and keeps going on its own when you let go (or if you just tap).
//
// The blind-date screen finds the simulation on the drawing (cordIn) to start the pull.
import { useEffect, useId, useRef } from 'react';
import { makeString } from './string-sim.js';

export const cordIn = (parcel) => parcel?.querySelector('.blind-string')?.cord ?? null;

export function Ribbon() {
  const id = `cord${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const svg = useRef(null);
  const cord = useRef(null);
  const shade = useRef(null);
  const knot = useRef(null);

  useEffect(() => {
    const sim = makeString({ svg: svg.current, cord: cord.current, shade: shade.current, knot: knot.current });
    svg.current.cord = sim;
    return () => sim.stop();
  }, []);

  return (
    <>
      <svg ref={svg} className="blind-string" viewBox="0 0 100 150" aria-hidden="true">
        <defs>
          {/* Twisted cord: pale with darker diagonal twists. */}
          <pattern id={id} width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
            <rect width="2.6" height="2.6" fill="#efe2c4" />
            <rect width="1" height="2.6" fill="#d6bf92" />
          </pattern>
        </defs>
        <path ref={shade} className="str-shade" />
        <path ref={cord} className="str-cord" stroke={`url(#${id})`} />
        <circle ref={knot} className="str-knot" cx="62" cy="54" r="2.2" />
      </svg>
      <p className="blind-readme" aria-hidden="true">Read me?</p>
    </>
  );
}

// What else happens as the string comes off (the string itself is simulated, not in here).
export const UNTIE = [['.blind-readme, .blind-hint', { opacity: 0 }, { duration: 0.2, at: 0 }]];
export const FADE_UNTIE = '.blind-string, .blind-readme, .blind-hint';
