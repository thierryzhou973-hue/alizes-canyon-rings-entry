// Scoring rules — ported balance + fusion additions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BARREL_POINTS, GATE_POINTS, OBJECTIVE_BONUS, PAR, PAR_CAMPAIGN, STAR_POINTS,
  grazeScore, levelDistance, multiplier, parFor, precisionBonus, rankFor, ringScore, runBonus,
} from '../src/core/scoring.js';
import { LEVELS } from '../src/core/levels.js';

test('multiplier climbs every 3 combo and caps at x8', () => {
  assert.equal(multiplier(0), 1);
  assert.equal(multiplier(2), 1);
  assert.equal(multiplier(3), 2);
  assert.equal(multiplier(8), 3);
  assert.equal(multiplier(100), 8);
});

test('ringScore pays gold more than plain', () => {
  assert.ok(ringScore(0, true) > ringScore(0, false));
  assert.equal(ringScore(3, false), 200);
});

test('precision bonus: centre = +50 %, rim ≈ 0, outside = 0', () => {
  const base = 100;
  assert.equal(precisionBonus(base, 0), 50);
  assert.ok(precisionBonus(base, 0.45) > 0);
  assert.ok(precisionBonus(base, 0.45) < precisionBonus(base, 0.2));
  assert.equal(precisionBonus(base, 1), 0);
  assert.equal(precisionBonus(base, 2), 0);
});

test('graze pays less than a thread at the same combo', () => {
  assert.ok(grazeScore(3) < ringScore(3, false));
});

test('rankFor thresholds', () => {
  assert.equal(rankFor(100, 100), 'A');
  assert.equal(rankFor(135, 100), 'S');
  assert.equal(rankFor(68, 100), 'B');
  assert.equal(rankFor(40, 100), 'C');
  assert.equal(rankFor(39, 100), 'D');
});

test('runBonus rewards clean runs and punishes hits', () => {
  const clean = runBonus({ rings: 20, misses: 0, bestCombo: 10, hits: 0 });
  const dirty = runBonus({ rings: 20, misses: 12, bestCombo: 3, hits: 5 });
  assert.ok(clean > dirty);
});

test('levelDistance ≈ timeLimit × cruise × 0.92', () => {
  const l = LEVELS[0];
  assert.equal(levelDistance(l), l.timeLimit * l.cruise * 0.92);
});

test('fusion point constants are sane', () => {
  assert.ok(STAR_POINTS > 100);
  assert.ok(GATE_POINTS > STAR_POINTS);
  assert.ok(BARREL_POINTS > 0);
  assert.ok(OBJECTIVE_BONUS > PAR[0] * 0.1);
  assert.equal(PAR_CAMPAIGN, PAR.reduce((a, b) => a + b, 0));
  assert.equal(parFor(99), PAR[PAR.length - 1]);
});
