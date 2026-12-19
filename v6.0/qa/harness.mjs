// ALIZÉS — headless QA harness.
// Boots the single-file bundle in Node with DOM/canvas/WebGL/Audio stubs, pumps the
// render loop, drives synthetic input and asserts the game state survives.
// Usage: node qa/harness.mjs <file.html> [search] [frames]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const FILE = process.argv[2];
const SEARCH = process.argv[3] ?? '';
const FRAMES = Number(process.argv[4] ?? 420);
const errors = [];

// ---------- stubs -------------------------------------------------------------
function makeCtx(canvas) {
  const grad = { addColorStop() {} };
  const target = {
    canvas,
    measureText: () => ({ width: 42 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => ({}),
    createImageData: (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(Math.max(4, (w | 0) * (h | 0) * 4)) }),
    getImageData: (x, y, w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(Math.max(4, (w | 0) * (h | 0) * 4)) }),
    putImageData: () => {},
    getParameter: () => 4,
  };
  return new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'string') { t[k] = () => undefined; return t[k]; }
      return undefined;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

const glStub = new Proxy({
  getShaderParameter: () => true,
  getProgramParameter: () => true,
  getUniformLocation: () => ({}),
  getShaderInfoLog: () => '',
  getProgramInfoLog: () => '',
  createShader: () => ({}),
  createProgram: () => ({}),
  createBuffer: () => ({}),
  createTexture: () => ({}),
  createFramebuffer: () => ({}),
  checkFramebufferStatus: () => 36053,
}, {
  get(t, k) {
    if (k in t) return t[k];
    if (typeof k === 'string') { t[k] = () => undefined; return t[k]; }
    return undefined;
  },
});

function makeCanvas(tag = 'canvas') {
  const listeners = new Map();
  const c = {
    tagName: tag.toUpperCase(),
    width: 300, height: 150,
    style: {},
    classList: { add() {}, remove() {} },
    children: [],
    _ctx: null,
    getContext(type) {
      if (type === '2d') { c._ctx = c._ctx || makeCtx(c); return c._ctx; }
      return glStub;
    },
    addEventListener(type, fn) { (listeners.get(type) || listeners.set(type, []).get(type)).push(fn); },
    removeEventListener() {},
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    toDataURL: () => 'data:,',
    appendChild(ch) { c.children.push(ch); return ch; },
    remove() {},
    focus() {},
    requestPointerLock() {},
  };
  c._listeners = listeners;
  return c;
}

function makeElement(tag) {
  const listeners = new Map();
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    style: {},
    classList: { add() {}, remove() {} },
    children: [],
    textContent: '',
    innerText: '',
    innerHTML: '',
    id: '',
    appendChild(ch) { el.children.push(ch); return ch; },
    removeChild(ch) { return ch; },
    remove() {},
    addEventListener(type, fn) { (listeners.get(type) || listeners.set(type, []).get(type)).push(fn); },
    removeEventListener() {},
    setAttribute() {},
    focus() {},
  };
  el._listeners = listeners;
  return el;
}

class FakeParam {
  constructor(v = 0) { this.value = v; }
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
}
const node = () => ({ connect() {}, disconnect() {} });
class FakeAC {
  constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 48000; this.destination = node(); }
  createGain() { return { ...node(), gain: new FakeParam(1) }; }
  createDynamicsCompressor() { return { ...node(), threshold: new FakeParam(), knee: new FakeParam(), ratio: new FakeParam(), attack: new FakeParam(), release: new FakeParam() }; }
  createConvolver() { return { ...node(), buffer: null }; }
  createBuffer(ch, len, sr) { return { getChannelData: () => new Float32Array(len), length: len, sampleRate: sr, numberOfChannels: ch }; }
  createBufferSource() { return { ...node(), buffer: null, loop: false, start() {}, stop() {} }; }
  createOscillator() { return { ...node(), type: '', frequency: new FakeParam(440), detune: new FakeParam(0), start() {}, stop() {} }; }
  createBiquadFilter() { return { ...node(), type: '', frequency: new FakeParam(350), Q: new FakeParam(1), gain: new FakeParam(0) }; }
  createStereoPanner() { return { ...node(), pan: new FakeParam(0) }; }
  resume() {}
  suspend() {}
}

// ---------- global environment ------------------------------------------------
const rafQueue = [];
const winListeners = new Map();
const docListeners = new Map();

const windowStub = {
  innerWidth: 1600, innerHeight: 900, devicePixelRatio: 1,
  AudioContext: FakeAC, webkitAudioContext: FakeAC,
  addEventListener(type, fn) { (winListeners.get(type) || winListeners.set(type, []).get(type)).push(fn); },
  removeEventListener() {},
  requestAnimationFrame(fn) { rafQueue.push(fn); return rafQueue.length; },
  cancelAnimationFrame() {},
  matchMedia: () => ({ matches: false, addListener() {} }),
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
  location: { search: SEARCH, protocol: 'http:', href: 'http://test/' },
};

