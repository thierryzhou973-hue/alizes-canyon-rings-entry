// Heads-up display. Deliberately few elements, large type, high contrast: it has to
// stay readable on a phone, and in a 25%-scaled screenshot.
import { clamp, rgba, TAU } from '../core/mathx.js';
import { label, measure, roundRect, tabular } from './draw.js';
import { multiplier } from '../core/scoring.js';
import { Q } from './quality.js';

const PANEL = 'rgba(6,12,22,0.52)';
const EDGE = 'rgba(255,255,255,0.10)';

function fmt(n) {
  return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
}

function fmtTime(s) {
  const t = Math.max(0, s);
  const m = Math.floor(t / 60);
  const sec = Math.floor(t % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function scrims(ctx, w, h) {
  if (Q.tier === 0) return;
  const top = ctx.createLinearGradient(0, 0, 0, 128);
  top.addColorStop(0, 'rgba(2,6,14,0.55)');
  top.addColorStop(1, 'rgba(2,6,14,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, 128);
  const bot = ctx.createLinearGradient(0, h - 150, 0, h);
  bot.addColorStop(0, 'rgba(2,6,14,0)');
  bot.addColorStop(1, 'rgba(2,6,14,0.62)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, h - 150, w, 150);
}

function comboBadge(ctx, x, y, combo) {
  if (combo < 3) return;
  const m = multiplier(combo);
  const text = `\u00d7${m}`;
  const w = measure(ctx, text, 26, 900) + 30;
  const pulse = 1 + 0.06 * Math.sin(performance.now() / 120);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  roundRect(ctx, 0, -26, w, 34, 10);
  ctx.fillStyle = m >= 6 ? 'rgba(255,196,64,0.92)' : 'rgba(34,226,214,0.88)';
  ctx.fill();
  label(ctx, text, w / 2, 0, {
    size: 26, weight: 900, align: 'center', color: m >= 6 ? '#2a1704' : '#04211f',
  });
  ctx.restore();
}

function gauge(ctx, cx, cy, r, value, max, labelText, unit, color) {
  const start = Math.PI * 0.78;
  const end = Math.PI * 2.22;
  ctx.save();
  // dial plate
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = 'rgba(6,12,22,0.55)';
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // track
  ctx.beginPath();
  ctx.arc(cx, cy, r - 9, start, end);
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke();

  // filled arc
  const t = clamp(value / max, 0, 1);
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#f4fffd');
  ctx.beginPath();
  ctx.arc(cx, cy, r - 9, start, start + (end - start) * t);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 7;
  ctx.stroke();

  // ticks
  for (let i = 0; i <= 6; i += 1) {
    const a = start + ((end - start) * i) / 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 17), cy + Math.sin(a) * (r - 17));
    ctx.lineTo(cx + Math.cos(a) * (r - 21), cy + Math.sin(a) * (r - 21));
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();

  label(ctx, String(Math.round(value)), cx, cy + 4, {
    size: 30, weight: 800, align: 'center', color: '#ffffff',
  });
  label(ctx, unit, cx, cy + 24, {
    size: 11, weight: 700, align: 'center', color: 'rgba(255,255,255,0.6)', letter: 1.2,
  });
  label(ctx, labelText, cx, cy - r + 2, {
    size: 10, weight: 800, align: 'center', color: 'rgba(255,255,255,0.55)', letter: 2,
  });
}

export function drawHud(ctx, { state, level, cam, time }) {
  const w = cam.W, h = cam.H;
  scrims(ctx, w, h);

  // --- score ------------------------------------------------------------------
  label(ctx, 'SCORE', 46, 52, { size: 12, weight: 800, color: 'rgba(255,255,255,0.55)', letter: 2.6 });
  tabular(ctx, fmt(state.score), 46, 96, 46, 800, '#ffffff', 'left');
  const scoreW = measure(ctx, fmt(state.score), 46, 800, '"SF Mono", "JetBrains Mono", ui-monospace, monospace');
  comboBadge(ctx, 46 + scoreW + 18, 96, state.combo);

  // --- clock ------------------------------------------------------------------
  const low = state.timeLeft <= 10;
  const pulse = low ? 0.65 + 0.35 * Math.sin(time * 9) : 1;
  const tc = low ? `rgba(255,${Math.round(90 + 80 * pulse)},80,1)` : '#ffffff';
  label(ctx, level.title.toUpperCase(), w / 2, 40, {
    size: 12, weight: 700, align: 'center', color: 'rgba(255,255,255,0.6)', letter: 2.4,
  });
  label(ctx, fmtTime(state.timeLeft), w / 2, 88, {
    size: 44, weight: 800, align: 'center', color: tc,
  });
  // thin time bar
  const tb = 140, tx = w / 2 - tb / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, tx, 100, tb, 4, 2);
  ctx.fill();
  ctx.fillStyle = low ? '#ff6b5e' : 'rgba(255,255,255,0.75)';
  const frac = clamp(state.timeLeft / (level.timeLimit + 40), 0, 1);
  roundRect(ctx, tx, 100, tb * frac, 4, 2);
  ctx.fill();

  // --- stats ------------------------------------------------------------------
  const stats = [
    ['ANNEAUX', String(state.rings)],
    ['FRÔLÉS', String(state.grazes)],
    ['RATÉS', String(state.misses)],
  ];
  for (let i = 0; i < stats.length; i += 1) {
    const [k, v] = stats[i];
    const sx = w - 46 - (stats.length - 1 - i) * 92;
    tabular(ctx, v, sx, 62, 24, 800, i === 2 && state.misses ? '#ff9a8f' : '#ffffff', 'right');
    label(ctx, k, sx, 82, { size: 9, weight: 700, align: 'right', color: 'rgba(255,255,255,0.45)', letter: 1.4 });
  }

  // --- gauges -----------------------------------------------------------------
  gauge(ctx, 92, h - 84, 52, state.speed * 3.6, 340, 'VITESSE', 'KM/H', level.ring.light);
  // altitude tape
  const ax = 176, ay0 = h - 140, ay1 = h - 28;
  ctx.fillStyle = PANEL;
  roundRect(ctx, ax, ay0, 66, ay1 - ay0, 10);
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
  const alt = 1000 + state.camY * 120;
  tabular(ctx, `${Math.round(alt)}`, ax + 33, ay0 + 34, 20, 800, '#ffffff', 'center');
  label(ctx, 'ALT', ax + 33, ay0 + 14, { size: 9, weight: 800, align: 'center', color: 'rgba(255,255,255,0.5)', letter: 1.6 });
  // vertical ladder
  for (let i = 0; i < 5; i += 1) {
    const yy = ay0 + 48 + i * 11;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(ax + 8, yy, i % 2 ? 10 : 18, 1.5);
  }
  ctx.fillStyle = level.ring.light;
  ctx.fillRect(ax + 8, ay0 + 64 - clamp(state.camY, -2, 2) * 10, 44, 2);

  // --- boost bar ---------------------------------------------------------------
  const bw = 300, bx = w / 2 - bw / 2, by = h - 52;
  label(ctx, 'POUSSÉE', bx, by - 12, { size: 10, weight: 800, color: 'rgba(255,255,255,0.55)', letter: 2 });
  ctx.fillStyle = 'rgba(8,14,24,0.6)';
  roundRect(ctx, bx, by, bw, 14, 7);
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.stroke();
  const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  bg.addColorStop(0, '#1fd6cb');
  bg.addColorStop(0.7, '#5ceef0');
  bg.addColorStop(1, '#b6fbff');
  ctx.fillStyle = state.heat > 0.9 ? 'rgba(255,120,90,0.95)' : bg;
  roundRect(ctx, bx + 2, by + 2, Math.max(2, (bw - 4) * clamp(state.boost, 0, 1)), 10, 5);
  ctx.fill();
  if (state.heat > 0.05) {
    ctx.fillStyle = `rgba(255,90,60,${0.25 + state.heat * 0.5})`;
    roundRect(ctx, bx + 2, by + 2, (bw - 4) * clamp(state.heat, 0, 1), 10, 5);
    ctx.fill();
  }
  label(ctx, 'MAJ / ESPACE', w / 2, by + 28, {
    size: 10, weight: 600, align: 'center', color: 'rgba(255,255,255,0.35)', letter: 1.2,
  });

  // --- progress ---------------------------------------------------------------
  const pw = 210, px = w - 46 - pw, py = h - 44;
  label(ctx, 'PARCOURS', px, py - 12, { size: 10, weight: 800, color: 'rgba(255,255,255,0.55)', letter: 2 });
  ctx.fillStyle = 'rgba(8,14,24,0.6)';
  roundRect(ctx, px, py, pw, 8, 4);
  ctx.fill();
  ctx.fillStyle = level.ring.light;
  roundRect(ctx, px, py, pw * clamp(state.dist / state.goal, 0, 1), 8, 4);
  ctx.fill();

  // --- reticle ----------------------------------------------------------------
  const cx = w / 2, cy = h * 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.4;
  for (const [dx, dy, len] of [[1, 0, 14], [-1, 0, 14], [0, 1, 10], [0, -1, 10]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 8, cy + dy * 8);
    ctx.lineTo(cx + dx * (8 + len), cy + dy * (8 + len));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 2.2, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fill();
  ctx.restore();

  // hit flash handled by post FX; here only a thin damage frame
  if (state.hitFlash > 0.02) {
    ctx.strokeStyle = `rgba(255,70,60,${state.hitFlash * 0.5})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }
}

/** Minimal HUD used behind menus so the demo flight still reads as a game. */
export function drawHudGhost(ctx, cam, level) {
  label(ctx, level.title.toUpperCase(), 46, 56, {
    size: 12, weight: 800, color: 'rgba(255,255,255,0.45)', letter: 3,
  });
  label(ctx, level.subtitle, 46, 78, {
    size: 13, weight: 500, color: 'rgba(255,255,255,0.3)',
  });
}
