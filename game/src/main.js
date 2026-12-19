// ALIZÉS 4.0 — entry point. Owns the loop, the input, the screen state machine and
// the frame composition (world → plane → bloom → post → HUD → menus).
import { LEVELS, createField, ensureField, pruneField } from './core/levels.js';
import { createState, nearestRing, step, autopilot } from './core/physics.js';
import { clamp, lerp, noise1 } from './core/mathx.js';
import { makeCamera, drawWorld, FOCAL } from './gfx/world.js';
import { drawPlane, drawContrails } from './gfx/plane.js';
import { Bloom, PostFX, Popups, Bursts } from './gfx/fx.js';
import { drawHud } from './gfx/hud.js';
import { drawTitle, drawSelect, drawPause, drawResults, computeResults, selectLayout } from './ui/screens.js';
import { AudioEngine } from './audio.js';
import { Q, setTier } from './gfx/quality.js';
import { setupHangar, isHangarOpen } from './hangar.js';

const W = 1280;
const H = 720;
const FIXED = 1 / 120;
const BEST_KEY = 'alizes.v4.best';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
ctx.imageSmoothingEnabled = true;

const app = {
  screen: 'title',
  levelIndex: 0,
  level: LEVELS[0],
  field: null,
  state: null,
  camera: makeCamera(),
  bloom: null,
  post: new PostFX(),
  popups: new Popups(),
  bursts: new Bursts(),
  contrails: [],
  time: 0,
  muted: false,
  audio: new AudioEngine(),
  bests: loadBests(),
  results: null,
  campaign: [],
  campaignDone: false,
  campaignScore: 0,
  fade: 0,
  frozen: false,
  endTimer: 0,
  demoT: 0,
  tier: 2,
  quality: 'high',
  view: 0, // 0 poursuite, 1 plan large, 2 cockpit (touche V — idée Valley Flight 2000)
};

// --- optional profiler (?perf=1): rolling per-section averages in window.__perf ------------
const PERF = { on: false, acc: {}, frames: 0 };
function pmark(name, t) {
  if (!PERF.on) return 0;
  const n = performance.now();
  PERF.acc[name] = (PERF.acc[name] || 0) + (n - t);
  return n;
}
function pflush() {
  if (!PERF.on) return;
  PERF.frames += 1;
  if (PERF.frames >= 60) {
    const out = { fps: +(1000 / ((PERF.acc.total || 1) / PERF.frames)).toFixed(1), quality: app.quality, scale: +renderScale.toFixed(2) };
    for (const k in PERF.acc) out[k] = +(PERF.acc[k] / PERF.frames).toFixed(2);
    window.__perf = out;
    PERF.acc = {};
    PERF.frames = 0;
  }
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem('alizes.v4.settings') || '{}') || {};
  } catch {
    return {};
  }
}

function saveSettings() {
  try {
    localStorage.setItem('alizes.v4.settings', JSON.stringify({ muted: app.muted, tier: app.tier }));
  } catch { /* private mode */ }
}

function loadBests() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function saveBests() {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(app.bests));
  } catch { /* private mode: records simply do not persist */ }
}

// --- canvas sizing & quality tiers --------------------------------------------------
// tier 0 = low, 1 = medium, 2 = high. Lower tiers paint fewer pixels (the backing store
// is smaller than the CSS box and the browser upscales it) and skip optional passes.
// The controller in frame() moves between tiers from measured frame time.
const TIERS = ['low', 'medium', 'high'];
const TIER_RES = [0.5, 0.78, 1];
const TIER_DPR = [1, 1, 1.75];
const TIER_BLOOM = [0.18, 0.2, 0.25];
let renderScale = 1;
let resOverride = 1; // test hook: ?res=0.5 forces an extra resolution multiplier

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, TIER_DPR[app.tier]);
  renderScale = dpr * TIER_RES[app.tier] * resOverride;
  canvas.width = Math.max(2, Math.round(W * renderScale));
  canvas.height = Math.max(2, Math.round(H * renderScale));
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  app.bloom = new Bloom(W, H, TIER_BLOOM[app.tier]);
  app.bloom.enabled = app.tier >= 1;
}

function applyTier() {
  app.quality = TIERS[app.tier];
  setTier(app.tier);
  app.post.setQuality(app.quality);
  resize();
}
window.addEventListener('resize', resize);

