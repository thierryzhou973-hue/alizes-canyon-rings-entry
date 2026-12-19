// Score, combo and rank rules. Pure functions so the balance is testable without a browser.
import { clamp } from './mathx.js';

export const RING_POINTS = 100;
export const GOLD_POINTS = 220;
export const GRAZE_POINTS = 30;
export const TIME_PER_RING = 1.45;
export const TIME_PER_GOLD = 2.5;
export const TIME_PER_HIT = 3.2;
export const BOOST_PER_RING = 0.16;
export const BOOST_PER_GRAZE = 0.07;

/** Combo 0-2 → x1, 3-5 → x2, 6-8 → x3 … capped at x8. */
export function multiplier(combo) {
  return 1 + Math.min(7, Math.floor(combo / 3));
}

/** Points for threading a ring at the current combo. */
export function ringScore(combo, gold) {
  return (gold ? GOLD_POINTS : RING_POINTS) * multiplier(combo);
}

/** Points for a near-miss; it extends the chain without paying full price. */
export function grazeScore(combo) {
  return GRAZE_POINTS * multiplier(combo);
}

/** Rank from score, normalised by the level's par. */
export function rankFor(score, par) {
  const ratio = score / par;
  if (ratio >= 1.35) return 'S';
  if (ratio >= 1.0) return 'A';
  if (ratio >= 0.68) return 'B';
  if (ratio >= 0.4) return 'C';
  return 'D';
}

export const PAR = [26000, 43000, 66000];

export function parFor(levelIndex) {
  return PAR[clamp(levelIndex, 0, PAR.length - 1)];
}

/** End-of-run bonus: rewards a clean run and a long chain. */
export function runBonus({ rings, misses, bestCombo, hits }) {
  const clean = Math.max(0, rings - misses);
  return Math.round(clean * 40 + bestCombo * 55 - hits * 120);
}

/** 0..1 progress through a level, for the HUD bar. */
export function levelProgress(dist, target) {
  return clamp(dist / target, 0, 1);
}

/** Distance a level asks for; about timeLimit seconds of cruise. */
export function levelDistance(level) {
  return level.timeLimit * level.cruise * 0.92;
}
