// Level data + deterministic field generation (rings, stars, gates, traffic).
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, createField, ensureField, pathAt, pruneField, trafficX, LANE } from '../src/core/levels.js';

test('four sectors, each with an objective', () => {
  assert.equal(LEVELS.length, 4);
  for (const l of LEVELS) {
    assert.ok(l.objective && l.objective.need > 0, `${l.id} objective`);
    assert.ok(l.hull >= 3, `${l.id} hull`);
  }
});

test('field generation is deterministic for the same seed', () => {
  const a = ensureField(createField(LEVELS[0]), LEVELS[0], 1500);
  const b = ensureField(createField(LEVELS[0]), LEVELS[0], 1500);
  assert.equal(a.rings.length, b.rings.length);
  for (let i = 0; i < a.rings.length; i += 1) {
    assert.equal(a.rings[i].z, b.rings[i].z);
    assert.equal(a.rings[i].ox, b.rings[i].ox);
    assert.equal(a.rings[i].gold, b.rings[i].gold);
  }
});

test('rings stay inside the canyon and follow a reachable path', () => {
  const level = LEVELS[0];
  const f = ensureField(createField(level), level, 3000);
  for (const r of f.rings) {
    assert.ok(Math.abs(r.ox) <= 2.55 + 1e-9, `ox ${r.ox}`);
    const p = pathAt(level, r.z);
    assert.ok(Math.abs(r.ox - p.x) < 1.5, 'ring near the flight line');
  }
});

test('sector 1 has no gates, sector 3 has FPV gates', () => {
  const s1 = ensureField(createField(LEVELS[0]), LEVELS[0], 4000);
  assert.equal(s1.gates.length, 0);
  const s3 = ensureField(createField(LEVELS[2]), LEVELS[2], 4000);
  assert.ok(s3.gates.length >= 4, `gates: ${s3.gates.length}`);
  for (const g of s3.gates) assert.ok(g.w > 2 && g.h > 2);
});

test('sector 4 has moving traffic, others none', () => {
  const s4 = ensureField(createField(LEVELS[3]), LEVELS[3], 5000);
  assert.ok(s4.traffic.length >= 3, `traffic: ${s4.traffic.length}`);
  const t = s4.traffic[0];
  const x1 = trafficX(t, 0);
  const x2 = trafficX(t, 1.7);
  assert.notEqual(x1, x2, 'traffic moves with time');
  const s2 = ensureField(createField(LEVELS[1]), LEVELS[1], 5000);
  assert.equal(s2.traffic.length, 0);
});

test('stars appear in every sector at the configured rate', () => {
  for (const level of LEVELS) {
    const f = ensureField(createField(level), level, 4000);
    assert.ok(f.stars.length >= 8, `${level.id} stars: ${f.stars.length}`);
  }
});

test('pruneField drops what is behind the plane', () => {
  const level = LEVELS[0];
  const f = ensureField(createField(level), level, 4000);
  pruneField(f, 3900);
  for (const r of f.rings) assert.ok(r.z > 3860);
});

test('lane limits are respected by the path', () => {
  const level = LEVELS[3];
  for (let z = 0; z < 4000; z += 37) {
    const p = pathAt(level, z);
    assert.ok(Math.abs(p.x) <= LANE.x - 1.4 + 1e-9);
    assert.ok(Math.abs(p.y) <= LANE.y - 1.1 + 1e-9);
  }
});
