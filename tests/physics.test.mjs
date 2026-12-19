import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, RING_R, createField, ensureField } from '../game/src/core/levels.js';
import { autopilot, createState, step } from '../game/src/core/physics.js';

const DT = 1 / 120;

function run(level, inputFor, seconds = 30, opts = {}) {
  const field = ensureField(createField(level), level, 9000);
  let state = createState(level, field);
  if (opts.camX !== undefined) state.camX = opts.camX;
  if (opts.camY !== undefined) state.camY = opts.camY;
  const events = [];
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames && !state.over; i += 1) {
    const input = inputFor(state, i);
    const res = step(state, input, DT, level, field);
    state = res.state;
    events.push(...res.events);
  }
  return { state, events, field };
}

test('the plane accelerates toward cruise speed', () => {
  const level = LEVELS[0];
  const { state } = run(level, () => ({ x: 0, y: 0, boost: false, brake: false }), 3);
  assert.ok(state.speed > level.cruise * 0.9, `speed ${state.speed}`);
  assert.ok(state.dist > 50);
});

test('flying through the middle of a ring threads it', () => {
  const level = LEVELS[0];
  const field = { rings: [{ id: 0, z: 30, ox: 0, oy: 0, r: RING_R, gold: false, judged: false }], hazards: [] };
  let state = createState(level, field);
  state.speed = level.cruise;
  const events = [];
  for (let i = 0; i < 240; i += 1) {
    const res = step(state, { x: 0, y: 0, boost: false, brake: false }, DT, level, field);
    state = res.state;
    events.push(...res.events);
  }
  const th = events.find((e) => e.type === 'thread');
  assert.ok(th, 'expected a thread event');
  assert.equal(th.points, 100);
  assert.equal(state.rings, 1);
  assert.equal(state.combo, 1);
});

test('a thread near the centre pays a precision bonus, a rim thread does not', () => {
  const level = LEVELS[0];
  const runAt = (camY) => {
    const field = { rings: [{ id: 0, z: 30, ox: 0, oy: 0, r: RING_R, gold: false, judged: false }], hazards: [] };
    let state = createState(level, field);
    state.speed = level.cruise;
    state.camY = camY;
    const events = [];
    for (let i = 0; i < 240; i += 1) {
      const res = step(state, { x: 0, y: 0, boost: false, brake: false }, DT, level, field);
      state = res.state;
      events.push(...res.events);
    }
    return { th: events.find((e) => e.type === 'thread'), state };
  };
  const centre = runAt(0);
  assert.equal(centre.th.points, 100);
  assert.equal(centre.th.precision, 50);
  assert.equal(centre.th.total, 150);
  assert.equal(centre.state.precision, 50);
  assert.ok(centre.th.perfect);
  const rim = runAt(RING_R * 0.78);
  assert.ok(rim.th, 'expected a thread near the rim');
  assert.ok(rim.th.precision < centre.th.precision, 'rim should pay less than centre');
  assert.ok(!rim.th.perfect);
});

test('a ring just outside the hoop counts as a graze', () => {
  const level = LEVELS[0];
  const offset = RING_R * 1.2;
  const field = { rings: [{ id: 0, z: 30, ox: offset, oy: 0, r: RING_R, gold: false, judged: false }], hazards: [] };
  let state = createState(level, field);
  state.speed = level.cruise;
  const events = [];
  for (let i = 0; i < 240; i += 1) {
    const res = step(state, { x: 0, y: 0, boost: false, brake: false }, DT, level, field);
    state = res.state;
    events.push(...res.events);
  }
  assert.ok(events.some((e) => e.type === 'graze'), 'expected a graze');
  assert.equal(state.grazes, 1);
});

test('a ring far off the flight line is a miss and breaks the combo', () => {
  const level = LEVELS[0];
  const field = { rings: [{ id: 0, z: 30, ox: 4.5, oy: 0, r: RING_R, gold: false, judged: false }], hazards: [] };
  let state = createState(level, field);
  state.speed = level.cruise;
  state.combo = 9;
  const events = [];
  for (let i = 0; i < 240; i += 1) {
    const res = step(state, { x: 0, y: 0, boost: false, brake: false }, DT, level, field);
    state = res.state;
    events.push(...res.events);
  }
  assert.ok(events.some((e) => e.type === 'miss'));
  assert.ok(events.some((e) => e.type === 'chainLost'));
  assert.equal(state.combo, 0);
  assert.equal(state.misses, 1);
});

