// The three.js scene for the "three.js" unwrap style. Loaded only when that style is used.
//
// The book stays on the page (its real cover, crisp); three.js draws the paper over it:
//   - lit paper with grain and crinkles (a bump map), kraft outside, paler inside;
//   - real shadows: the rolling strip and the curling halves shade the book and the paper below;
//   - once a half lets go, it's simulated: a sheet of points held together like paper, pulled by
//     gravity and pushed by the air, so it tumbles and flutters on its own way down.
//
// Motion drives it, as with the WebGL peel: the style's TEAR sequence turns hidden "dials"
// (opacity 0 → 1) and every frame this reads them. Falling runs on the dial's clock too, so
// skipping (Motion speeding up) speeds the fall up.
//
// World units: the parcel is 1 wide, centred on 0, y up, lying in the plane z = 0; the camera
// is 3.2 in front of it.
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  FrontSide,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShadowMaterial,
  WebGLRenderer,
} from 'three';

export const DIALS = ['peel', 'drop', 'curl-l', 'curl-r', 'fall-l', 'fall-r'];
const D = 3.2; // camera distance
const FALL_SECONDS = 0.8; // simulated time for a whole fall dial

// --- Noise, for the tear lines and the paper's look ---
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * ux;
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * ux;
  return a + (b - a) * uy;
};
// How far a tear line wanders from the middle: the half and the strip share it, so they fit.
const rag = (y, k) => 0.014 + 0.013 * noise(y * 30, k) + 0.007 * noise(y * 95, k + 3);
const tearL = (y) => -0.09 - rag(y, 1);
const tearR = (y) => 0.09 + rag(y, 9);

function paperTexture(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [r, g, b] = paint(x, y);
      const i = (y * size + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

// Kraft: grain, faint blotches and the odd dark fleck. (Tiles seamlessly enough at this scale.)
const kraftMap = () => {
  const t = paperTexture(256, (x, y) => {
    let v = (0.9 + 0.16 * (0.6 * noise(x / 3.5, y / 3.5) + 0.4 * Math.random())) * (0.95 + 0.1 * noise(x / 40, y / 40));
    if (Math.random() < 0.006) v *= 0.7;
    return [185 * v, 139 * v, 90 * v];
  });
  t.colorSpace = SRGBColorSpace;
  return t;
};
const insideMap = () => {
  const t = paperTexture(256, (x, y) => {
    const v = 0.96 + 0.07 * (0.6 * noise(x / 3.5, y / 3.5) + 0.4 * Math.random());
    return [219 * v, 196 * v, 156 * v];
  });
  t.colorSpace = SRGBColorSpace;
  return t;
};
// Crinkles: soft ridges where the paper was creased round the book, plus fine tooth.
const crinkleMap = () =>
  paperTexture(256, (x, y) => {
    const ridge = 1 - Math.abs(noise(x / 26, y / 26) * 2 - 1);
    const v = 255 * (0.55 * ridge ** 3 + 0.3 * noise(x / 7, y / 7) + 0.15 * Math.random());
    return [v, v, v];
  });

// --- The pieces: grids lying flat, their columns following the tear lines ---
// cols: fractions across the piece (0 = its x0 edge, 1 = its x1 edge).
function sheet(rows, cols, x0, x1, hy) {
  const n = rows + 1;
  const m = cols.length;
  const flat = new Float32Array(n * m * 2);
  for (let j = 0; j < n; j++) {
    const y = -hy + (2 * hy * j) / rows;
    const a = x0(y);
    const b = x1(y);
    cols.forEach((t, i) => {
      const k = (j * m + i) * 2;
      flat[k] = a + (b - a) * t;
      flat[k + 1] = y;
    });
  }
  const idx = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < m - 1; i++) {
      const p = j * m + i;
      idx.push(p, p + 1, p + m, p + 1, p + m + 1, p + m);
    }
  const geo = new BufferGeometry();
  geo.setIndex(idx);
  const pos = new Float32Array(n * m * 3);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('uv', new BufferAttribute(flat.slice(), 2));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(n * m * 3).fill(1), 3));
  return { geo, flat, pos, n, m };
}
const spread = (count) => Array.from({ length: count + 1 }, (_, i) => i / count);

