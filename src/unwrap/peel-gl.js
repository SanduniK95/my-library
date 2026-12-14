// The WebGL paper for the "WebGL peel" unwrap style: three pieces of kraft paper (two halves and
// the strip between them) drawn as fine meshes that really bend, lit by one light, with paper
// grain and ragged torn edges drawn in the shader. Plain WebGL 1, no library.
//
// Motion drives it: the style's TEAR sequence animates the opacity of a few hidden "dials"
// (0 → 1), and every frame this reads them and draws the paper to match. So the paper follows the
// same timeline as everything else, and skipping (which speeds Motion up) just works.
//
// World units: the parcel is 1 wide, centred on 0, y up; the camera looks at it from 3.2 away, so
// a piece that lifts towards you grows a little, as it would.

const VERT = `
attribute vec2 aUV;
uniform mat4 uMVP;
uniform vec4 uRect;
uniform float uMode, uRoll, uCurl, uFall, uZ;
varying vec2 vFlat;
varying vec3 vN;
const float PI = 3.14159265;

vec2 turn(vec2 p, vec2 c, float a) {
  vec2 r = p - c;
  return c + vec2(r.x * cos(a) - r.y * sin(a), r.x * sin(a) + r.y * cos(a));
}

// Where a point of the flat sheet ends up.
vec3 bend(vec2 p) {
  vec3 q = vec3(p, uZ);
  if (uMode < 0.5) {
    // The strip rolls up from the top like a carpet: above the roll line it winds round a
    // tube sitting on the line, the tube growing a little with each turn.
    float d = p.y - uRoll;
    if (d > 0.0) {
      float th = d / 0.03;
      float r = 0.03 + 0.0016 * th;
      q.y = uRoll + r * sin(th);
      q.z = uZ + r * (1.0 - cos(th));
    }
    // Then the roll drops away, turning a little.
    q.xy = turn(q.xy, vec2(0.0, uRoll), uFall * 0.6);
    q.y -= uFall * uFall * 2.8;
    q.z += uFall * 0.15;
  } else {
    // A half curls back from the tear round a tube whose axis moves outwards, the top first.
    // (u runs towards the tear on both halves.)
    float s = uMode < 1.5 ? 1.0 : -1.0;
    float u = s * p.x;
    float ua = -0.07 - uCurl * (0.34 + 0.16 * p.y);
    float d = u - ua;
    float r = 0.075;
    if (d > 0.0) {
      float th = d / r;
      if (th < PI) {
        u = ua + r * sin(th);
        q.z = uZ + r * (1.0 - cos(th));
      } else {
        u = ua - (d - PI * r);
        q.z = uZ + 2.0 * r;
      }
    }
    q.x = s * u;
    // Then it lets go: swinging away from its top outer corner, fluttering as it falls.
    q.xy = turn(q.xy, vec2(-0.5 * s, 0.75), -s * uFall * 0.7);
    q.x -= s * uFall * 0.25;
    q.y -= uFall * uFall * 2.6;
    q.z += sin(uFall * 5.0) * 0.12 * uFall;
  }
  return q;
}

void main() {
  vec2 p = mix(uRect.xy, uRect.zw, aUV);
  vec3 q = bend(p);
  vN = normalize(cross(bend(p + vec2(0.002, 0.0)) - q, bend(p + vec2(0.0, 0.002)) - q));
  vFlat = p;
  gl_Position = uMVP * vec4(q, 1.0);
}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vFlat;
varying vec3 vN;
uniform float uMode, uRoll, uAlpha;
uniform vec2 uHalf;

float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// How far a tear line wanders: it's the same line for the half and the strip, so they fit.
float rag(float y, float k) {
  return 0.014 + 0.013 * noise(vec2(y * 30.0, k)) + 0.007 * noise(vec2(y * 95.0, k + 3.0));
}

void main() {
  vec2 p = vFlat;
  float tl = -0.09 - rag(p.y, 1.0);
  float tr = 0.09 + rag(p.y, 9.0);
  float e; // how far in from this piece's torn edge
  if (uMode < 0.5) {
    if (p.x < tl || p.x > tr) discard;
    e = min(p.x - tl, tr - p.x);
  } else if (uMode < 1.5) {
    if (p.x > tl) discard;
    e = tl - p.x;
  } else {
    if (p.x < tr) discard;
    e = p.x - tr;
  }

  // Kraft outside with grain, a few dark flecks and a faint blotchiness; paler inside.
  float g = noise(p * 70.0) * 0.6 + noise(p * 190.0) * 0.4;
  vec3 kraft = vec3(0.725, 0.545, 0.353) * (0.9 + 0.16 * g) * (0.95 + 0.1 * noise(p * 6.0));
  if (hash(floor(p * 420.0)) > 0.992) kraft *= 0.72;
  vec3 inside = vec3(0.86, 0.77, 0.61) * (0.96 + 0.07 * g);
  vec3 col = gl_FrontFacing ? kraft : inside;

  // Where it has torn, the paper's paler fibres show along the edge.
  float fib = 0.005 + 0.006 * noise(vec2(p.y * 160.0, uMode * 7.0));
  if (p.y > uRoll && e < fib) col = vec3(0.92, 0.86, 0.74) * (0.95 + 0.08 * g);

  // Near the parcel's edges the paper turns away round the book: a shade darker.
  float ed = min(uHalf.x - abs(p.x), uHalf.y - abs(p.y));
  col *= mix(0.8, 1.0, smoothstep(0.0, 0.045, ed));

  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 L = normalize(vec3(-0.35, 0.55, 1.0));
  float dif = max(dot(n, L), 0.0);
  float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 30.0);
  col = col * (0.32 + 0.72 * dif) + spec * 0.1;
  gl_FragColor = vec4(col * uAlpha, uAlpha);
}`;

