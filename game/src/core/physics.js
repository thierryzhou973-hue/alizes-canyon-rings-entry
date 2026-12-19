// Flight physics and collision judgement. Pure: no canvas, no clock, no randomness.
// `step` takes a state and returns { state, events } so the whole game can be
// replayed from a seed in tests (tests/physics.test.mjs).
import { clamp, lerp } from './mathx.js';
import { LANE, RING_R } from './levels.js';
import {
  BOOST_PER_GRAZE, BOOST_PER_RING, TIME_PER_GOLD, TIME_PER_HIT, TIME_PER_RING,
  grazeScore, levelDistance, multiplier, precisionBonus, ringScore,
} from './scoring.js';

export function createState(level, field) {
  return {
    levelId: level.id,
    dist: 0,
    prevDist: 0,
    prevCamX: 0,
    prevCamY: 0,
    camX: 0,
    camY: 0,
    roll: 0,
    pitch: 0,
    speed: level.cruise * 0.55,
    cruise: level.cruise,
    boost: 0.55,
    heat: 0,
    boosting: false,
    timeLeft: level.timeLimit,
    goal: levelDistance(level),
    score: 0,
    combo: 0,
    bestCombo: 0,
    rings: 0,
    golds: 0,
    grazes: 0,
    misses: 0,
    hits: 0,
    precision: 0,
    over: false,
    elapsed: 0,
    shake: 0,
    flash: 0,
    hitFlash: 0,
  };
}

const APPROACH_LAT = 6.4;   // world units / second of pure lateral travel
const APPROACH_VERT = 4.3;
const SPEED_RESPONSE = 1.9; // how fast the airframe chases its target speed

/**
 * Advance the flight by dt seconds.
 * @param {object} s previous state (not mutated)
 * @param {{x:number,y:number,boost:boolean,brake:boolean}} input steering in -1..1
 * @param {number} dt seconds, already clamped by the caller
 * @param {object} level level definition
 * @param {object} field ring/hazard field (mutated only for judging flags)
 */
