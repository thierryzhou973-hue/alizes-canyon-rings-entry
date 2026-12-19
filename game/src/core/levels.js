// Three hand-tuned levels plus the deterministic ring field that feeds them.
// Pure data and pure functions: no canvas, no DOM, tested by tests/levels.test.mjs.
//
// World convention: the plane flies toward +Z, the camera sits at z = 0 and the
// camera offset (camX lateral, camY vertical, up positive) is what the player steers.
// A ring at depth d = z - dist has offset (ox, oy) from the flight axis.
import { clamp, mulberry32 } from './mathx.js';

export const RING_R = 2.35;          // ring radius, world units
export const LANE = { x: 3.6, y: 2.4 }; // camera limits, world units
const RING_X = 2.55;                 // rings never stray past this, so they stay inside the canyon

export const LEVELS = [
  {
    id: 'canyon',
    number: 1,
    title: 'Canyon of Rings',
    subtitle: 'Dawn over the red canyon',
    seed: 1101,
    timeLimit: 90,
    cruise: 40,
    difficulty: 1,
    sky: [
      [0, '#080a24'], [0.22, '#3a1450'], [0.44, '#8d2a4e'],
      [0.62, '#d1483a'], [0.78, '#f5813c'], [0.92, '#ffb457'], [1, '#ffd987'],
    ],
    fog: '#e2703f',
    haze: '#ffb066',
    sun: { x: 0.18, y: 0.30, r: 0.085, core: '#fff6cf', halo: '#ffb45a' },
    rock: ['#4d1029', '#6b1730', '#8c2233', '#ad3231', '#c94730', '#e06436', '#f08744'],
    rockLight: '#ffc27a',
    rockDark: '#2c0716',
    floor: ['#d96a33', '#a83a26', '#5d1719'],
    salt: '#fff8e8',
    saltShade: '#eadcc6',
    river: ['#04303d', '#0d8f9e', '#37e6d6', '#c9fffa'],
    ring: { body: '#6b3a0c', lit: '#ffd15c', spark: '#fff6d0', light: '#ffb45c' },
    stars: 0.55,
    aurora: false,
    goldChance: 0.1,
    speedSense: 1,
  },
  {
    id: 'salt',
    number: 2,
    title: 'Salt Mirror',
    subtitle: 'Noon on the white flats',
    seed: 2202,
    timeLimit: 85,
    cruise: 46,
    difficulty: 1.25,
    sky: [
      [0, '#0d2a55'], [0.3, '#2f6fa6'], [0.55, '#67a8c9'],
      [0.72, '#a8d5e2'], [0.88, '#dcf1f2'], [1, '#f4fbfa'],
    ],
    fog: '#cfe6ee',
    haze: '#eaf7f8',
    sun: { x: 0.5, y: 0.16, r: 0.055, core: '#ffffff', halo: '#ffe9b0' },
    rock: ['#3a5a74', '#4d7794', '#6b96ae', '#8fb4c6', '#b3ccd8', '#d3e4ea', '#eaf4f6'],
    rockLight: '#ffffff',
    rockDark: '#1d3346',
    floor: ['#f7fdfd', '#dceef2', '#a9cbd8'],
    salt: '#ffffff',
    saltShade: '#cfe6ee',
    river: ['#12586b', '#2f97a8', '#7fdbdd', '#f0ffff'],
    ring: { body: '#8a5a10', lit: '#ffd86b', spark: '#fffbe8', light: '#ff8a5c' },
    stars: 0,
    aurora: false,
    goldChance: 0.14,
    speedSense: 1.1,
  },
  {
    id: 'night',
    number: 3,
    title: 'Night Descent',
    subtitle: 'Bioluminescent water, no moon',
    seed: 3303,
    timeLimit: 95,
    cruise: 50,
    difficulty: 1.5,
    sky: [
      [0, '#01030a'], [0.25, '#061029'], [0.48, '#0a1c3f'],
      [0.66, '#13264f'], [0.82, '#1b3a63'], [1, '#2b5a7a'],
    ],
    fog: '#123a5c',
    haze: '#3f8fb0',
    sun: { x: 0.78, y: 0.22, r: 0.035, core: '#eaf6ff', halo: '#7fb8ff' },
    rock: ['#0a1226', '#111c38', '#182a4c', '#22385f', '#2c4772', '#3a5a86', '#4b7099'],
    rockLight: '#8fd8ff',
    rockDark: '#02060f',
    floor: ['#0d2240', '#0a1730', '#050b1a'],
    salt: '#12354e',
    saltShade: '#0b2236',
    river: ['#021a2a', '#0a5a7a', '#2ff0e0', '#d8fffb'],
    ring: { body: '#0d3a4a', lit: '#3ef0e0', spark: '#f0fffe', light: '#ff5fa8' },
    stars: 1.6,
    aurora: true,
    goldChance: 0.12,
    speedSense: 1.25,
  },
  {
    id: 'city',
    number: 4,
    title: 'Mega City',
    subtitle: 'Néon sur l\u2019avenue au crépuscule',
    seed: 4404,
    timeLimit: 100,
    cruise: 54,
    difficulty: 1.65,
    theme: 'city',       // quartier de tours à la place du canyon (fusion khymera / vfpv)
    noRiver: true,
    sky: [
      [0, '#070b1e'], [0.28, '#191a48'], [0.5, '#48225f'],
      [0.68, '#9c3760'], [0.84, '#e86f4a'], [1, '#ffc06a'],
    ],
    fog: '#7a3a66',
    haze: '#ff9a6a',
    sun: { x: 0.72, y: 0.27, r: 0.07, core: '#fff1d0', halo: '#ff8a5c' },
    rock: ['#121729', '#1a213c', '#232e50', '#2e3c66', '#3b4e80', '#4c6498', '#607fb4'],
    rockLight: '#a6dcff',
    rockDark: '#060912',
    floor: ['#232a3c', '#161c2c', '#090d17'],
    salt: '#3a4460',
    saltShade: '#2a3248',
    river: ['#0a1a33', '#1c3f66', '#55f0ff', '#e8ffff'],
    ring: { body: '#0b2a4a', lit: '#55f0ff', spark: '#f0ffff', light: '#ff5fa8' },
    stars: 1.25,
    aurora: false,
    goldChance: 0.13,
    speedSense: 1.35,
    win: '#ffd58a',      // fenêtres allumées (chaud)
    win2: '#7fe8ff',     // néons froids
  },
];