// --- run setup -------------------------------------------------------------------
function startRun(index, opts = {}) {
  app.levelIndex = clamp(index, 0, LEVELS.length - 1);
  app.level = LEVELS[app.levelIndex];
  const field = ensureField(createField(app.level), app.level, 1400);
  const state = createState(app.level, field);
  if (opts.simulateSeconds) {
    simulate(state, field, opts.simulateSeconds, opts.until);
  }
  app.field = field;
  app.state = state;
  app.popups = new Popups();
  app.bursts = new Bursts();
  app.contrails = [];
  app.camera = makeCamera();
  app.camera.camX = state.camX;
  app.camera.camY = state.camY * 0.8;
  syncCamera(1, true);
  app.screen = 'play';
  app.fade = 0.6;
  app.endTimer = 0;
  app.results = null;
  if (!opts.silent) app.audio.ui(true);
}

function simulate(state, field, seconds, until) {
  let s = state;
  const frames = Math.round(seconds / FIXED);
  for (let i = 0; i < frames; i += 1) {
    ensureField(field, app.level, s.dist + 1600);
    if (i % 40 === 0) pruneField(field, s.dist);
    const next = step(s, autopilot(s, field), FIXED, app.level, field).state;
    s = next;
    if (until && until(s, field)) break;
    if (s.over) break;
  }
  // copy back into the state object the caller holds
  Object.assign(state, s);
  return state;
}

function syncCamera(dt, exact = false) {
  const s = app.state;
  const cam = app.camera;
  if (!s) return;
  const k = exact ? 1 : 1 - Math.exp(-dt * 8.5);
  cam.dist = s.dist;
  cam.camX = lerp(cam.camX, s.camX * 0.94, k);
  cam.camY = lerp(cam.camY, s.camY * 0.78, k);
  cam.pitch = lerp(cam.pitch, s.pitch, k);
  cam.roll = lerp(cam.roll, s.roll, k);
  cam.hz = H * (app.view === 2 ? 0.5 : 0.455) + cam.pitch * 54 + cam.camY * 7;
  // FOV kick: the world breathes wider while boosting, which is what sells the speed.
  const over = Math.max(0, s.speed / s.cruise - 1);
  const vf = app.view === 1 ? 0.8 : app.view === 2 ? 1.22 : 1;
  cam.focal = lerp(cam.focal, FOCAL * vf * (1 - (s.boosting ? 0.115 : 0) - over * 0.055), k);
  const sh = s.shake;
  cam.sx = noise1(app.time * 61.3) * 15 * sh + noise1(app.time * 23.1) * 5 * sh;
  cam.sy = noise1(app.time * 47.7) * 13 * sh;
}

// --- input -----------------------------------------------------------------------
const keys = new Set();
const pointer = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
let input = { x: 0, y: 0, boost: false, brake: false };
let boostLatch = false;