const canvases = { game: makeCanvas(), gl: makeCanvas() };
const docStub = {
  hidden: false,
  documentElement: makeElement('html'),
  body: makeElement('body'),
  head: makeElement('head'),
  getElementById(id) {
    if (id === 'game') return canvases.game;
    if (id === 'gl') return canvases.gl;
    return null; // hangar-data absent → hangar disabled in tests
  },
  createElement(tag) { return tag === 'canvas' ? makeCanvas() : makeElement(tag); },
  createElementNS(ns, tag) { return tag === 'canvas' ? makeCanvas() : makeElement(tag); },
  addEventListener(type, fn) { (docListeners.get(type) || docListeners.set(type, []).get(type)).push(fn); },
  removeEventListener() {},
  exitPointerLock() {},
  fullscreenElement: null,
};

const storage = new Map();
// Test « stockage corrompu » : le boot doit survivre à des sauvegardes invalides.
if (process.env.CORRUPT) {
  storage.set('alizes.v4.settings', '{invalide!!');
  storage.set('alizes.v4.best', ']][');
  storage.set('alizes.meta', 'pas-du-json');
}
const localStorageStub = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};

const g = globalThis;
g.window = windowStub;
g.document = docStub;
g.localStorage = localStorageStub;
g.location = windowStub.location;
g.navigator = { getGamepads: () => [], vibrate: () => {}, maxTouchPoints: 0 };
g.requestAnimationFrame = windowStub.requestAnimationFrame;
g.cancelAnimationFrame = () => {};
g.AudioContext = FakeAC;
g.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} };

process.on('uncaughtException', (e) => { errors.push('uncaught: ' + e.stack); });
process.on('unhandledRejection', (e) => { errors.push('rejection: ' + e); });

