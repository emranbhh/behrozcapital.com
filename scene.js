// 1,728 blocks (12 x 12 x 12) that rearrange into one shape per section.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '/vendor/RoundedBoxGeometry.js';

const N = 1728, S = 12;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600;
const canvas = document.getElementById('scene');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const rand = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const BLUE = [.012, .07, 1], WHITE = [.86, .87, .9], BLACK = [.13, .13, .15], HIDDEN = [.05, .05, .06], STEEL = [.36, .37, .42];
const seed = Float32Array.from({ length: N }, (_, i) => rand(i + 1));
const grid = i => [i % S - 5.5, Math.floor(i / S) % S - 5.5, Math.floor(i / S / S) - 5.5];
const shell = (x, y, z) => Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 5;

// 5 x 7 letters for the closing wordmark.
const FONT = {
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
};
const word = [];
[...'BEHROZ'].forEach((c, k) => FONT[c].forEach((row, r) => [...row].forEach((on, q) => {
  if (on === '1') word.push([k * 6 + q - 17, 3 - r]);
})));

// Each shape writes [x, y, z, sx, sy, sz, r, g, b] for block i.
// l runs 0 to 1 while its section passes, t is seconds.
const shapes = [
  (i, l, t, o) => { // a breathing cube with a lit core
    const [x, y, z] = grid(i), out = shell(x, y, z);
    const w = Math.sin(x * .55 + t * .7) + Math.sin(y * .6 - t * .55) + Math.sin(z * .5 + t * .6);
    const e = out ? 1 + Math.max(0, w) * .1 : .9;
    const f = 1 + l * .5 * seed[i];
    set(o, x * e * f, y * e * f, z * e * f, .94, .94, .94, out ? STEEL : BLUE);
  },
  (i, l, t, o) => { // blocks landing, layer by layer
    const [x, y, z] = grid(i), layer = y + 5.5;
    const d = clamp(l * 17 - layer - seed[i] * 4, 0, 1), up = 1 - ease(d);
    const s = 1 - up * .35;
    set(o, x * (1 + up * .55), y + up * (2.5 + seed[i] * 7.5) + up * Math.sin(t + seed[i] * 9) * .4, z * (1 + up * .55), .94 * s, .94 * s, .94 * s, up > .02 ? BLUE : WHITE);
    if (up > 0 && up < 1) for (let c = 0; c < 3; c++) o[6 + c] = mix(WHITE[c], BLUE[c], up);
  },
  (i, l, t, o) => { // a skyline that keeps rising
    const x = i % 48 - 23.5, z = Math.floor(i / 48) - 17.5, r = Math.hypot(x * .8, z);
    const peak = Math.exp(-r * r / 95) * 19 + Math.exp(-((x - 15) ** 2 + (z + 7) ** 2) / 40) * 9 + Math.exp(-((x + 15) ** 2 + (z - 4) ** 2) / 34) * 7;
    const h = .5 + (peak * (.35 + .65 * seed[i]) + seed[i] * 1.2) * mix(.12, 1.15, ease(l)) + Math.sin(t * .9 - r * .35) * .16;
    set(o, x * 1.04, h / 2 - 7, z * 1.04, .92, h, .92, WHITE);
  },
  (i, l, t, o) => { // 10 cubed meets 9 cubed
    const gap = (1 - ease(clamp(l * 1.5 - .2))) * 11;
    if (i < 1000) set(o, i % 10 - 10 - gap * .5, Math.floor(i / 10) % 10 - 4.5, Math.floor(i / 100) - 4.5, .94, .94, .94, BLACK);
    else { const j = i - 1000; set(o, j % 9 + gap * .5, Math.floor(j / 9) % 9 - 5 + gap * .25, Math.floor(j / 81) - 4, .94, .94, .94, BLUE); }
  },
  (i, l, t, o) => { // one finished piece leaves
    const [x, y, z] = grid(i), go = x > 0 && y > 0 && z > 0, d = go ? ease(clamp(l * 1.7 - .2)) * 7.5 : 0, e = go ? ease(clamp(l * 1.7 - .75)) * 4 : 0;
    set(o, x + e, y + d, z - e, .94, .94, .94, go ? WHITE : (x > -1 && y > -1 && z > -1 ? BLUE : STEEL));
  },
  (i, l, t, o) => { // the companies: one lit, two in the dark
    const c = Math.floor(i / 576), j = i % 576, lit = c === 0;
    const open = 1 + (lit ? .06 + Math.sin(t * .9) * .03 : 0);
    set(o, (j % 8 - 3.5) * open + (c - 1) * 12.5, (Math.floor(j / 8) % 8 - 3.5) * open + Math.sin(t * .7 + c * 2) * .5, (Math.floor(j / 64) - 4) * open - (c - 1) * 3, .94, .94, .94, lit ? BLUE : HIDDEN);
  },
  (i, l, t, o) => { // wordmark
    const c = word[i % word.length], k = Math.floor(i / word.length), n = 16;
    if (k >= n) return set(o, c[0], c[1], 0, .001, .001, .001, WHITE);
    const wave = Math.sin(c[0] * .32 - t * 1.1) * .35;
    set(o, c[0] + (k % 2 - .5) * .5, c[1] + (Math.floor(k / 2) % 2 - .5) * .5, (Math.floor(k / 4) - 1.5) * .5 + wave, .47, .47, .47, WHITE);
  },
];
function set(o, x, y, z, a, b, c, col) { o[0] = x; o[1] = y; o[2] = z; o[3] = a; o[4] = b; o[5] = c; o[6] = col[0]; o[7] = col[1]; o[8] = col[2]; }