// Paper as a sheet of points (the halves, once they let go): kept at their flat distances from
// their neighbours (and from the ones two along, which is what makes it stiff like paper).
function makeCloth(piece) {
  const { flat, n, m } = piece;
  const links = [];
  const link = (a, b, stiff) => {
    const dx = flat[a * 2] - flat[b * 2];
    const dy = flat[a * 2 + 1] - flat[b * 2 + 1];
    links.push(a, b, Math.hypot(dx, dy), stiff);
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < m; i++) {
      const p = j * m + i;
      if (i + 1 < m) link(p, p + 1, 1);
      if (j + 1 < n) link(p, p + m, 1);
      if (i + 1 < m && j + 1 < n) link(p, p + m + 1, 0.8);
      if (i > 0 && j + 1 < n) link(p, p + m - 1, 0.8);
      if (i + 2 < m) link(p, p + 2, 0.35);
      if (j + 2 < n) link(p, p + 2 * m, 0.35);
    }
  return { links, prev: null, time: 0 };
}

// Everything that takes a while is made once, ahead of time, while you're still at the shelf
// (three.jsx asks for it when the blind-date screen opens): the paper textures, and a canvas with
// its renderer, lights and materials, already drawn once so the graphics card has prepared
// everything. Choosing a parcel then just moves that canvas into it (a canvas keeps its graphics
// context when it moves) and adds the paper.
let stage = null;
export function warmUp() {
  if (stage) return stage;
  const canvas = document.createElement('canvas');
  canvas.className = 't3-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (err) {
    console.warn('three.js unwrap:', err);
    stage = { failed: true };
    return stage;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera();
  camera.position.set(0, 0, D);
  scene.add(new HemisphereLight(0xfff6e6, 0x6b5434, 0.9));
  const sun = new DirectionalLight(0xfff1dc, 2.1);
  sun.position.set(-1.1, 1.7, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.004;
  sun.shadow.radius = 4;
  scene.add(sun);

  // The book, for shadows only: invisible but for the shade that falls on it.
  const bookShade = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.32 }));
  bookShade.receiveShadow = true;
  scene.add(bookShade);

  const crinkle = crinkleMap();
  const material = (map, side) =>
    new MeshStandardMaterial({ map, bumpMap: crinkle, bumpScale: 0.9, roughness: 0.88, metalness: 0, side, vertexColors: true, transparent: true });
  const outsideMat = material(kraftMap(), FrontSide);
  const insideMat = material(insideMap(), BackSide);

  // One small drawing with a stand-in sheet of each paper, so everything is prepared now.
  const trial = sheet(2, [0, 1], () => -0.4, () => 0.4, 0.5);
  for (let i = 0; i < trial.n * trial.m; i++) trial.pos.set([trial.flat[i * 2], trial.flat[i * 2 + 1], 0.01], i * 3);
  trial.geo.computeVertexNormals();
  const trialMeshes = [outsideMat, insideMat].map((mat) => {
    const mesh = new Mesh(trial.geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });
  camera.projectionMatrix.makePerspective(-0.1, 0.1, 0.15, -0.15, 0.5, 8);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  renderer.setSize(8, 8, false);
  renderer.render(scene, camera);
  trialMeshes.forEach((m) => scene.remove(m));
  trial.geo.dispose();

  stage = { canvas, renderer, scene, camera, bookShade, outsideMat, insideMat, busy: false };
  return stage;
}