function keyDown(e) {
  const k = e.key;
  if (isHangarOpen()) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(k)) e.preventDefault();
  keys.add(k.toLowerCase());
  app.audio.start();
  app.audio.resume();
  if (k === 'm' || k === 'M') {
    app.muted = !app.muted;
    app.audio.setMuted(app.muted);
    saveSettings();
  }
  if (k === 'f' || k === 'F') toggleFullscreen();
  if (app.screen === 'title' || app.screen === 'select') {
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      const d = k === 'ArrowLeft' ? -1 : 1;
      app.levelIndex = (app.levelIndex + d + LEVELS.length) % LEVELS.length;
      app.level = LEVELS[app.levelIndex];
      app.audio.ui(d > 0);
      resetDemo();
    }
    if (/^[1-9]$/.test(k) && Number(k) <= LEVELS.length) {
      app.levelIndex = Number(k) - 1;
      app.level = LEVELS[app.levelIndex];
      app.audio.ui(true);
      resetDemo();
    }
    if (k === 'Enter') {
      if (app.screen === 'title') { app.screen = 'select'; app.audio.ui(true); resetDemo(); }
      else startRun(app.levelIndex);
    }
  } else if (app.screen === 'play') {
    if (k === 'Escape') { app.screen = 'pause'; app.audio.ui(false); }
    else if (k === 'v' || k === 'V') cycleView();
  } else if (app.screen === 'pause') {
    if (k === 'Escape') { app.screen = 'play'; app.audio.ui(true); }
    else if (k === 'v' || k === 'V') cycleView();
    else if (k === 'r' || k === 'R') startRun(app.levelIndex);
    else if (k === 'q' || k === 'Q') { app.screen = 'title'; resetDemo(); }
    else if (k === 'Enter') { app.screen = 'play'; }
  } else if (app.screen === 'results') {
    if (k === 'Enter') nextLevel();
    else if (k === 'r' || k === 'R') startRun(app.levelIndex);
    else if (k === 'q' || k === 'Q') { app.screen = 'title'; resetDemo(); }
  }
}
window.addEventListener('keydown', keyDown);
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function toLocal(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * W,
    y: ((e.clientY - r.top) / r.height) * H,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  app.audio.start();
  app.audio.resume();
  const p = toLocal(e);
  if (app.screen === 'title') {
    app.screen = 'select';
    app.audio.ui(true);
    resetDemo();
    return;
  }
  if (app.screen === 'select') {
    // click a card
    const lay = selectLayout(W);
    const rel = (p.x - lay.x0) % (lay.cw + lay.gap);
    const idx = Math.floor((p.x - lay.x0) / (lay.cw + lay.gap));
    if (p.x >= lay.x0 && idx >= 0 && idx < LEVELS.length && rel <= lay.cw && p.y > lay.y - 8 && p.y < lay.y + lay.ch) {
      if (idx === app.levelIndex) startRun(idx);
      else { app.levelIndex = idx; app.level = LEVELS[idx]; resetDemo(); app.audio.ui(true); }
      return;
    }
    return;
  }
  if (app.screen === 'play') {
    pointer.active = true;
    pointer.id = e.pointerId;
    pointer.ox = p.x;
    pointer.oy = p.y;
    pointer.x = p.x;
    pointer.y = p.y;
    canvas.setPointerCapture?.(e.pointerId);
  }
  if (app.screen === 'pause') {
    app.screen = 'play';
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointer.active || e.pointerId !== pointer.id) return;
  const p = toLocal(e);
  pointer.x = p.x;
  pointer.y = p.y;
});

function endPointer(e) {
  if (e.pointerId === pointer.id) {
    pointer.active = false;
    pointer.id = null;
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

function readInput() {
  const k = keys;
  let x = 0, y = 0;
  if (k.has('arrowleft') || k.has('a') || k.has('q')) x -= 1;
  if (k.has('arrowright') || k.has('d')) x += 1;
  if (k.has('arrowup') || k.has('w') || k.has('z')) y += 1;
  if (k.has('arrowdown') || k.has('s')) y -= 1;
  if (pointer.active) {
    x += clamp((pointer.x - pointer.ox) / 150, -1, 1);
    y += clamp(-(pointer.y - pointer.oy) / 150, -1, 1);
  }
  x = clamp(x, -1, 1);
  y = clamp(y, -1, 1);
  let boost = k.has('shift') || k.has(' ') || keys.has('space');
  let brake = k.has('control') || k.has('x');

  // Gamepad: left stick steers, A/RT boosts, B/LT brakes.
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    const gx = gp.axes[0] || 0, gy = gp.axes[1] || 0;
    if (Math.abs(gx) > 0.14) x += gx;
    if (Math.abs(gy) > 0.14) y -= gy;
    if ((gp.buttons[7] && gp.buttons[7].value > 0.3) || (gp.buttons[0] && gp.buttons[0].pressed)) boost = true;
    if ((gp.buttons[6] && gp.buttons[6].value > 0.3) || (gp.buttons[1] && gp.buttons[1].pressed)) brake = true;
    break;
  }
  x = clamp(x, -1, 1);
  y = clamp(y, -1, 1);
  return { x, y, boost, brake };
}

function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
}

// --- demo flight behind the menus ------------------------------------------------
function resetDemo() {
  app.demoField = ensureField(createField(app.level), app.level, 1200);
  app.demoState = createState(app.level, app.demoField);
  app.demoT = 0;
}

function updateDemo(dt) {
  if (!app.demoState) resetDemo();
  const s = app.demoState;
  ensureField(app.demoField, app.level, s.dist + 1400);
  const res = step(s, autopilot(s, app.demoField), dt, app.level, app.demoField);
  app.demoState = res.state;
  if (app.demoState.dist > 5000) resetDemo();
  app.state = app.demoState;
  app.field = app.demoField;
  syncCamera(dt, false);
}

