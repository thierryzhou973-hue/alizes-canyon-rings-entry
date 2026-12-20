// Campaign flow: snapshots, objectives, transitions, finale.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, createField, ensureField } from '../src/core/levels.js';
import { createState, step, autopilot } from '../src/core/physics.js';
import {
  applyTransition, createCampaign, finishRun, objectiveProgress, sectorStats, sectorWon, snapState,
} from '../src/core/campaign.js';
import { OBJECTIVE_BONUS, PAR_CAMPAIGN } from '../src/core/scoring.js';

const FIXED = 1 / 120;

function simulateSector(levelIndex, { crash = false, timeout = false, ringsTarget = null } = {}) {
  const level = LEVELS[levelIndex];
  const field = ensureField(createField(level), level, 1600);
  const state = createState(level, field);
  const campaign = createCampaign(levelIndex);
  campaign.snap = snapState(state);
  let s = state;
  let guard = 0;
  while (!s.over && guard++ < 400 * 120) {
    ensureField(field, level, s.dist + 1600);
    let input = autopilot(s, field);
    if (crash && s.elapsed > 2) input = { x: 9, y: 0, boost: false, brake: false, roll: false };
    s = step(s, input, FIXED, level, field).state;
    if (timeout && s.elapsed > level.timeLimit * 0.5) s = { ...s, timeLeft: 0, over: true };
    if (ringsTarget !== null && s.rings >= ringsTarget && !timeout) {
      s = { ...s, dist: s.goal, over: true };
      break;
    }
  }
  return { level, campaign, state: s, field };
}

test('sectorWon: goal reached without crash', () => {
  const { state } = simulateSector(0, { ringsTarget: 20 });
  assert.equal(state.over, true);
  assert.ok(sectorWon(state));
  const crashed = { ...state, crashed: true };
  assert.equal(sectorWon(crashed), false);
});

test('objectiveProgress reads counters against the snapshot', () => {
  const level = LEVELS[0];
  const state = createState(level, ensureField(createField(level), level, 500));
  const snap = snapState(state);
  state.rings = 7;
  const p = objectiveProgress(level, state, snap);
  assert.equal(p.have, 7);
  assert.equal(p.need, 15);
  assert.equal(p.met, false);
  state.rings = 15;
  assert.equal(objectiveProgress(level, state, snap).met, true);
});

test('winning sector 1 mid-campaign transitions to sector 2 with carried score', () => {
  const { campaign, state } = simulateSector(0, { ringsTarget: 20 });
  const before = state.score;
  const res = finishRun(campaign, state, 0);
  assert.equal(res.action, 'transition');
  assert.equal(res.next, 1);
  assert.ok(campaign.sectorScores.length === 1);
  assert.ok(state.score >= before, 'objective bonus may be added to state.score');
  const next = applyTransition(state, LEVELS[1]);
  assert.equal(next.levelId, 'salt');
  assert.equal(next.over, false);
  assert.equal(next.hull, Math.min(state.maxHull, state.hull + 1));
  assert.equal(next.timeLeft, LEVELS[1].timeLimit);
  assert.equal(next.rings, state.rings, 'counters carry');
  assert.equal(next.score, state.score, 'score carries');
});

test('objective bonus is granted when the objective is met', () => {
  const level = LEVELS[0];
  const field = ensureField(createField(level), level, 800);
  const state = createState(level, field);
  const campaign = createCampaign(0);
  campaign.snap = snapState(state);
  state.rings = 15;
  state.dist = state.goal;
  state.over = true;
  const scoreBefore = state.score;
  const res = finishRun(campaign, state, 0);
  assert.equal(res.objectiveMet, true);
  assert.equal(state.score, scoreBefore + OBJECTIVE_BONUS);
});

test('crash mid-campaign ends with results, not a transition', () => {
  const { campaign, state } = simulateSector(1, { crash: true });
  assert.equal(state.crashed, true);
  const res = finishRun(campaign, state, 1);
  assert.equal(res.action, 'results');
  assert.equal(res.won, false);
  assert.equal(campaign.finale, false);
});

test('timeout ends the run (no sector win)', () => {
  const { campaign, state } = simulateSector(0, { timeout: true });
  assert.equal(state.over, true);
  assert.equal(sectorWon(state), false);
  const res = finishRun(campaign, state, 0);
  assert.equal(res.action, 'results');
});

test('practice mode always yields results', () => {
  const { campaign, state } = simulateSector(0, { ringsTarget: 20 });
  const res = finishRun(campaign, state, 0, { practice: true });
  assert.equal(res.action, 'results');
  assert.equal(res.won, true);
});

test('winning the last sector yields the finale with a campaign rank', () => {
  const levelIndex = LEVELS.length - 1;
  const { campaign, state } = simulateSector(levelIndex, { ringsTarget: 30 });
  campaign.sectorScores = [37000, 62000, 95000];
  campaign.objectives = [{ met: true }, { met: true }, { met: true }];
  const res = finishRun(campaign, state, levelIndex);
  assert.equal(res.action, 'finale');
  assert.ok(res.total > PAR_CAMPAIGN * 0.5, `total ${res.total}`);
  assert.ok(['S', 'A', 'B', 'C', 'D'].includes(res.rank));
  assert.equal(campaign.finale, true);
});

test('sectorStats diffs against the snapshot', () => {
  const level = LEVELS[0];
  const state = createState(level, ensureField(createField(level), level, 500));
  const snap = snapState(state);
  state.rings = 5;
  state.stars = 3;
  state.score = 900;
  const st = sectorStats(state, snap);
  assert.equal(st.rings, 5);
  assert.equal(st.stars, 3);
  assert.equal(st.score, 900);
});
