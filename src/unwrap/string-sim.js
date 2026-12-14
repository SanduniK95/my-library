// The parcel's string, simulated: one cord, all the way round the parcel, tied in a bow.
//
// The cord is a line of points kept at fixed distances from their neighbours (and loosely from
// the ones two along, so it holds a curve a little, like real twine), pulled by gravity and kept
// out of the parcel, which is a solid box. It runs, in one piece:
//   tail A → knot → left loop → knot → up the front, over the top, down the back, under → knot →
//   across the front, round the right side, across the back, round the left side → knot →
//   right loop → knot → tail B
// "knot" is a ring the cord passes through. While tied, the first four passes are held in the
// ring; the last one lets the cord slide, so pulling tail B feeds the right loop through it and
// the loop shrinks. Once that loop is gone the knot gives (the ring lets go of everything) and
// the cord runs round the parcel along its own path and out through the knot towards your pull,
// the way a taut string does: every bit of it follows the bit in front. Only what's already out
// of the knot moves freely.
//
// Units are the parcel's own: x 0–100 across, y 0–150 down, z towards you, the front face at
// z = 0 and the back at z = -DEPTH. It's drawn from the front, so the cord behind the parcel
// isn't drawn.

const DEPTH = 8;
const R = 1.1; // the cord's radius: how far off a face it lies
const K = [62, 54]; // the knot
const SEG = 2.4; // spacing of the points
const STEP = 1 / 120;
const ITER = 24;
const GRAVITY = 220;
const FRICTION = 0.35; // on the paper, while tied
const FRICTION_LOOSE = 0.06; // once it's loose it slides easily

// --- The cord's path when tied, as segments in 3D ---
const v = (x, y, z) => [x, y, z];
const bez = (a, b, c, d, t) => a.map((_, i) => {
  const u = 1 - t;
  return u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i];
});
// Sample a piece (a line or a cubic) into points about SEG apart, not repeating its start.
function sample(out, from, piece) {
  const at = piece.length === 1 ? (t) => from.map((a, i) => a + (piece[0][i] - a) * t) : (t) => bez(from, piece[0], piece[1], piece[2], t);
  let len = 0;
  let prev = from;
  for (let i = 1; i <= 24; i++) {
    const p = at(i / 24);
    len += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
    prev = p;
  }
  const n = Math.max(1, Math.round(len / SEG));
  for (let i = 1; i <= n; i++) out.push(at(i / n));
  return out[out.length - 1];
}

function tiedPath() {
  const kn = (z) => v(K[0], K[1], z);
  const pts = [v(57.7, 64.8, 1.6)];
  const knots = []; // indices of the points where the cord passes through the knot
  let at = pts[0];
  const go = (...pieces) => pieces.forEach((p) => (at = sample(pts, at, p)));
  const knot = (z) => {
    go([kn(z)]);
    knots.push(pts.length - 1);
  };
  // tail A, into the knot
  go([v(59, 61, 1.6), v(60.6, 57.6, 1.6), kn(1.6)]);
  knots.push(pts.length - 1);
  // the left loop
  go([v(55.5, 45.4, 1.9), v(48, 46.4, 1.9), v(49, 51.8, 1.9)], [v(50, 57, 1.9), v(57.7, 56.2, 1.9), kn(1.6)]);
  knots.push(pts.length - 1);
  // round lengthwise: up the front, over the top, down the back, under, up to the knot. (The short
  // top length first: when the string runs out, the end passes through there quickly, and the long
  // bottom length stays joined to the knot until it's pulled through.)
  const f = R;
  const b = -DEPTH - R;
  go([v(62, 0, f)], [v(62, -R, 0)], [v(62, -R, -DEPTH)], [v(62, 0, b)], [v(62, 150, b)], [v(62, 150 + R, -DEPTH)], [v(62, 150 + R, 0)], [v(62, 150, f)]);
  knot(f);
  // round widthwise: right across the front, round the right side, across the back, round the left
  go([v(100, 54, f)], [v(100 + R, 54, 0)], [v(100 + R, 54, -DEPTH)], [v(100, 54, b)], [v(0, 54, b)], [v(-R, 54, -DEPTH)], [v(-R, 54, 0)], [v(0, 54, f)]);
  knot(f);
  // the right loop
  go([v(68.5, 45.4, 1.9), v(76, 46.4, 1.9), v(75, 51.8, 1.9)], [v(74, 57, 1.9), v(66.3, 56.2, 1.9), kn(1.6)]);
  knots.push(pts.length - 1);
  // tail B, the one you pull
  go([v(64, 58, 1.6), v(66, 61.5, 1.6), v(67.4, 64.3, 1.6)]);
  return { pts, knots };
}