test('hitting a hazard costs time and shakes the frame', () => {
  const level = LEVELS[0];
  const field = {
    rings: [],
    hazards: [{ id: 0, z: 30, ox: 0, oy: 0, w: 1, h: 1.4, hit: false }],
  };
  let state = createState(level, field);
  state.speed = level.cruise;
  const before = state.timeLeft;
  const events = [];
  let maxShake = 0;
  for (let i = 0; i < 240; i += 1) {
    const res = step(state, { x: 0, y: 0, boost: false, brake: false }, DT, level, field);
    state = res.state;
    events.push(...res.events);
    maxShake = Math.max(maxShake, state.shake);
  }
  assert.ok(events.some((e) => e.type === 'hit'));
  assert.equal(state.hits, 1);
  assert.ok(state.timeLeft < before - 2, 'time penalty applied');
  assert.ok(maxShake > 0.5, `max shake ${maxShake}`);
});

test('boost drains the meter and heats the engine, then recovers', () => {
  const level = LEVELS[0];
  const field = { rings: [], hazards: [] };
  let state = createState(level, field);
  for (let i = 0; i < 120; i += 1) {
    state = step(state, { x: 0, y: 0, boost: true, brake: false }, DT, level, field).state;
  }
  const boostedSpeed = state.speed;
  assert.ok(state.boost < 0.55, 'meter drained');
  assert.ok(state.heat > 0.2, 'engine warmed');
  assert.ok(boostedSpeed > level.cruise, 'faster than cruise');
  for (let i = 0; i < 600; i += 1) {
    state = step(state, { x: 0, y: 0, boost: false, brake: false }, DT, level, field).state;
  }
  assert.ok(state.heat < 0.1, 'engine cooled');
});

test('steering is clamped to the lane', () => {
  const level = LEVELS[0];
  const field = { rings: [], hazards: [] };
  let state = createState(level, field);
  for (let i = 0; i < 240; i += 1) {
    state = step(state, { x: 1, y: 1, boost: false, brake: false }, DT, level, field).state;
  }
  assert.ok(state.camX <= 3.6 + 1e-9);
  assert.ok(state.camY <= 2.4 + 1e-9);
});

test('the clock ends the run', () => {
  const level = { ...LEVELS[0], timeLimit: 1 };
  const field = { rings: [], hazards: [] };
  let state = createState(level, field);
  for (let i = 0; i < 200; i += 1) {
    state = step(state, { x: 0, y: 0, boost: false, brake: false }, DT, level, field).state;
  }
  assert.equal(state.over, true);
  assert.equal(state.timeLeft, 0);
});

test('reaching the end of the descent ends the run', () => {
  const level = LEVELS[0];
  const field = { rings: [], hazards: [] };
  let state = createState(level, field);
  assert.ok(state.goal > 2000, 'goal distance is set');
  state.dist = state.goal - 0.05;
  state = step(state, { x: 0, y: 0, boost: false, brake: false }, DT, level, field).state;
  assert.equal(state.over, true);
});

test('a step never mutates the state it was given', () => {
  const level = LEVELS[0];
  const field = { rings: [], hazards: [] };
  const state = createState(level, field);
  const snapshot = JSON.stringify(state);
  step(state, { x: 0.5, y: -0.5, boost: true, brake: false }, DT, level, field);
  assert.equal(JSON.stringify(state), snapshot);
});

test('the autopilot threads rings without touching a hazard', () => {
  const level = LEVELS[0];
  const field = ensureField(createField(level), level, 9000);
  let state = createState(level, field);
  let threads = 0;
  for (let i = 0; i < 120 * 30 && !state.over; i += 1) {
    const res = step(state, autopilot(state, field), DT, level, field);
    state = res.state;
    threads += res.events.filter((e) => e.type === 'thread').length;
  }
  assert.ok(threads >= 8, `autopilot only threaded ${threads} rings`);
  assert.equal(state.hits, 0, 'autopilot should never hit a hazard');
});