// --- update ----------------------------------------------------------------------
function update(dt) {
  app.time += dt;
  if (app.frozen) return;

  if (app.screen === 'title' || app.screen === 'select') {
    updateDemo(dt);
    app.audio.setIdle();
    return;
  }

  if (app.screen === 'pause') return;

  if (app.screen === 'results') {
    return;
  }

  // play
  input = readInput();
  const s = app.state;
  const field = app.field;
  ensureField(field, app.level, s.dist + 1500);
  if (app.contrails.length === 0) app.contrails = [];

  const steps = Math.min(5, Math.max(1, Math.round(dt / FIXED)));
  const sub = dt / steps;
  let acc = 0;
  let cur = s;
  const events = [];
  for (let i = 0; i < steps; i += 1) {
    const res = step(cur, input, sub, app.level, field);
    cur = res.state;
    events.push(...res.events);
    acc += sub;
    if (cur.over) break;
  }
  app.state = cur;
  handleEvents(events);
  pruneField(field, cur.dist);
  syncCamera(dt);

  // contrails
  const planePos = planeScreen(cur);
  if (app.view !== 2 && Math.random() < 0.55) {
    app.contrails.push({
      x: planePos.x + (Math.random() - 0.5) * 40,
      y: planePos.y + 30,
      vx: (Math.random() - 0.5) * 18,
      vy: 40 + Math.random() * 30,
      r: 10 + Math.random() * 10,
      life: 1.5,
      max: 1.5,
    });
  }
  for (const c of app.contrails) {
    c.life -= dt; c.y += c.vy * dt; c.x += c.vx * dt; c.r += dt * 46;
  }
  app.contrails = app.contrails.filter((c) => c.life > 0);
  app.popups.update(dt);
  app.bursts.update(dt);

  app.audio.setFlight(cur.speed / cur.cruise, cur.boosting);

  if (cur.over) {
    app.endTimer += dt;
    if (app.endTimer > 1.15) finishRun();
  }
}

function planeScreen(s) {
  const rollPx = s.roll * 46;
  if (app.view === 1) {
    // Plan large : l'appareil est plus loin, plus petit, plus haut dans le cadre.
    return {
      x: W / 2 + rollPx * 0.8,
      y: H * 0.645 - s.pitch * 26 + Math.sin(app.time * 2.1) * 1.2,
      scale: 0.98,
    };
  }
  return {
    x: W / 2 + rollPx,
    y: H * 0.705 - s.pitch * 34 + Math.sin(app.time * 2.1) * 1.6,
    scale: 1.34,
  };
}

const VIEW_NAMES = ['Poursuite', 'Plan large', 'Cockpit'];

function cycleView() {
  app.view = (app.view + 1) % 3;
  app.popups.add(VIEW_NAMES[app.view].toUpperCase(), W / 2, H * 0.2, {
    color: '#eafffb', size: 18, weight: 800, life: 1.0,
  });
  app.audio.ui(true);
}

