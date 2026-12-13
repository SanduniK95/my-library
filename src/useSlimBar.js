import { useCallback, useEffect, useState } from 'react';

// Whether to show the slim bar at the top: only once the header has scrolled out
// of view, and then on wide screens always, elsewhere only while scrolling up.
export default function useSlimBar(headerRef) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    let last = window.scrollY;
    let up = false;
    let queued = false;

    const update = () => {
      queued = false;
      const y = window.scrollY;
      const header = headerRef.current;
      const past = !!header && y > header.offsetTop + header.offsetHeight;
      // Ignore tiny movements, so a slight wobble of the finger doesn't flip it.
      if (Math.abs(y - last) > 6) {
        up = y < last;
        last = y;
      }
      setShow(past && (wide.matches || up));
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    wide.addEventListener('change', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      wide.removeEventListener('change', onScroll);
    };
  }, [headerRef]);

  const hide = useCallback(() => setShow(false), []);
  return [show, hide];
}
