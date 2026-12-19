import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, RING_R, LANE, createField, ensureField, pathAt, ringGap,
} from '../game/src/core/levels.js';
import { multiplier, rankFor, parFor, runBonus, ringScore, PAR, precisionBonus } from '../game/src/core/scoring.js';

test('every level has a par and precision pays more at the centre', () => {
  assert.equal(PAR.length, LEVELS.length);
  assert.ok(PAR.every((p) => p > 0));
  assert.equal(precisionBonus(100, 0), 50);
  assert.ok(precisionBonus(100, 0) > precisionBonus(100, 0.5));
  assert.equal(precisionBonus(100, 0.9), 0);
  assert.equal(precisionBonus(100, 1), 0);
});

test('four levels are defined and distinct', () => {
  assert.equal(LEVELS.length, 4);
  assert.deepEqual(LEVELS.map((l) => l.id), ['canyon', 'salt', 'night', 'city']);
  assert.equal(new Set(LEVELS.map((l) => l.seed)).size, 4);
  // Mega City is the city-theme level (towers instead of canyon walls)
  assert.equal(LEVELS[3].theme, 'city');
  assert.ok(LEVELS.slice(0, 3).every((l) => !l.theme));
});

test('field generation is deterministic for a seed', () => {
  const a = ensureField(createField(LEVELS[0], 42), LEVELS[0], 1200);
  const b = ensureField(createField(LEVELS[0], 42), LEVELS[0], 1200);
  assert.equal(a.rings.length, b.rings.length);
  for (let i = 0; i < a.rings.length; i += 1) {
    assert.equal(a.rings[i].z, b.rings[i].z);
    assert.equal(a.rings[i].ox, b.rings[i].ox);
  }
});

test('rings march forward with a fair, tightening spacing', () => {
  const field = ensureField(createField(LEVELS[0]), LEVELS[0], 1600);
  assert.ok(field.rings.length > 15);
  let prev = -Infinity;
  for (const r of field.rings) {
    assert.ok(r.z > prev, 'z must increase');
    assert.ok(r.z - prev >= 25, `gap ${r.z - prev} too tight`);
    prev = r.z;
  }
  const early = ringGap(LEVELS[0], 0);
  const late = ringGap(LEVELS[0], 30);
  assert.ok(late < early, 'spacing tightens with progress');
});

test('rings stay inside the lane limits', () => {
  for (const level of LEVELS) {
    const f = ensureField(createField(level), level, 2400);
    for (const r of f.rings) {
      assert.ok(Math.abs(r.ox) <= LANE.x, `ox ${r.ox} out of lane`);
      assert.ok(Math.abs(r.oy) <= LANE.y, `oy ${r.oy} out of lane`);
    }
  }
});

test('the intended path is smooth: consecutive rings are reachable', () => {
  const level = LEVELS[2];
  let worst = 0;
  for (let z = 60; z < 2000; z += 12) {
    const a = pathAt(level, z);
    const b = pathAt(level, z + 12);
    worst = Math.max(worst, Math.hypot(b.x - a.x, b.y - a.y));
  }
  assert.ok(worst < 1.2, `path step ${worst} too abrupt`);
});

test('hazards never sit on the intended line', () => {
  for (const level of LEVELS) {
    const f = ensureField(createField(level), level, 2400);
    for (const h of f.hazards) {
      const p = pathAt(level, h.z);
      assert.ok(Math.hypot(h.ox - p.x, h.oy - p.y) > 2.0, 'hazard blocks the fairway');
    }
  }
});

test('multiplier grows with combo and caps at 8', () => {
  assert.equal(multiplier(0), 1);
  assert.equal(multiplier(2), 1);
  assert.equal(multiplier(3), 2);
  assert.equal(multiplier(6), 3);
  assert.equal(multiplier(999), 8);
});

test('gold rings pay more than standard rings', () => {
  assert.ok(ringScore(0, true) > ringScore(0, false));
  assert.equal(ringScore(0, false), 100);
});

test('ranks follow par', () => {
  const par = parFor(0);
  assert.equal(rankFor(par * 2, par), 'S');
  assert.equal(rankFor(par, par), 'A');
  assert.equal(rankFor(par * 0.7, par), 'B');
  assert.equal(rankFor(0, par), 'D');
});

test('clean runs are rewarded, hits are punished', () => {
  const clean = runBonus({ rings: 30, misses: 0, bestCombo: 30, hits: 0 });
  const sloppy = runBonus({ rings: 30, misses: 10, bestCombo: 30, hits: 0 });
  const hurt = runBonus({ rings: 30, misses: 0, bestCombo: 30, hits: 2 });
  assert.ok(clean > sloppy);
  assert.ok(clean > hurt);
});

test('ring radius is a sane size to fly through', () => {
  assert.ok(RING_R > 1.5 && RING_R < 4);
});