/** Cockpit view: canopy frame + reticle locked on the flight axis (Valley Flight 2000). */
function drawCockpit(ctx, cam) {
  const w = W, h = H;
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,14,0.93)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, 50); ctx.lineTo(0, 50); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 50); ctx.lineTo(120, 50); ctx.lineTo(44, h - 122); ctx.lineTo(0, h - 122); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w, 50); ctx.lineTo(w - 120, 50); ctx.lineTo(w - 44, h - 122); ctx.lineTo(w, h - 122); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, h - 122); ctx.lineTo(330, h - 98); ctx.lineTo(w / 2, h - 72);
  ctx.lineTo(w - 330, h - 98); ctx.lineTo(w, h - 122); ctx.lineTo(w, h); ctx.lineTo(0, h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,255,0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(120, 50); ctx.lineTo(44, h - 122); ctx.lineTo(330, h - 98); ctx.lineTo(w / 2, h - 72);
  ctx.lineTo(w - 330, h - 98); ctx.lineTo(w - 44, h - 122); ctx.lineTo(w - 120, 50);
  ctx.stroke();
  const cx = cam.W / 2 + cam.sx;
  const cy = cam.hz + cam.sy;
  ctx.strokeStyle = 'rgba(160,255,240,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 36, cy); ctx.lineTo(cx - 13, cy);
  ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 36, cy);
  ctx.moveTo(cx, cy - 36); ctx.lineTo(cx, cy - 13);
  ctx.moveTo(cx, cy + 13); ctx.lineTo(cx, cy + 36);
  ctx.stroke();
  ctx.fillStyle = 'rgba(160,255,240,0.9)';
  ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function handleEvents(events) {
  const s = app.state;
  const cam = app.camera;
  for (const e of events) {
    if (e.type === 'thread') {
      const px = W / 2 + (e.ring.ox - s.camX) * 30;
      const py = H * 0.46 - (e.ring.oy - s.camY) * 26;
      const ptsTotal = e.total ?? e.points;
      app.popups.add(`+${ptsTotal}`, px, py, {
        color: e.gold ? '#ffe89a' : '#eafffb', size: e.gold ? 34 : 26,
      });
      if (e.gold) app.popups.add('ANNEAU D\u2019OR', px, py - 34, { color: '#ffd45c', size: 15, weight: 800, life: 1.3 });
      if (e.perfect) app.popups.add('PLEIN AXE', px, py - (e.gold ? 54 : 32), { color: '#9ff5e8', size: 14, weight: 800, life: 1.1 });
      app.audio.ring(e.gold);
      if (e.gold && navigator.vibrate) navigator.vibrate(14);
      s.shake = Math.min(1, s.shake + (e.gold ? 0.35 : 0.14));
      app.bursts.ring(W / 2, H * 0.47, {
        color: e.gold ? 'rgba(255,220,120,1)' : 'rgba(190,255,246,1)',
        r0: 40, r1: e.gold ? 320 : 230, width: e.gold ? 9 : 6, life: 0.5,
      });
      app.bursts.sparks(W / 2, H * 0.47, e.gold ? 26 : 14, e.gold ? 'rgba(255,224,140,1)' : 'rgba(200,255,248,1)');
    } else if (e.type === 'graze') {
      app.popups.add(`FRÔLÉ +${e.points}`, W / 2 + (e.ring.ox - s.camX) * 30, H * 0.43, {
        color: '#9ff5e8', size: 17, weight: 700, life: 0.9,
      });
      app.audio.graze();
      app.bursts.sparks(W / 2 + (e.ring.ox - s.camX) * 30, H * 0.45, 8, 'rgba(160,245,232,1)');
    } else if (e.type === 'miss') {
      app.popups.add('RATÉ', W / 2 + (e.ring.ox - s.camX) * 26, H * 0.42, {
        color: '#ff9a8f', size: 20, weight: 800, life: 0.9,
      });
    } else if (e.type === 'chainLost') {
      app.popups.add(`CHAÎNE PERDUE · ${e.combo}`, W / 2, H * 0.34, {
        color: '#ffb3a6', size: 16, weight: 700, life: 1.2,
      });
    } else if (e.type === 'hit') {
      app.popups.add(`−${Math.round(e.penalty)} s`, W / 2, H * 0.45, {
        color: '#ff7b6b', size: 32, weight: 900, life: 1.1,
      });
      app.audio.hit();
      if (navigator.vibrate) navigator.vibrate(60);
      app.bursts.sparks(W / 2, H * 0.56, 22, 'rgba(255,150,110,1)');
      app.bursts.ring(W / 2, H * 0.56, { color: 'rgba(255,120,90,1)', r0: 20, r1: 260, width: 8, life: 0.45 });
    }
  }
  if (events.some((e) => e.type === 'thread')) app.audio.resume();
}

function finishRun() {
  const results = computeResults(app, app.state);
  const key = app.level.id;
  const prev = app.bests[key] || 0;
  results.record = results.score > prev;
  if (results.record) {
    app.bests[key] = results.score;
    saveBests();
  }
  app.results = results;
  app.campaign[app.levelIndex] = results.score;
  app.campaignScore = app.campaign.reduce((a, b) => a + (b || 0), 0);
  app.campaignDone = app.campaign.filter((x) => x > 0).length === LEVELS.length;
  app.screen = 'results';
  app.audio.fanfare();
}

function nextLevel() {
  if (app.levelIndex < LEVELS.length - 1) {
    startRun(app.levelIndex + 1);
  } else {
    app.campaign = [];
    app.campaignScore = 0;
    app.campaignDone = false;
    startRun(0);
  }
}