const DIALS = ['peel', 'drop', 'curl-l', 'curl-r', 'fall-l', 'fall-r'];
export const DIAL_NAMES = DIALS;

function grid(gl, nx, ny) {
  const uv = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) uv.push(i / nx, j / ny);
  const idx = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
    }
  const vb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
  const ib = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  return { vb, ib, count: idx.length };
}

function program(gl) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

// Perspective from a camera D in front of the parcel, framed so the plane of the parcel fills
// the canvas exactly (l, r, b, t: the canvas's edges in world units). Column-major, for GL.
function camera(l, r, b, t, D = 3.2, n = 0.5, f = 8) {
  const k = n / D;
  const [L, R, B, T] = [l * k, r * k, b * k, t * k];
  const c = (R + L) / (R - L);
  const d = (T + B) / (T - B);
  const e = -(f + n) / (f - n);
  const g = (-2 * f * n) / (f - n);
  // The projection times a step back of D (the camera at z = D).
  return new Float32Array([
    (2 * n) / (R - L), 0, 0, 0,
    0, (2 * n) / (T - B), 0, 0,
    c, d, e, -1,
    -D * c, -D * d, -D * e + g, D,
  ]);
}

// Starts drawing on the canvas; returns a stop function, or null if there's no WebGL.
export function startPeel(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  let prog;
  try {
    prog = program(gl);
  } catch (err) {
    console.warn('WebGL peel:', err);
    return null;
  }
  const parcel = canvas.parentElement;
  const dials = Object.fromEntries(DIALS.map((d) => [d, parcel.querySelector(`.glp-dial.${d}`)]));
  const strip = grid(gl, 12, 160);
  const half = grid(gl, 60, 30);
  const at = (name) => gl.getUniformLocation(prog, name);
  const U = Object.fromEntries(['uMVP', 'uRect', 'uMode', 'uRoll', 'uCurl', 'uFall', 'uZ', 'uAlpha', 'uHalf'].map((n) => [n, at(n)]));
  const aUV = gl.getAttribLocation(prog, 'aUV');
  gl.useProgram(prog);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  let frame = 0;
  let last = '';
  const draw = () => {
    frame = requestAnimationFrame(draw);
    if (!canvas.offsetParent) return; // hidden (unwrapped)
    const W = parcel.offsetWidth;
    const H = parcel.offsetHeight;
    const cw = canvas.offsetWidth;
    const ch = canvas.offsetHeight;
    if (!W || !cw) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const v = DIALS.map((d) => parseFloat(getComputedStyle(dials[d]).opacity) || 0);
    const key = `${v.join()}|${W}|${H}|${cw}|${ch}|${canvas.offsetLeft}|${canvas.offsetTop}|${dpr}`;
    if (key === last) return;
    last = key;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // The canvas's edges, in world units (the parcel is 1 wide and centred on 0).
    const l = (canvas.offsetLeft - W / 2) / W;
    const t = (H / 2 - canvas.offsetTop) / W;
    const mvp = camera(l, l + cw / W, t - ch / W, t);
    const o = 3 / W; // the paper reaches 3px past the book
    const hx = 0.5 + o;
    const hy = H / (2 * W) + o;
    const [peel, drop, curlL, curlR, fallL, fallR] = v;
    const roll = hy + 0.02 - peel * (2 * hy + 0.06);

    gl.uniformMatrix4fv(U.uMVP, false, mvp);
    gl.uniform2f(U.uHalf, hx, hy);
    gl.uniform1f(U.uRoll, roll);
    const piece = (mesh, mode, rect, curl, fall, z) => {
      if (fall >= 1) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
      gl.enableVertexAttribArray(aUV);
      gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(U.uMode, mode);
      gl.uniform4f(U.uRect, ...rect);
      gl.uniform1f(U.uCurl, curl);
      gl.uniform1f(U.uFall, fall);
      gl.uniform1f(U.uZ, z);
      gl.uniform1f(U.uAlpha, 1 - Math.max(0, (fall - 0.75) / 0.25));
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    };
    piece(half, 1, [-hx, -hy, -0.07, hy], curlL * 0.62, fallL, 0);
    piece(half, 2, [0.07, -hy, hx, hy], curlR * 0.62, fallR, 0);
    piece(strip, 0, [-0.14, -hy, 0.14, hy], 0, drop, 0.002);
  };
  frame = requestAnimationFrame(draw);

  // (No loseContext here: React may stop and start this again on the same canvas, and a lost
  // context can't be had back. The browser frees it once the canvas is gone.)
  return () => cancelAnimationFrame(frame);
}