// Is a point hidden behind the parcel, seen from the front?
const hidden = (x, y, z) => z < -0.6 && x > 0.5 && x < 99.5 && y > 0.5 && y < 149.5;

export function makeString(els) {
  const { pts, knots } = tiedPath();
  const n = pts.length;
  const pos = new Float32Array(n * 3);
  pts.forEach((p, i) => pos.set(p, i * 3));
  const prev = Float32Array.from(pos);
  const rest = new Float32Array(n - 1);
  const rest2 = new Float32Array(n - 2);
  const d = (a, b) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
  for (let i = 0; i < n - 1; i++) rest[i] = d(i, i + 1);
  for (let i = 0; i < n - 2; i++) rest2[i] = d(i, i + 2);
  // How far along the cord itself each point is. The twists are spaced by this, so they stay
  // put on the cord and move with it as it slides.
  const mat = new Float32Array(n);
  for (let i = 1; i < n; i++) mat[i] = mat[i - 1] + rest[i - 1];
  const TWIST = 2.6; // one twist every this far along the cord
  const SLANT = 0.85; // how far a twist leans along the cord, either side of its middle
  const held = new Set(knots.slice(0, 4)); // held in the knot while it's tied
  let slide = knots[4]; // where the last pass is, along the cord (fractional)
  const loopStart = knots[3];
  let tied = true;
  let released = false; // the knot has given
  let friction = FRICTION;
  const tail = n - 1;
  const grab = { on: false, x: 0, y: 0, z: 0 };

  // Once the knot gives: the path the cord runs along (where points 0..exit were), how far it has
  // run (fed), and the last point still on it (bound). Everything after that is out and free.
  let path = null;
  let along = null; // distance along the path of each of those points, when the knot gave
  let fed = 0;
  let bound = -1;
  let freeLen = 0; // length of the cord out of the knot, when the knot gave
  const startFeed = () => {
    const exit = Math.min(n - 2, Math.round(slide));
    path = pos.slice(0, (exit + 1) * 3);
    along = new Float32Array(exit + 1);
    for (let i = 1; i <= exit; i++) along[i] = along[i - 1] + d(i - 1, i);
    freeLen = 0;
    for (let i = exit; i < n - 1; i++) freeLen += rest[i];
    bound = exit;
  };
  const pinned = (i) => (tied && held.has(i)) || (grab.on && i === tail) || i <= bound;
  // Run the cord along: as far as your pull needs (it stays taut between the knot and your
  // finger), and at least `min` more.
  const feed = (min) => {
    const end = along.length - 1;
    const ex = path[end * 3] - grab.x;
    const ey = path[end * 3 + 1] - grab.y;
    const ez = path[end * 3 + 2] - grab.z;
    fed = Math.max(fed + min, Math.sqrt(ex * ex + ey * ey + ez * ez) - freeLen);
    let j = 0;
    let b = -1;
    for (let i = 0; i <= end; i++) {
      const u = along[i] + fed;
      if (u >= along[end]) break;
      while (j < end - 1 && along[j + 1] < u) j++;
      const t = (u - along[j]) / (along[j + 1] - along[j] || 1);
      const k = i * 3;
      const a = j * 3;
      // Keep where it was as its last position, so it leaves the knot moving.
      prev[k] = pos[k];
      prev[k + 1] = pos[k + 1];
      prev[k + 2] = pos[k + 2];
      pos[k] = path[a] + (path[a + 3] - path[a]) * t;
      pos[k + 1] = path[a + 1] + (path[a + 4] - path[a + 1]) * t;
      pos[k + 2] = path[a + 2] + (path[a + 5] - path[a + 2]) * t;
      b = i;
    }
    // What's just come out of the knot heads straight for your pull, as far as it has run.
    if (b < bound) {
      const e = end * 3;
      const dist = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
      for (let i = b + 1; i <= bound; i++) {
        const k = i * 3;
        const o = Math.min(along[i] + fed - along[end], dist);
        pos[k] = prev[k] = path[e] - (ex / dist) * o;
        pos[k + 1] = prev[k + 1] = path[e + 1] - (ey / dist) * o;
        pos[k + 2] = prev[k + 2] = path[e + 2] - (ez / dist) * o;
      }
    }
    bound = b;
  };

  // --- One step of the simulation ---
  const step = (dt) => {
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      if (pinned(i)) continue;
      const vx = (pos[k] - prev[k]) * 0.995;
      const vy = (pos[k + 1] - prev[k + 1]) * 0.995;
      const vz = (pos[k + 2] - prev[k + 2]) * 0.995;
      prev[k] = pos[k];
      prev[k + 1] = pos[k + 1];
      prev[k + 2] = pos[k + 2];
      pos[k] += vx;
      pos[k + 1] += vy + GRAVITY * dt * dt;
      pos[k + 2] += vz;
    }
    for (let it = 0; it < ITER; it++) {
      // Keep each point its distance from the next (and, loosely, the one after). Every other
      // pass works back from the tail, so a pull carries along the whole cord without stretching it.
      if (it % 2) for (let i = n - 2; i >= 0; i--) link(i, i + 1, rest[i], 1);
      else for (let i = 0; i < n - 1; i++) link(i, i + 1, rest[i], 1);
      for (let i = 0; i < n - 2; i += 2) link(i, i + 2, rest2[i], 0.12);
      if (tied) {
        // The held passes stay in the knot; the sliding one is pulled to it wherever it is.
        for (const i of held) pos.set([K[0], K[1], pos[i * 3 + 2]], i * 3);
        ring();
      }
      if (grab.on) pos.set([grab.x, grab.y, grab.z], tail * 3);
      for (let i = bound + 1; i < n; i++) box(i);
    }
    if (tied) {
      // The right loop has been pulled through: the knot gives.
      if (slide - loopStart < 1.5) {
        tied = false;
        friction = FRICTION_LOOSE;
        released = true;
        startFeed();
      }
    }
  };
  const link = (a, b, len, stiff) => {
    const ka = a * 3;
    const kb = b * 3;
    const wa = pinned(a) ? 0 : 1;
    const wb = pinned(b) ? 0 : 1;
    if (!wa && !wb) return;
    const dx = pos[kb] - pos[ka];
    const dy = pos[kb + 1] - pos[ka + 1];
    const dz = pos[kb + 2] - pos[ka + 2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    if (stiff < 1 && dist > len) return; // the long link only stops it folding up, never stretches
    const f = ((dist - len) / dist / (wa + wb)) * stiff;
    pos[ka] += dx * f * wa;
    pos[ka + 1] += dy * f * wa;
    pos[ka + 2] += dz * f * wa;
    pos[kb] -= dx * f * wb;
    pos[kb + 1] -= dy * f * wb;
    pos[kb + 2] -= dz * f * wb;
  };
  // The sliding pass: the point of the cord at `slide` is drawn into the knot, and `slide` moves
  // to wherever along the cord is now nearest the knot, so the cord runs through.
  const ring = () => {
    let best = slide;
    let bestD = Infinity;
    const lo = Math.max(loopStart, Math.floor(slide) - 3);
    const hi = Math.min(n - 2, Math.floor(slide) + 3);
    for (let j = lo; j <= hi; j++) {
      const k = j * 3;
      const ax = pos[k];
      const ay = pos[k + 1];
      const bx = pos[k + 3] - ax;
      const by = pos[k + 4] - ay;
      const t = Math.min(1, Math.max(0, ((K[0] - ax) * bx + (K[1] - ay) * by) / (bx * bx + by * by || 1)));
      const dd = (ax + bx * t - K[0]) ** 2 + (ay + by * t - K[1]) ** 2;
      if (dd < bestD) {
        bestD = dd;
        best = j + t;
      }
    }
    slide = best;
    const i = Math.floor(slide);
    const t = slide - i;
    const k = i * 3;
    const px = pos[k] + (pos[k + 3] - pos[k]) * t;
    const py = pos[k + 1] + (pos[k + 4] - pos[k + 1]) * t;
    const cx = K[0] - px;
    const cy = K[1] - py;
    if (!(grab.on && i === tail)) {
      pos[k] += cx * (1 - t);
      pos[k + 1] += cy * (1 - t);
    }
    if (!(grab.on && i + 1 === tail)) {
      pos[k + 3] += cx * t;
      pos[k + 4] += cy * t;
    }
  };
  // Out of the parcel: pushed off whichever face is nearest, with a little friction.
  const box = (i) => {
    const k = i * 3;
    const x = pos[k];
    const y = pos[k + 1];
    const z = pos[k + 2];
    if (x < -R || x > 100 + R || y < -R || y > 150 + R || z < -DEPTH - R || z > R) return;
    const pen = [x + R, 100 + R - x, y + R, 150 + R - y, z + DEPTH + R, R - z];
    let m = 0;
    for (let j = 1; j < 6; j++) if (pen[j] < pen[m]) m = j;
    const axis = m >> 1;
    const out = m % 2 === 0 ? -1 : 1;
    pos[k + axis] += out * pen[m];
    // Friction: along the face, it keeps only part of its speed; into the face, none.
    for (let a = 0; a < 3; a++) {
      const vel = pos[k + a] - prev[k + a];
      prev[k + a] = a === axis ? pos[k + a] : pos[k + a] - vel * (1 - friction);
    }
  };

  // Is all of it off the parcel (outside its outline, or well in front of it)?
  const clear = () => {
    if (released && bound >= 0) return false;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      if (pos[k + 2] < 6 && pos[k] > -3 && pos[k] < 103 && pos[k + 1] > -3 && pos[k + 1] < 153) return false;
    }
    return true;
  };

  // --- Drawing: the cord and its shadow, as SVG paths, leaving out what's behind the parcel ---
  const fmt = (x) => Math.round(x * 10) / 10;
  const draw = (opacity = 1) => {
    let line = '';
    let shade = '';
    let twists = '';
    let was = false; // the point before was drawn
    let gap = true;
    let shadeGap = true;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const x = pos[k];
      const y = pos[k + 1];
      const z = pos[k + 2];
      if (hidden(x, y, z)) {
        gap = shadeGap = true;
        was = false;
        continue;
      }
      // The twists between the point before and this one: short slanted strokes across the cord.
      if (was) {
        const k0 = k - 3;
        const dx = x - pos[k0];
        const dy = y - pos[k0 + 1];
        const len = Math.hypot(dx, dy);
        if (len > 0.05) {
          const tx = dx / len;
          const ty = dy / len;
          const m0 = mat[i - 1];
          const span = mat[i] - m0;
          for (let m = Math.ceil(m0 / TWIST) * TWIST; m < mat[i]; m += TWIST) {
            const t = (m - m0) / span;
            const cx = pos[k0] + dx * t;
            const cy = pos[k0 + 1] + dy * t;
            // Across the cord (its radius each way), leaning along it.
            const ax = -ty * R + tx * SLANT;
            const ay = tx * R + ty * SLANT;
            twists += `M${fmt(cx - ax)} ${fmt(cy - ay)}L${fmt(cx + ax)} ${fmt(cy + ay)}`;
          }
        }
      }
      was = true;
      line += `${gap ? 'M' : 'L'}${fmt(x)} ${fmt(y)}`;
      gap = false;
      // A shadow on the paper, only where the cord lies on it or just above (higher up, a real
      // shadow blurs away), so it always reads as the cord's own.
      if (z > -0.6 && z < R + 3 && x > -1 && x < 101 && y > -1 && y < 151) {
        const lift = Math.max(0, z - R);
        shade += `${shadeGap ? 'M' : 'L'}${fmt(x + 0.5 + lift * 0.3)} ${fmt(y + 1 + lift * 0.4)}`;
        shadeGap = false;
      } else shadeGap = true;
    }
    els.cord.setAttribute('d', line);
    els.twists.setAttribute('d', twists);
    els.shade.setAttribute('d', shade);
    els.svg.style.opacity = opacity;
    els.knot.style.opacity = tied ? 1 : 0;
  };
  draw();

  // --- Pulling ---
  let frame = 0;
  let stopped = false;
  let finish = null; // resolves the pull
  const pull = (pointer) =>
    new Promise((resolve) => {
      finish = resolve;
      const rect = els.svg.getBoundingClientRect();
      const toUnits = (dx, dy) => [(dx / rect.width) * 100, (dy / rect.height) * 150];
      const t0 = [pos[tail * 3], pos[tail * 3 + 1], pos[tail * 3 + 2]];
      Object.assign(grab, { on: true, x: t0[0], y: t0[1], z: t0[2] });
      let mode = pointer ? 'finger' : 'auto';
      let dir = [0.72, 0.6]; // the way it's pulled, if you just tap
      let speed = 420;
      let since = 0; // seconds since letting go
      let leaving = false; // when it started to fade
      let last = null;
      const start = pointer ? [pointer.clientX, pointer.clientY] : null;
      const id = pointer?.pointerId;
      const move = (e) => {
        if (e.pointerId !== id || mode !== 'finger') return;
        const [ux, uy] = toUnits(e.clientX - start[0], e.clientY - start[1]);
        const now = performance.now();
        const x = t0[0] + ux;
        const y = t0[1] + uy;
        if (last) {
          const ddt = (now - last.t) / 1000;
          if (ddt > 0.008) {
            const vx = (x - last.x) / ddt;
            const vy = (y - last.y) / ddt;
            const s = Math.hypot(vx, vy);
            if (s > 30) {
              dir = [vx / s, vy / s];
              speed = Math.min(600, Math.max(320, s));
            }
            last = { x, y, t: now };
          }
        } else last = { x, y, t: now };
        grab.x = x;
        grab.y = y;
        grab.z = R + 0.6 + Math.min(30, Math.hypot(ux, uy) * 0.25);
      };
      const up = (e) => {
        if (e.pointerId !== id) return;
        mode = 'auto';
        off();
      };
      const off = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      if (pointer) {
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
      }
      let prevT = performance.now();
      const tick = (now) => {
        if (stopped) return;
        const dt = Math.min(1 / 30, (now - prevT) / 1000);
        prevT = now;
        if (mode === 'auto') {
          since += dt;
          speed += 1100 * dt;
          grab.x += dir[0] * speed * dt;
          grab.y += dir[1] * speed * dt;
          grab.z = Math.min(60, grab.z + 160 * dt);
        }
        for (let s = 0; s < Math.round(dt / STEP); s++) {
          if (released) feed(mode === 'auto' ? speed * STEP : 0);
          step(STEP);
        }
        // Gone once it's clear of the parcel (or, as a safety net, after a couple of seconds):
        // then it fades away as it goes.
        if (mode === 'auto' && released && !leaving && (bound < 40 || clear() || since > 0.9)) leaving = since;
        const fade = leaving === false ? 0 : Math.min(1, (since - leaving) / 0.22);
        draw(1 - fade);
        if (fade >= 1) {
          off();
          finish?.();
          return;
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      skipNow = () => {
        off();
        stopped = true;
        cancelAnimationFrame(frame);
        draw(0);
        resolve();
      };
    });
  let skipNow = () => {};

  return {
    pull,
    skip: () => skipNow(),
    stop: () => {
      stopped = true;
      cancelAnimationFrame(frame);
    },
  };
}