// --- render ----------------------------------------------------------------------
function render() {
  const cam = app.camera;
  const level = app.level;
  const s = app.state;
  const pOn = PERF.on;
  const pStart = pOn ? performance.now() : 0;
  let pt = pStart;
  ctx.save();
  ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);

  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, W, H);

  if (!s || !app.field) {
    ctx.restore();
    return;
  }

  if (app.bloom.enabled) app.bloom.begin();
  const nextRing = nearestRing(app.field, s.dist, 320);
  const view = { ...s, nextRingId: nextRing ? nextRing.id : -1 };

  // Bank the world with the aircraft: the horizon tilts into turns, the jet and the
  // HUD stay level. Overscan 1.16 covers the corners the rotation uncovers.
  // Lower tiers keep a smaller overscan (fewer pixels) and a gentler tilt to match it.
  const tilt = Q.tier >= 2 ? 0.13 : 0.055;
  const bank = -cam.roll * tilt;
  const osc = Q.tier >= 2 ? 1.16 : 1.08;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(bank);
  ctx.scale(osc, osc);
  ctx.translate(-W / 2, -H / 2);
  drawWorld(ctx, cam, level, app.field, view, app.time, app.bloom.enabled ? app.bloom.ctx : null);
  if (app.screen !== 'title' && app.screen !== 'select') drawContrails(ctx, app.contrails);
  pt = pmark('world', pt);
  app.bloom.composite(ctx, 0.5);
  ctx.restore();
  pt = pmark('bloom', pt);

  if (app.screen !== 'title' && app.screen !== 'select' && app.view !== 2) {
    const p = planeScreen(s);
    drawPlane(ctx, {
      x: p.x, y: p.y, scale: p.scale, roll: s.roll, pitch: s.pitch,
      speed: s.speed, cruise: s.cruise, boosting: s.boosting,
      time: app.time, accent: level.ring.light, level, bloom: app.bloom.enabled ? app.bloom.ctx : null,
      damage: s.hits > 0 ? Math.min(1, s.hits * 0.3) : 0,
    });
  }
  pt = pmark('plane', pt);

  // speed streaks and atmosphere
  const speedFactor = clamp((s.speed / s.cruise - 0.55) * 1.15, 0, 1);
  app.post.drawStreaks(ctx, cam, speedFactor * (level.speedSense || 1));
  app.post.drawVignette(ctx, W, H, 1);
  app.post.drawGrain(ctx, W, H, app.quality === 'low' ? 0 : 0.032);
  if (s.hitFlash > 0.01) app.post.drawHit(ctx, W, H, s.hitFlash);
  if (s.flash > 0.01) app.post.drawFlash(ctx, W, H, s.flash * 0.5, level.ring.spark);
  pt = pmark('post', pt);

  app.popups.draw(ctx);
  app.bursts.draw(ctx);
  if (app.view === 2 && (app.screen === 'play' || app.screen === 'pause')) drawCockpit(ctx, cam);
  pt = pmark('fx', pt);

  if (app.screen === 'play' || app.screen === 'pause') {
    drawHud(ctx, { state: s, level, cam, time: app.time });
  }
  pt = pmark('hud', pt);

  if (app.screen === 'title') drawTitle(ctx, cam, app);
  else if (app.screen === 'select') drawSelect(ctx, cam, app);
  else if (app.screen === 'pause') drawPause(ctx, cam, app);
  else if (app.screen === 'results' && app.results) drawResults(ctx, cam, app);
  pt = pmark('ui', pt);

  if (app.fade > 0.001) {
    ctx.fillStyle = `rgba(3,6,12,${clamp(app.fade, 0, 1)})`;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
  if (pOn) { pmark('total', pStart); pflush(); }
}

// --- adaptive quality --------------------------------------------------------------
// Measured frame time (EMA), not a guess: after a 12-frame warm-up a slow device drops
// a tier (two if it is below ~18 fps); a tier is only regained after ~9 clean checks.
const AUTO = { ema: 0, frames: 0, good: 0, cap: 2, manual: false };
function setAutoTier(t, save = true) {
  app.tier = t;
  AUTO.frames = 0;
  AUTO.ema = 0;
  AUTO.good = 0;
  applyTier();
  if (save) saveSettings();
}
function autoQuality(rawDt) {
  if (app.frozen || AUTO.manual) return;
  if (!(rawDt > 0) || rawDt > 0.5) { AUTO.frames = 0; return; } // ignore tab switches
  AUTO.ema = AUTO.ema ? AUTO.ema * 0.84 + rawDt * 0.16 : rawDt;
  AUTO.frames += 1;
  if (AUTO.frames < 12) return;
  const ms = AUTO.ema * 1000;
  if (ms <= 60 && AUTO.frames < 24) return;
  AUTO.frames = 0;
  if (ms > 24 && app.tier > 0) {            // under ~42 fps: drop
    const drop = ms > 55 ? 2 : 1;
    AUTO.cap = Math.max(0, app.tier - drop);
    AUTO.good = 0;
    setAutoTier(AUTO.cap);
  } else if (ms < 18.5 && app.tier < AUTO.cap) {
    AUTO.good += 1;
    if (AUTO.good >= 9) setAutoTier(app.tier + 1);
  } else {
    AUTO.good = 0;
  }
}