// bg, camera azimuth / elevation / distance, screen shift for wide and tall screens
const views = [
  { bg: '#050507', az: .72, el: .5, d: 47, wide: [.2, .02], tall: [.08, .2] },
  { bg: '#050507', az: .5, el: .3, d: 56, wide: [.2, -.07], tall: [.05, .0] },
  { bg: '#0a2bff', az: .42, el: .42, d: 90, wide: [.17, .1], tall: [0, .02] },
  { bg: '#e8e8ec', az: -.5, el: .36, d: 58, wide: [.16, .06], tall: [0, .02] },
  { bg: '#050507', az: .78, el: .42, d: 62, wide: [.17, -.06], tall: [0, -.03] },
  { bg: '#050507', az: .5, el: .38, d: 84, wide: [.2, .2], tall: [0, .2] },
  { bg: '#0a2bff', az: 0, el: .0, d: 62, wide: [0, 0], tall: [0, 0] },
].map(v => ({ ...v, c: new THREE.Color(v.bg) }));

const PUSH = [1, .45, .3, .35, .4, .5, .3];

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = .72;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  // a dark studio with a few softboxes, so the metal has something to reflect
  const studio = new THREE.Scene(); studio.background = new THREE.Color(.012, .013, .02);
  const box = (x, y, z, w, h, r, g, b) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide }));
    p.position.set(x, y, z); p.lookAt(0, 0, 0); studio.add(p);
  };
  box(-3, 9, 3, 9, 3, 9, 9, 10); box(-10, 1.5, 4, 2, 9, 7, 7, 8); box(9, 3, 6, 1.2, 10, 5, 5.5, 7);
  box(8, -3, -8, 9, 5, .3, .8, 9); box(2, -9, 4, 10, 3, .1, .25, 2.4); box(1, 2, 12, 2.5, 1.2, 3, 3, 3.4);
  scene.environment = pm.fromScene(studio, .025).texture;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8890b0, .5));
  const core = new THREE.PointLight(0x1a45ff, 0, 40, 1.4); scene.add(core);
  scene.fog = new THREE.Fog(0x050507, 50, 110);
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 400);

  const key = new THREE.DirectionalLight(0xffffff, 4.2);
  key.position.set(-16, 34, 22); key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 100 });
  key.shadow.bias = -.0006; key.shadow.normalBias = .04;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6f8dff, 2.4); rim.position.set(24, 6, -26); scene.add(rim);

  const mat = new THREE.MeshStandardMaterial({ roughness: .24, metalness: 1, envMapIntensity: 1.15 });
  mat.onBeforeCompile = s => { // blue blocks give off their own light
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * clamp((vColor.b - vColor.r) * 1.6 - .1, 0., 1.) * .55;')
      .replace('#include <metalnessmap_fragment>', // dark blocks are metal, white and blue ones are satin
      'float metalnessFactor = mix(1., .08, smoothstep(.45, .8, max(vColor.r, vColor.b)));');
  };
  const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, small ? 1 : 2, .07), mat, N);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
  scene.add(mesh);

  const sections = [...document.querySelectorAll('main > section')];
  let W = 0, H = 0, spots = [];
  function size() {
    W = innerWidth; H = canvas.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // where in the scroll each section starts and stops holding its shape
    spots = sections.map(s => [s.offsetTop, s.offsetTop + s.offsetHeight - H]);
  }
  addEventListener('resize', size); size();
  document.fonts?.ready.then(size);

  // s: 0..6, whole numbers while a shape holds. l: progress per section.
  function place(y) {
    const last = spots.length - 1; let s = last;
    for (let k = 0; k < last; k++) if (y < spots[k + 1][0]) { s = k + clamp((y - spots[k][1]) / (spots[k + 1][0] - spots[k][1])); break; }
    return s;
  }
  // Local progress starts as the section slides in, so nothing jumps.
  const local = (k, y) => k === 0 ? clamp(y / (spots[0][1] + H)) : clamp((y - spots[k][0] + H * .35) / (spots[k][1] - spots[k][0] + H * .35));

  const ray = new THREE.Raycaster(), tip = new THREE.Vector2(), shift = [0, 0];
  let hasMouse = false;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!still) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { hasMouse = true; mouse.tx = e.clientX / W - .5; mouse.ty = e.clientY / H - .5; } }, { passive: true });

  const A = new Float32Array(9), B = new Float32Array(9), bg = new THREE.Color();
  const root = document.documentElement, theme = document.querySelector('meta[name=theme-color]');
  const M = mesh.instanceMatrix.array, C = mesh.instanceColor.array;
  let y = scrollY, prev = performance.now(), T = 0, light = null, intro = still ? 1 : 0;

  function frame(now) {
    requestAnimationFrame(frame);
    if (!W || !H) return;
    const dt = Math.min(.05, (now - prev) / 1000); prev = now;
    if (!still) T += dt;
    y = still ? scrollY : mix(y, scrollY, 1 - Math.exp(-dt * 7));
    intro = Math.min(1, intro + dt / 1.9);
    mouse.x = mix(mouse.x, mouse.tx, 1 - Math.exp(-dt * 4)); mouse.y = mix(mouse.y, mouse.ty, 1 - Math.exp(-dt * 4));

    // the cursor (or a slow drift without one) pushes blocks aside
    const idle = !hasMouse;
    const px = idle ? Math.sin(T * .37) * .16 + shift[0] : mouse.x, py = idle ? Math.cos(T * .29) * .16 - shift[1] : mouse.y;
    ray.setFromCamera(tip.set(px * 2, -py * 2), camera);
    const ro = ray.ray.origin, rd = ray.ray.direction;

    const s = place(y), a = Math.min(Math.floor(s), 5), f = s - a, b = a + 1;
    const la = local(a, y), lb = local(b, y);
    // strongest on the opening cube, a nudge elsewhere
    const push = mix(PUSH[a], PUSH[b], f), far = camera.position.length();
    for (let i = 0; i < N; i++) {
      const m = ease(clamp(f * 1.55 - seed[i] * .55));
      if (m < 1) shapes[a](i, la, T, A);
      if (m > 0) { shapes[b](i, lb, T, B); if (m === 1) A.set(B); else for (let c = 0; c < 9; c++) A[c] = mix(A[c], B[c], m); }
      const arc = Math.sin(m * Math.PI) * (seed[(i * 7) % N] - .5) * 10;
      const g = intro < 1 ? 1 - Math.pow(1 - clamp(intro * 1.6 - seed[i] * .6), 4) : 1, q = 1 + (1 - g) * 3.2;
      const j = i * 16;
      let X = A[0] * q + arc * .5, Y = A[1] * q + arc, Z = A[2] * q - arc * .5;
      let turn = Math.sin(m * Math.PI) * (seed[i] - .5) * 5 + (1 - g) * 4 * (seed[i] - .5);
      if (!still && push > 0) {
        const wx = X - ro.x, wy = Y - ro.y, wz = Z - ro.z, along = wx * rd.x + wy * rd.y + wz * rd.z;
        const ux = wx - rd.x * along, uy = wy - rd.y * along, uz = wz - rd.z * along, off = Math.hypot(ux, uy, uz) + .001;
        const near = clamp((far - along) / 7 + .5), k = Math.exp(-off * off / 15) * near * push;
        if (k > .004) {
          const n = k * 3.4 / Math.max(off, .9), lift = k * (1.5 + seed[i] * 4.5);
          X += ux * n - rd.x * lift; Y += uy * n - rd.y * lift; Z += uz * n - rd.z * lift;
          turn += k * (seed[(i * 3) % N] - .5) * 3.2;
        }
      }
      // rotate by turn around a per-block axis, then scale
      const th = seed[i] * 6.283, ph = seed[(i * 5) % N] * 2 - 1, rr = Math.sqrt(1 - ph * ph);
      const ax = rr * Math.cos(th), ay = rr * Math.sin(th), co = Math.cos(turn), si = Math.sin(turn), o = 1 - co;
      const sx = A[3] * g, sy = A[4] * g, sz = A[5] * g;
      M[j] = (co + ax * ax * o) * sx; M[j + 1] = (ax * ay * o + ph * si) * sx; M[j + 2] = (ax * ph * o - ay * si) * sx;
      M[j + 4] = (ax * ay * o - ph * si) * sy; M[j + 5] = (co + ay * ay * o) * sy; M[j + 6] = (ay * ph * o + ax * si) * sy;
      M[j + 8] = (ax * ph * o + ay * si) * sz; M[j + 9] = (ay * ph * o - ax * si) * sz; M[j + 10] = (co + ph * ph * o) * sz;
      M[j + 15] = 1; M[j + 12] = X; M[j + 13] = Y; M[j + 14] = Z;
      C[i * 3] = A[6]; C[i * 3 + 1] = A[7]; C[i * 3 + 2] = A[8];
    }
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;

    const e = ease(f), va = views[a], vb = views[b], v = k => mix(va[k], vb[k], e);
    const spin = (1 - clamp(s - 5)) * (Math.sin(T * .16) * .16 + (la - .5) * .3 * (1 - e) + (lb - .5) * .3 * e);
    const az = v('az') + spin + mouse.x * .28, el = v('el') + mouse.y * .16;
    // pull back on tall screens so the shape always fits
    const ar = W / H, wordFit = Math.max(1, 1.28 / ar), fit = Math.max(1, .82 / ar);
    const d = v('d') * mix(fit, wordFit * 1.05, clamp(s - 5)) * mix(1.25, 1, ease(intro));
    camera.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(0, 0, 0);
    const ka = ar > 1 ? va.wide : va.tall, kb = ar > 1 ? vb.wide : vb.tall;
    shift[0] = mix(ka[0], kb[0], e); shift[1] = mix(ka[1], kb[1], e);
    core.intensity = 260 * clamp(1 - s * 1.5);
    camera.setViewOffset(W, H, -mix(ka[0], kb[0], e) * W, mix(ka[1], kb[1], e) * H, W, H);

    bg.copy(va.c).lerp(vb.c, ease(clamp(f * 1.6 - .3)));
    scene.fog.color.copy(bg); scene.fog.near = d - 4; scene.fog.far = d + 58;
    const css = '#' + bg.getHexString();
    root.style.setProperty('--bg', css);
    const bright = bg.r * .3 + bg.g * .59 + bg.b * .11 > .22;
    if (bright !== light) { light = bright; root.style.setProperty('--ink', light ? '#08080b' : '#f6f6f8'); }
    if (theme.content !== css) theme.content = css;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
try { start(); } catch (e) { canvas.remove(); console.warn('3D scene unavailable', e); }