// ---------- load the bundle ---------------------------------------------------
const html = readFileSync(FILE, 'utf8');
const m = html.match(/<script>\s*\n([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: main <script> introuvable'); process.exit(1); }
const code = m[1];
try {
  vm.runInThisContext(code, { filename: 'bundle.js' });
} catch (e) {
  console.error('FAIL: exception au boot\n' + e.stack);
  process.exit(1);
}

// ---------- helpers -----------------------------------------------------------
const app = windowStub.__alizes || g.__alizes;
function pump(frames, dtMs = 16.7) {
  let t = performance.now();
  for (let i = 0; i < frames; i += 1) {
    t += dtMs;
    const q = rafQueue.splice(0, rafQueue.length);
    if (!q.length) { errors.push('rAF queue vide à la frame ' + i); break; }
    for (const fn of q) {
      try { fn(t); } catch (e) { errors.push('frame ' + i + ': ' + e.stack); return; }
    }
    if (errors.length) return;
  }
}
function key(type, k) {
  for (const fn of winListeners.get('keydown') || []) { /* collected */ }
  const list = (type === 'down' ? winListeners.get('keydown') : winListeners.get('keyup')) || [];
  for (const fn of list) {
    try { fn({ key: k, preventDefault() {}, stopPropagation() {} }); } catch (e) { errors.push('key ' + k + ': ' + e.stack); }
  }
}
function fire(type) {
  for (const fn of winListeners.get(type) || []) {
    try { fn({}); } catch (e) { errors.push(type + ': ' + e.stack); }
  }
}
function fireDoc(type) {
  for (const fn of docListeners.get(type) || []) {
    try { fn({}); } catch (e) { errors.push(type + ': ' + e.stack); }
  }
}
function check(cond, label) {
  if (!cond) errors.push('ASSERT: ' + label);
  else console.log('  ok  ' + label);
}

// ---------- scenario ----------------------------------------------------------
console.log('· boot (' + (SEARCH || 'title') + ')');
pump(24);
check(!!app, 'window.__alizes exposé');
if (!app) { console.error(errors.join('\n')); process.exit(1); }

if (SEARCH.includes('shot=play') || SEARCH.includes('shot=bank') || SEARCH.includes('shot=ring')) {
  check(app.screen === 'play', 'écran de jeu actif');
  check(!!app.state && app.state.dist >= 0, 'état de vol présent');
  if (SEARCH.includes('mode=marathon')) {
    check(app.mode === 'marathon', 'mode marathon actif');
    check(app.state.goal > 1e8, 'marathon sans butoir de distance');
  }
  key('down', 'ArrowUp'); key('down', 'Shift');   // accélération + boost
  pump(90);
  check(app.state.dist > 5, 'avance en vol (' + app.state.dist.toFixed(1) + ' m)');
  check(Number.isFinite(app.state.speed) && app.state.speed > 0, 'vitesse finie');
  key('down', 'v'); pump(8);                       // plan large
  check(app.view === 1, 'vue « plan large »');
  key('down', 'v'); pump(8);                       // cockpit
  check(app.view === 2, 'vue « cockpit »');
  key('down', 'v'); pump(8);
  key('up', 'Shift');
  key('down', 'Escape'); pump(8);
  check(app.screen === 'pause', 'pause (Échap)');
  key('down', 'r'); pump(20);                      // redémarrage depuis la pause
  check(app.screen === 'play' && app.state.dist < 300, 'redémarrage de la descente');
  key('down', 'Escape'); pump(8);
  key('down', 'Escape'); pump(8);
  check(app.screen === 'play', 'reprise du vol');
  pump(120);
} else if (SEARCH.includes('shot=end')) {
  check(app.screen === 'results', 'écran de résultats');
  check(typeof app.xpGain === 'number' && typeof app.xpLevel === 'number', 'récompenses XP calculées');
  key('down', 'Enter'); pump(12);
} else {
  check(app.screen === 'title' || app.screen === 'select', 'menu titre');
  key('down', 'ArrowRight'); pump(6);
  key('down', 'Enter'); pump(10);
  check(app.screen === 'select' || app.screen === 'play', 'navigation menu');
  key('down', 't'); pump(4);
  check(app.meta.trailName !== undefined, 'traînée cosmétique (T)');
  key('down', 'Tab'); pump(6);
  check(app.mode === 'marathon', 'bascule mode marathon (Tab)');
  key('down', 'Tab'); pump(6);
  check(app.mode === 'descent', 'retour mode descente (Tab)');
  key('down', 'Enter'); pump(30);
  check(app.screen === 'play', 'lancement de la course');
  check(app.countdown > 0, 'décompte 3·2·1·GO actif');
  pump(220);
  check(app.countdown <= 0, 'décompte terminé (GO)');
  pump(60);
  check((app.meta.coach || 0) >= 1, 'coaching nouveau pilote');
  key('down', 'm'); pump(4);                       // mute toggle
  key('down', 'm'); pump(4);
  key('down', 'Escape'); pump(6);
  check(app.screen === 'pause', 'pause');
  key('down', 'q'); pump(8);
  check(app.screen === 'title', 'retour au titre');
}

fire('resize');
pump(12);

// Perte de focus (alt-tab) : le jeu doit se mettre en pause et reprendre proprement.
if (SEARCH.includes('shot=play')) {
  key('down', 'Escape'); pump(6);            // s'assurer d'abord d'être en vol
  key('down', 'Escape'); pump(6);
  docStub.hidden = true; fireDoc('visibilitychange'); pump(6);
  check(app.screen === 'pause', 'alt-tab → pause auto');
  docStub.hidden = false; fireDoc('visibilitychange'); pump(6);
}

// Test de charge (soak) : SOAK=<frames> simule des minutes de jeu, mesure la heap.
if (process.env.SOAK) {
  const N = Number(process.env.SOAK);
  if (global.gc) global.gc();
  const m0 = process.memoryUsage().heapUsed;
  const st0 = app.state ? app.state.dist : 0;
  const ts0 = performance.now();
  for (let i = 0; i < N && !errors.length; i += 60) pump(Math.min(60, N - i), 33.3);
  const ts1 = performance.now();
  if (global.gc) global.gc();
  const growthMB = (process.memoryUsage().heapUsed - m0) / 1048576;
  const simS = (N * 33.3) / 1000;
  console.log(`· soak: ${N} frames ≈ ${simS.toFixed(0)} s de jeu simulés en ${(ts1 - ts0).toFixed(0)} ms`);
  check(Number.isFinite(app.state.dist) && app.state.dist >= st0, 'état stable après soak');
  check(growthMB < 30, 'pas de fuite mémoire (heap ' + (growthMB >= 0 ? '+' : '') + growthMB.toFixed(1) + ' Mo)');
}

// Perf: measure raw JS cost of N frames.
const t0 = performance.now();
pump(200);
const t1 = performance.now();
const ms = (t1 - t0) / 200;
console.log('· coût JS/frame (hors raster GPU): ' + ms.toFixed(3) + ' ms');

if (errors.length) {
  console.error('\nRESULT: FAIL');
  for (const e of errors.slice(0, 12)) console.error(' - ' + e.split('\n').slice(0, 3).join(' | '));
  process.exit(1);
}
console.log('\nRESULT: OK');
process.exit(0);
