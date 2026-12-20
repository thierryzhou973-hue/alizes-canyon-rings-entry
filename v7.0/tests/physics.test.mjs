// Flight physics: rings, gates, stars, barrel roll, hull, traffic, crash.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, createField, ensureField } from '../src/core/levels.js';
import { ROLL_CD, ROLL_TIME, autopilot, createState, nearestRing, step } from '../src/core/physics.js';
import { TIME_PER_HIT } from '../src/core/scoring.js';

const FIXED = 1 / 120;
const IDLE = { x: 0, y: 0, boost: false, brake: false, roll: false };

function fresh(levelIndex = 0) {
  const level = LEVELS[levelIndex];
  const field = ensureField(createField(level), level, 1400);
  return { level, field, state: createState(level, field) };
}

test('createState carries fusion stats', () => {
  const { level, state } = fresh();
  assert.equal(state.hull, level.hull);
  assert.equal(state.maxHull, level.hull);
  assert.equal(state.stars, 0);
  assert.equal(state.gates, 0);
  assert.equal(state.crashed, false);
  assert.equal(state.rollT, 0);
});

test('threading a ring pays points, time and combo', () => {
  const { level, field, state } = fresh();
  const ring = field.rings[0];
  state.dist = ring.z - 0.01;
  state.camX = ring.ox;
  state.camY = ring.oy;
  const { state: n, events } = step(state, IDLE, FIXED, level, field);
  assert.equal(ring.result, 'thread');
  assert.ok(n.score >= 100, `score ${n.score}`);
  assert.equal(n.combo, 1);
  assert.equal(n.rings, 1);
  assert.ok(events.some((e) => e.type === 'thread'));
});

test('missing a ring resets the chain', () => {
  const { level, field, state } = fresh();
  // synthetic ring straight ahead but on the far wall: crossing is a miss
  const ring = { id: 999, z: state.dist + 5, ox: -3.4, oy: 0, r: 2.35, gold: false, judged: false, result: null };
  field.rings.unshift(ring);
  state.dist = ring.z - 0.1; // the step crosses it (speed ≈ 22 u/s × 1/120 s)
  state.camX = 3.6;
  state.camY = 0;
  state.combo = 5;
  const { state: n } = step(state, IDLE, FIXED, level, field);
  assert.equal(ring.result, 'miss');
  assert.equal(n.combo, 0);
  assert.equal(n.misses, 1);
});

test('hazard hit costs time, hull and combo', () => {
  const { level, field, state } = fresh();
  const hz = field.hazards[0];
  assert.ok(hz, 'field has a hazard');
  state.dist = hz.z - 0.01;
  state.camX = hz.ox;
  state.camY = hz.oy;
  state.combo = 4;
  const before = state.hull;
  const { state: n, events } = step(state, IDLE, FIXED, level, field);
  assert.equal(hz.hit, true);
  assert.equal(n.hull, before - 1);
  assert.equal(n.combo, 0);
  assert.ok(n.timeLeft <= level.timeLimit - TIME_PER_HIT + 1e-6);
  assert.ok(events.some((e) => e.type === 'hit' && e.kind === 'rock'));
  assert.ok(n.grace > 0, 'grace window after a hit');
});

test('barrel roll gives i-frames through a hazard', () => {
  const { level, field, state } = fresh();
  const hz = field.hazards[0];
  state.dist = hz.z - 0.01;
  state.camX = hz.ox;
  state.camY = hz.oy;
  state.rollCd = 0;
  const { state: n, events } = step(state, { ...IDLE, roll: true }, FIXED, level, field);
  assert.ok(events.some((e) => e.type === 'barrel'));
  assert.ok(n.rollT > ROLL_TIME - 2 * FIXED);
  assert.equal(n.hull, state.hull, 'no hull damage while rolling');
  assert.ok(n.score >= 75);
});

test('barrel roll has a cooldown', () => {
  const { level, field, state } = fresh();
  state.rollT = 0;
  state.rollCd = ROLL_CD;
  const { state: n } = step(state, { ...IDLE, roll: true }, FIXED, level, field);
  assert.equal(n.rollT, 0, 'no re-roll during cooldown');
  assert.ok(n.rollCd > ROLL_CD - 2 * FIXED);
});