// Puts the paper in the parcel and runs it. host: an element in the parcel to hold the canvas.
// onReady: called once the paper has been drawn, so the page can swap its stand-in paper for it.
export function startScene(host, onReady) {
  const st = warmUp();
  if (st.failed || st.busy) return null;
  st.busy = true;
  const { canvas, renderer, scene, camera, bookShade, outsideMat, insideMat } = st;
  const parcel = host.parentElement;
  canvas.style.opacity = ''; // a fade from last time (reduce motion) mustn't stick
  host.appendChild(canvas);
  const H0 = parcel.offsetHeight / parcel.offsetWidth;
  bookShade.scale.set(1, H0, 1);

  const o = 3 / parcel.offsetWidth; // the paper reaches 3px past the book
  const hx = 0.5 + o;
  const hy = H0 / 2 + o;
  // Columns: even across, plus one hugging each torn edge, for the fibres along it.
  const halfCols = [...spread(28), 0.993].sort((a, b) => a - b);
  const stripCols = [0, 0.03, ...spread(10).slice(1, -1), 0.97, 1];
  const pieces = {
    left: sheet(70, halfCols, () => -hx, tearL, hy),
    right: sheet(70, halfCols.map((t) => 1 - t).reverse(), tearR, () => hx, hy),
    strip: sheet(170, stripCols, tearL, tearR, hy),
  };
  for (const p of Object.values(pieces)) {
    p.meshes = [outsideMat, insideMat].map((mat) => {
      const mesh = new Mesh(p.geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      scene.add(mesh);
      return mesh;
    });
  }
  pieces.left.cloth = makeCloth(pieces.left);
  pieces.right.cloth = makeCloth(pieces.right);

  // Where a point of the flat paper is, before anything lets go.
  const place = (piece, kind, roll, curl) => {
    const { flat, pos } = piece;
    for (let k = 0, v = 0; k < flat.length; k += 2, v += 3) {
      const x = flat[k];
      const y = flat[k + 1];
      let qx = x;
      let qy = y;
      let qz = kind === 'strip' ? 0.006 : 0.004;
      if (kind === 'strip') {
        // Rolling up from the top like a carpet: above the roll line it winds round a tube.
        const d = y - roll;
        if (d > 0) {
          const th = d / 0.03;
          const r = 0.03 + 0.0016 * th;
          qy = roll + r * Math.sin(th);
          qz += r * (1 - Math.cos(th));
        }
      } else {
        // Curling back from the tear round a tube whose axis moves outwards, the top first.
        const s = kind === 'left' ? 1 : -1;
        let u = s * x;
        const ua = -0.07 - curl * (0.34 + 0.16 * (y / hy) * 0.75);
        const d = u - ua;
        const r = 0.075;
        if (d > 0) {
          const th = d / r;
          if (th < Math.PI) {
            u = ua + r * Math.sin(th);
            qz += r * (1 - Math.cos(th));
          } else {
            u = ua - (d - Math.PI * r);
            qz += 2 * r;
          }
        }
        qx = s * u;
      }
      pos[v] = qx;
      pos[v + 1] = qy;
      pos[v + 2] = qz;
    }
  };

  // The paler fibres show along an edge once it has torn (above the roll line).
  const fibres = (piece, roll) => {
    const { flat, geo, m } = piece;
    const col = geo.attributes.color.array;
    const edgeCols = piece === pieces.strip ? [0, m - 1] : piece === pieces.left ? [m - 1] : [0];
    for (let k = 0, p = 0; k < flat.length; k += 2, p++) {
      const torn = flat[k + 1] > roll && edgeCols.includes(p % m);
      col[p * 3] = torn ? 1.27 : 1;
      col[p * 3 + 1] = torn ? 1.55 : 1;
      col[p * 3 + 2] = torn ? 2.0 : 1;
    }
    geo.attributes.color.needsUpdate = true;
  };

  // A half letting go: from where it is, falling and fluttering for `upTo` seconds in all.
  const G = 12;
  const STEP = 1 / 120;
  const fall = (piece, s, upTo) => {
    const c = piece.cloth;
    const { pos } = piece;
    if (!c.prev) {
      // A little push: away from the middle, towards you, and a small hop.
      c.prev = Float32Array.from(pos);
      for (let v = 0; v < pos.length; v += 3) {
        c.prev[v] -= -s * 0.5 * STEP;
        c.prev[v + 1] -= 0.35 * STEP;
        c.prev[v + 2] -= 0.7 * STEP;
      }
    }
    const nrm = piece.geo.attributes.normal?.array;
    let steps = 0;
    // At most a few steps a frame: if a frame runs late the fall lags a little instead of snowballing.
    if (upTo - c.time > 6 * STEP) c.time = upTo - 6 * STEP;
    while (c.time < upTo && steps < 6) {
      c.time += STEP;
      steps++;
      for (let v = 0; v < pos.length; v += 3) {
        const vx = (pos[v] - c.prev[v]) / STEP;
        const vy = (pos[v + 1] - c.prev[v + 1]) / STEP;
        const vz = (pos[v + 2] - c.prev[v + 2]) / STEP;
        let ax = 0;
        let ay = -G;
        let az = 0;
        if (nrm) {
          // Air pushes against the face of the paper as it moves: that's the flutter.
          const vn = vx * nrm[v] + vy * nrm[v + 1] + vz * nrm[v + 2];
          ax -= 2.6 * vn * nrm[v];
          ay -= 2.6 * vn * nrm[v + 1];
          az -= 2.6 * vn * nrm[v + 2];
        }
        c.prev[v] = pos[v];
        c.prev[v + 1] = pos[v + 1];
        c.prev[v + 2] = pos[v + 2];
        pos[v] += vx * STEP * 0.995 + ax * STEP * STEP;
        pos[v + 1] += vy * STEP * 0.995 + ay * STEP * STEP;
        pos[v + 2] += vz * STEP * 0.995 + az * STEP * STEP;
      }
      const L = c.links;
      for (let it = 0; it < 3; it++)
        for (let q = 0; q < L.length; q += 4) {
          const a = L[q] * 3;
          const b = L[q + 1] * 3;
          const dx = pos[b] - pos[a];
          const dy = pos[b + 1] - pos[a + 1];
          const dz = pos[b + 2] - pos[a + 2];
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; // (Math.hypot is far slower)
          const f = ((len - L[q + 2]) / len) * 0.5 * L[q + 3];
          pos[a] += dx * f;
          pos[a + 1] += dy * f;
          pos[a + 2] += dz * f;
          pos[b] -= dx * f;
          pos[b + 1] -= dy * f;
          pos[b + 2] -= dz * f;
        }
    }
  };

  const dials = Object.fromEntries(DIALS.map((d) => [d, parcel.querySelector(`.t3-dial.${d}`)]));
  let frame = 0;
  let last = '';
  const draw = () => {
    frame = requestAnimationFrame(draw);
    if (!canvas.offsetParent) return; // unwrapped: hidden
    const W = parcel.offsetWidth;
    const H = parcel.offsetHeight;
    const cw = canvas.offsetWidth;
    const ch = canvas.offsetHeight;
    if (!W || !cw) return;
    const v = DIALS.map((d) => parseFloat(getComputedStyle(dials[d]).opacity) || 0);
    const key = `${v.join()}|${W}|${H}|${cw}|${ch}|${canvas.offsetLeft}|${canvas.offsetTop}`;
    if (key === last) return;
    last = key;

    // Only when the size really changes: resizing the drawing surface is slow.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) renderer.setSize(cw, ch, false);
    // Frame the camera so the parcel's plane fills the canvas exactly.
    const l = (canvas.offsetLeft - W / 2) / W;
    const t = (H / 2 - canvas.offsetTop) / W;
    const near = 0.5;
    const k = near / D;
    camera.projectionMatrix.makePerspective(l * k, (l + cw / W) * k, t * k, (t - ch / W) * k, near, 8);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    const [peel, drop, curlL, curlR, fallL, fallR] = v;
    const roll = hy + 0.02 - peel * (2 * hy + 0.06);

    // The strip: rolls, then the roll drops away, turning a little.
    const strip = pieces.strip;
    place(strip, 'strip', roll, 0);
    fibres(strip, roll);
    strip.meshes.forEach((mesh) => {
      mesh.position.set(drop * 0.1, -drop * drop * 2.6, drop * 0.2);
      mesh.rotation.z = drop * 0.5;
      mesh.visible = drop < 1;
    });

    for (const [side, s, curl, f] of [['left', 1, curlL, fallL], ['right', -1, curlR, fallR]]) {
      const piece = pieces[side];
      if (f <= 0 || !piece.cloth.prev) place(piece, side, roll, curl * 0.62);
      if (f > 0) fall(piece, s, f * FALL_SECONDS);
      fibres(piece, roll);
      const fade = 1 - Math.max(0, (f - 0.8) / 0.2);
      piece.meshes.forEach((mesh) => (mesh.visible = f < 1));
      piece.fade = fade;
    }
    outsideMat.opacity = insideMat.opacity = 1;
    for (const p of Object.values(pieces)) {
      p.geo.attributes.position.needsUpdate = true;
      p.geo.computeVertexNormals();
      p.geo.computeBoundingSphere();
    }
    // Fade the halves out at the very end of their fall (they share materials, so use the later).
    const fade = Math.min(pieces.left.fade ?? 1, pieces.right.fade ?? 1);
    outsideMat.opacity = insideMat.opacity = fade;
    renderer.render(scene, camera);
    if (!shown) {
      shown = true;
      onReady?.();
    }
  };
  let shown = false;
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    for (const p of Object.values(pieces)) {
      p.meshes.forEach((m) => scene.remove(m));
      p.geo.dispose();
    }
    renderer.clear();
    canvas.remove(); // kept, with its renderer, for the next parcel
    st.busy = false;
  };
}