export function levelAt(index) {
  return LEVELS[clamp(index, 0, LEVELS.length - 1)];
}

/** The intended flight line at depth z: smooth, so consecutive rings stay reachable. */
export function pathAt(level, z) {
  const s = level.seed * 0.01;
  const x = 2.05 * Math.sin(z * 0.028 + s) + 1.15 * Math.sin(z * 0.011 + s * 2.1 + 1.7);
  const y = 0.95 * Math.sin(z * 0.021 + s * 1.7 + 0.6) + 0.35 * Math.sin(z * 0.047 + s);
  return { x: clamp(x, -LANE.x + 1.4, LANE.x - 1.4), y: clamp(y, -LANE.y + 1.1, LANE.y - 1.1) };
}

export function createField(level, seed = level.seed) {
  return { rings: [], hazards: [], nextZ: 62, index: 0, rng: mulberry32(seed) };
}

/** How far apart rings sit, in world units: it tightens as the run goes on. */
export function ringGap(level, index) {
  const ramp = clamp(index / 26, 0, 1);
  const base = 74 - 26 * ramp;
  return base / level.difficulty;
}

/** Fill the field up to `uptoZ`. Deterministic in (level, seed, uptoZ). */
export function ensureField(field, level, uptoZ) {
  const rng = field.rng;
  let guard = 0;
  while (field.nextZ < uptoZ && guard++ < 4000) {
    const z = field.nextZ;
    const p = pathAt(level, z);
    const jitter = (rng() - 0.5) * 0.5;
    const r = RING_R;
    field.rings.push({
      id: field.index,
      z,
      ox: clamp(p.x + jitter, -RING_X, RING_X),
      oy: clamp(p.y + (rng() - 0.5) * 0.35, -LANE.y + 0.9, LANE.y - 0.9),
      r,
      gold: rng() < level.goldChance,
      judged: false,
      result: null,        // 'thread' | 'graze' | 'miss'
    });
    // A hazard now and then, always off the intended line so the run stays fair.
    if (field.index > 3 && rng() < 0.34) {
      const side = rng() < 0.5 ? -1 : 1;
      const off = 3.4 + rng() * 1.2;
      const hz = z + ringGap(level, field.index) * (0.35 + rng() * 0.3);
      const hp = pathAt(level, hz);
      let ox = hp.x + side * off;
      const limit = 5.0;
      if (ox > limit) ox = limit;
      if (ox < -limit) ox = -limit;
      // If clamping dragged the hazard back onto the fairway, drop it entirely.
      if (Math.abs(ox - hp.x) > 2.6) {
        field.hazards.push({
          id: field.index,
          z: hz,
          ox,
          oy: clamp(hp.y + (rng() - 0.5) * 1.0, -LANE.y - 0.4, LANE.y + 0.4),
          w: 0.55 + rng() * 0.35,
          h: 1.1 + rng() * 1.5,
          hit: false,
        });
      }
    }
    field.nextZ += ringGap(level, field.index);
    field.index += 1;
  }
  return field;
}

/** Drop what is safely behind the plane so the arrays stay small over a long run. */
export function pruneField(field, dist) {
  if (field.rings.length > 64) field.rings = field.rings.filter((r) => r.z > dist - 40);
  if (field.hazards.length > 64) field.hazards = field.hazards.filter((h) => h.z > dist - 40);
  return field;
}