test('rolling decays over ROLL_TIME', () => {
  const { level, field, state } = fresh();
  state.rollCd = 0;
  let s = step(state, { ...IDLE, roll: true }, FIXED, level, field).state;
  assert.ok(s.rollT > 0);
  const steps = Math.ceil(ROLL_TIME / FIXED) + 5;
  for (let i = 0; i < steps; i += 1) s = step(s, IDLE, FIXED, level, field).state;
  assert.equal(s.rollT, 0);
});

test('star capture adds boost, score and time', () => {
  const { level, field, state } = fresh();
  const star = field.stars[0];
  state.dist = star.z - 0.01;
  state.camX = star.ox;
  state.camY = star.oy;
  state.boost = 0.2;
  const { state: n, events } = step(state, IDLE, FIXED, level, field);
  assert.equal(star.taken, true);
  assert.equal(n.stars, 1);
  assert.ok(n.boost > 0.2);
  assert.ok(events.some((e) => e.type === 'star'));
});

test('FPV gate: inside pays points + time, far miss resets combo', () => {
  const level = LEVELS[2];
  const field = ensureField(createField(level), level, 2500);
  const gate = field.gates[0];
  assert.ok(gate, 'sector 3 has gates');

  // inside
  let state = createState(level, field);
  state.dist = gate.z - 0.01;
  state.camX = gate.ox;
  state.camY = gate.oy;
  let res = step(state, IDLE, FIXED, level, field);
  assert.equal(gate.result, 'thread');
  assert.ok(res.state.gates === 1);
  assert.ok(res.state.timeLeft > level.timeLimit);

  // far miss on a later gate
  const gate2 = field.gates[1];
  state = createState(level, field);
  state.dist = gate2.z - 0.01;
  state.camX = gate2.ox + 5;
  state.camY = gate2.oy + 3;
  state.combo = 6;
  res = step(state, IDLE, FIXED, level, field);
  assert.equal(gate2.result, 'miss');
  assert.equal(res.state.combo, 0);
  assert.equal(res.state.gatesMissed, 1);
});

test('zero hull crashes the run', () => {
  const { level, field, state } = fresh();
  const hz = field.hazards[0];
  state.hull = 1;
  state.grace = 0;
  state.dist = hz.z - 0.01;
  state.camX = hz.ox;
  state.camY = hz.oy;
  const { state: n } = step(state, IDLE, FIXED, level, field);
  assert.equal(n.crashed, true);
  assert.equal(n.over, true);
});

test('crossing the goal ends the run without crash', () => {
  const { level, field, state } = fresh();
  state.dist = state.goal - 0.01;
  state.speed = 40;
  const { state: n } = step(state, IDLE, 0.1, level, field);
  assert.equal(n.over, true);
  assert.equal(n.crashed, false);
});

test('traffic collision in sector 4', () => {
  const level = LEVELS[3];
  const field = ensureField(createField(level), level, 3000);
  const tr = field.traffic[0];
  assert.ok(tr, 'sector 4 has traffic');
  const state = createState(level, field);
  state.dist = tr.z - 0.01;
  state.elapsed = 0;
  state.camX = tr.ox + Math.sin(tr.phase) * tr.amp; // trafficX at elapsed 0
  state.camY = tr.oy;
  const { state: n, events } = step(state, IDLE, FIXED, level, field);
  assert.equal(tr.hit, true);
  assert.equal(n.hull, level.hull - 1);
  assert.ok(events.some((e) => e.type === 'hit' && e.kind === 'traffic'));
});

test('autopilot threads rings deterministically over 30 s', () => {
  const { level, field, state } = fresh();
  let s = state;
  for (let i = 0; i < 30 * 120; i += 1) {
    ensureField(field, level, s.dist + 1600);
    s = step(s, autopilot(s, field), FIXED, level, field).state;
    if (s.over) break;
  }
  assert.ok(s.rings > 10, `rings threaded: ${s.rings}`);
  assert.equal(s.crashed, false, 'autopilot never crashes');
  assert.ok(nearestRing(field, s.dist) !== undefined);
});