export function step(s, input, dt, level, field) {
  const n = { ...s };
  const ev = [];
  n.prevDist = s.dist;
  n.prevCamX = s.camX;
  n.prevCamY = s.camY;
  n.elapsed = s.elapsed + dt;

  // --- engine ---------------------------------------------------------------
  const wantsBoost = !!input.boost && s.heat < 0.98 && s.boost > 0.02 && !s.over;
  n.boosting = wantsBoost;
  const target = s.over ? 0 : wantsBoost
    ? s.cruise * 1.85
    : input.brake ? s.cruise * 0.62 : s.cruise;
  const k = 1 - Math.exp(-dt * SPEED_RESPONSE);
  n.speed = lerp(s.speed, target, k);
  if (n.speed < 0.01 && s.over) n.speed = 0;

  if (wantsBoost) {
    n.boost = clamp(s.boost - dt * 0.42, 0, 1);
    n.heat = clamp(s.heat + dt * 0.30, 0, 1);
  } else {
    n.heat = clamp(s.heat - dt * 0.34, 0, 1);
    n.boost = clamp(s.boost + dt * 0.03, 0, 1);
  }

  // --- attitude -------------------------------------------------------------
  const ax = clamp(input.x, -1, 1);
  const ay = clamp(input.y, -1, 1);
  n.camX = clamp(s.camX + ax * APPROACH_LAT * dt * (1 + (n.speed / s.cruise - 1) * 0.15), -LANE.x, LANE.x);
  n.camY = clamp(s.camY + ay * APPROACH_VERT * dt, -LANE.y, LANE.y);
  n.roll = lerp(s.roll, ax * 0.62, 1 - Math.exp(-dt * 9));
  n.pitch = lerp(s.pitch, ay * 0.42, 1 - Math.exp(-dt * 7));

  // --- forward motion -------------------------------------------------------
  n.dist = s.dist + n.speed * dt;

  // --- judgement ------------------------------------------------------------
  const span = n.dist - s.dist;
  const at = (z) => (span <= 1e-9 ? 1 : clamp((z - s.dist) / span, 0, 1));
  const crossX = (t) => lerp(s.camX, n.camX, t);
  const crossY = (t) => lerp(s.camY, n.camY, t);

  for (const ring of field.rings) {
    if (ring.judged) continue;
    if (ring.z <= s.dist) continue;           // already behind us at the start of the step
    if (ring.z > n.dist + 0.001) continue;     // still ahead
    const t = at(ring.z);
    const dx = crossX(t) - ring.ox;
    const dy = crossY(t) - ring.oy;
    const d = Math.hypot(dx, dy);
    const gold = !!ring.gold;
    if (d <= ring.r * 0.90) {
      ring.judged = true;
      ring.result = 'thread';
      const pts = ringScore(n.combo, gold);
      const ratio = d / (ring.r * 0.90);
      const extra = precisionBonus(pts, ratio);
      n.precision += extra;
      n.score += pts + extra;
      n.combo += 1;
      n.bestCombo = Math.max(n.bestCombo, n.combo);
      n.rings += 1;
      if (gold) n.golds += 1;
      n.timeLeft += gold ? TIME_PER_GOLD : TIME_PER_RING;
      n.boost = clamp(n.boost + BOOST_PER_RING, 0, 1);
      n.flash = 1;
      ev.push({
        type: 'thread', ring, points: pts, precision: extra, total: pts + extra, perfect: ratio < 0.22,
        gold, x: ring.ox, y: ring.oy, z: ring.z, mult: multiplier(n.combo),
      });
    } else if (d <= ring.r * 1.62) {
      ring.judged = true;
      ring.result = 'graze';
      const pts = grazeScore(n.combo);
      n.score += pts;
      n.combo += 1;
      n.bestCombo = Math.max(n.bestCombo, n.combo);
      n.grazes += 1;
      n.boost = clamp(n.boost + BOOST_PER_GRAZE, 0, 1);
      ev.push({ type: 'graze', ring, points: pts, x: (ring.ox + crossX(t)) / 2, y: (ring.oy + crossY(t)) / 2, z: ring.z });
    } else {
      ring.judged = true;
      ring.result = 'miss';
      n.misses += 1;
      if (n.combo >= 3) ev.push({ type: 'chainLost', combo: n.combo });
      n.combo = 0;
      ev.push({ type: 'miss', ring, x: ring.ox, y: ring.oy, z: ring.z });
      break;
    }
  }

  for (const hz of field.hazards) {
    if (hz.hit) continue;
    if (hz.z <= s.dist || hz.z > n.dist + 0.001) continue;
    const t = at(hz.z);
    const dx = Math.abs(crossX(t) - hz.ox);
    const dy = Math.abs(crossY(t) - hz.oy);
    if (dx < hz.w + 0.28 && dy < hz.h * 0.55 + 0.3) {
      hz.hit = true;
      hz.struckAt = n.elapsed;
      n.hits += 1;
      n.combo = 0;
      n.timeLeft -= TIME_PER_HIT;
      n.speed = Math.max(n.speed * 0.55, 12);
      n.shake = Math.min(1, n.shake + 1);
      n.hitFlash = 1;
      ev.push({ type: 'hit', hazard: hz, x: hz.ox, y: hz.oy, z: hz.z, penalty: TIME_PER_HIT });
    }
  }

  // --- clock and arrival ----------------------------------------------------
  n.timeLeft = Math.max(0, n.timeLeft - dt);
  if (n.timeLeft <= 0 || n.dist >= s.goal) n.over = true;

  n.shake = Math.max(0, n.shake - dt * 2.6);
  n.flash = Math.max(0, n.flash - dt * 3.2);
  n.hitFlash = Math.max(0, n.hitFlash - dt * 1.6);
  return { state: n, events: ev };
}

/** A ring counts as threadable for the autopilot used by the attract screen. */
export function nearestRing(field, dist, lookahead = 240) {
  let best = null;
  let bestZ = Infinity;
  for (const r of field.rings) {
    if (r.judged || r.z <= dist) continue;
    if (r.z - dist > lookahead) continue;
    if (r.z < bestZ) { bestZ = r.z; best = r; }
  }
  return best;
}

/** Steering that flies through the next ring. Used by the title-screen demo. */
export function autopilot(state, field) {
  const target = nearestRing(field, state.dist);
  if (!target) return { x: 0, y: 0, boost: false, brake: false };
  const lead = clamp((target.z - state.dist) / 150, 0.2, 1);
  const dx = target.ox - state.camX;
  const dy = target.oy - state.camY;
  return {
    x: clamp(dx * 1.6 * (1.2 - lead), -1, 1),
    y: clamp(dy * 1.5 * (1.2 - lead), -1, 1),
    boost: false,
    brake: false,
  };
}

export { RING_R };