// --- loop ------------------------------------------------------------------------
let last = 0;
function frame(now) {
  if (!last) last = now;
  let dt = (now - last) / 1000;
  last = now;
  const rawDt = dt;
  dt = Math.min(dt, 0.05);

  if (app.fade > 0) app.fade = Math.max(0, app.fade - dt * 1.6);

  autoQuality(rawDt);

  update(dt);
  render();
  requestAnimationFrame(frame);
}

// --- boot ------------------------------------------------------------------------
function setupShots() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  app.frozen = true;
  app.fade = 0;
  app.time = 11.4;
  const lvl = Number(params.get('level') || 0);
  const viewParam = Number(params.get('view'));
  if (viewParam === 1 || viewParam === 2) app.view = viewParam;
  if (shot === 'title') {
    resetDemo();
    simulate(app.demoState, app.demoField, 18);
    app.state = app.demoState;
    app.field = app.demoField;
    app.screen = 'title';
    app.camera = makeCamera();
    syncCamera(1, true);
  } else if (shot === 'select') {
    resetDemo();
    simulate(app.demoState, app.demoField, 18);
    app.state = app.demoState;
    app.field = app.demoField;
    app.screen = 'select';
    app.camera = makeCamera();
    syncCamera(1, true);
  } else if (shot === 'play') {
    startRun(clamp(lvl, 0, LEVELS.length - 1), { simulateSeconds: 26, silent: true });
    app.camera = makeCamera();
    syncCamera(1, true);
  } else if (shot === 'bank') {
    startRun(clamp(lvl, 0, LEVELS.length - 1), { simulateSeconds: 26, silent: true });
    app.state.roll = -0.58;
    app.camera = makeCamera();
    syncCamera(1, true);
    app.camera.roll = -0.58;
    app.camera.focal = FOCAL * 0.94;
  } else if (shot === 'ring') {
    startRun(clamp(lvl, 0, LEVELS.length - 1), { silent: true });
    simulate(app.state, app.field, 24);
    simulate(app.state, app.field, 90, (st) => {
      const r = nearestRing(app.field, st.dist, 60);
      return !!r && (r.z - st.dist) < 10.5 && (r.z - st.dist) > 8.2 && Math.abs(r.ox - st.camX) < 0.7;
    });
    app.camera = makeCamera();
    syncCamera(1, true);
  } else if (shot === 'end') {
    startRun(clamp(lvl, 0, LEVELS.length - 1), { silent: true });
    simulate(app.state, app.field, 140);
    app.state.over = true;
    app.results = computeResults(app, app.state);
    app.results.record = true;
    app.screen = 'results';
    app.camera = makeCamera();
    syncCamera(1, true);
  } else {
    return false;
  }
  app.fade = 0;
  return true;
}

function boot() {
  const params = new URLSearchParams(location.search);
  PERF.on = params.has('perf');
  resOverride = clamp(Number(params.get('res')) || 1, 0.3, 1);
  const saved = loadSettings();
  if (Number.isInteger(saved.tier)) app.tier = clamp(saved.tier, 0, 2);
  const forced = params.get('quality');
  if (forced && TIERS.includes(forced)) {
    app.tier = TIERS.indexOf(forced);
    AUTO.cap = app.tier;
    AUTO.manual = true;
  }
  app.muted = !!saved.muted;
  app.audio.setMuted(app.muted);
  applyTier();
  app.fade = 0;
  app.level = LEVELS[app.levelIndex];
  resetDemo();
  if (!setupShots()) {
    app.screen = 'title';
    app.time = 0;
  }
  requestAnimationFrame(frame);
}

boot();

// Test hook: lets an automated check read the live state without touching gameplay.
window.__alizes = app;

// HANGAR (v6.0): only active in the single-file game.html where tools/build-hangar.mjs injected window.__HANGAR__.
setupHangar(app);
