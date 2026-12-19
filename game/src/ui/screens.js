// Menus and end-of-run screens. Same visual language as the HUD: dark glass, one
// accent colour per level, gold reserved for records and rank S.
import { clamp, rgba, TAU } from '../core/mathx.js';
import { label, measure, roundRect } from '../gfx/draw.js';
import { LEVELS } from '../core/levels.js';
import { hasHangar } from '../hangar.js';
import { parFor, rankFor, runBonus } from '../core/scoring.js';
import { Q } from '../gfx/quality.js';

const GOLD = '#ffd45c';
const RANK_COLOR = { S: '#ffd45c', A: '#2ff0e0', B: '#7fb8ff', C: '#c3d0dd', D: '#ff8f7a' };

function fmt(n) {
  return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
}

function pillButton(ctx, x, y, text, opts = {}) {
  const size = opts.size || 16;
  const w = measure(ctx, text, size, 800, '"Inter", system-ui, sans-serif', 1.6) + 46;
  const h = opts.h || 46;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = opts.fill || 'rgba(255,255,255,0.95)';
  ctx.fill();
  if (opts.stroke) {
    ctx.strokeStyle = opts.stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  label(ctx, text, x + w / 2, y + h / 2 + size * 0.35, {
    size, weight: 800, align: 'center', color: opts.color || '#06121c', letter: 1.6,
  });
  return w;
}

function keyCap(ctx, x, y, key, text) {
  const kw = Math.max(26, measure(ctx, key, 12, 800) + 16);
  roundRect(ctx, x, y - 13, kw, 24, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  label(ctx, key, x + kw / 2, y + 4, { size: 12, weight: 800, align: 'center', color: 'rgba(255,255,255,0.8)' });
  label(ctx, text, x + kw + 8, y + 4, { size: 12, weight: 500, color: 'rgba(255,255,255,0.45)' });
  return kw + 8 + measure(ctx, text, 12, 500);
}

export function drawTitle(ctx, cam, app) {
  const w = cam.W, h = cam.H;
  const x0Title = 92 + 150;
  // Left gradient scrim so the logotype always sits on darkness.
  const g = ctx.createLinearGradient(0, 0, w * 0.6, h * 0.9);
  g.addColorStop(0, 'rgba(3,7,15,0.8)');
  g.addColorStop(0.42, 'rgba(3,7,15,0.42)');
  g.addColorStop(1, 'rgba(3,7,15,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const gl = ctx.createRadialGradient(x0Title, 250, 40, x0Title, 250, 460);
  gl.addColorStop(0, 'rgba(3,7,15,0.55)');
  gl.addColorStop(1, 'rgba(3,7,15,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(0, 0, w * 0.75, h);
  const gb = ctx.createLinearGradient(0, h - 180, 0, h);
  gb.addColorStop(0, 'rgba(3,7,15,0)');
  gb.addColorStop(1, 'rgba(3,7,15,0.9)');
  ctx.fillStyle = gb;
  ctx.fillRect(0, h - 180, w, 180);

  const x = 92;
  label(ctx, 'MAKEFUN · ENTRÉE 01', x, 132, {
    size: 11, weight: 800, color: 'rgba(255,255,255,0.4)', letter: 3.4,
  });

  // Logotype with a vertical metallic gradient.
  const tg = ctx.createLinearGradient(0, 178, 0, 306);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.52, '#d9f7f4');
  tg.addColorStop(1, '#7fd6cf');
  ctx.save();
  ctx.font = '800 132px "Inter", "Helvetica Neue", system-ui, sans-serif';
  ctx.letterSpacing = '6px';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(47,240,224,0.35)';
  ctx.shadowBlur = Q.tier === 0 ? 0 : 42;
  ctx.fillStyle = tg;
  ctx.fillText('ALIZÉS', x - 6, 296);
  ctx.restore();

  ctx.fillStyle = GOLD;
  ctx.fillRect(x, 318, 118, 3);
  label(ctx, 'CANYON OF RINGS', x + 134, 330, {
    size: 15, weight: 700, color: 'rgba(255,255,255,0.62)', letter: 5.2,
  });

  label(ctx, 'Quatre descentes, une seule ligne de vol.', x, 388, {
    size: 21, weight: 500, color: 'rgba(255,255,255,0.86)',
  });
  label(ctx, 'Traverse les anneaux, enchaîne les frôlements, ne touche pas la roche.', x, 418, {
    size: 15, weight: 400, color: 'rgba(255,255,255,0.5)',
  });

  // CTA
  const pulse = 0.72 + 0.28 * Math.sin(app.time * 3.4);
  ctx.save();
  ctx.globalAlpha = 0.55 + 0.45 * pulse;
  pillButton(ctx, x, 462, 'ENTRÉE', { size: 17, h: 52, fill: '#f2fffd' });
  ctx.restore();
  label(ctx, 'ou appuie sur ESPACE', x + 168, 494, {
    size: 13, weight: 500, color: 'rgba(255,255,255,0.45)',
  });

  // Level strip
  let ly = 556;
  for (let i = 0; i < LEVELS.length; i += 1) {
    const L = LEVELS[i];
    const on = i === app.levelIndex;
    const cw = 210;
    const cx = x + i * (cw + 12);
    roundRect(ctx, cx, ly, cw, 48, 10);
    ctx.fillStyle = on ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.035)';
    ctx.fill();
    ctx.strokeStyle = on ? rgba(L.ring.light, 0.75) : 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = L.ring.light;
    ctx.beginPath();
    ctx.arc(cx + 22, ly + 24, 5, 0, TAU);
    ctx.fill();
    label(ctx, `${i + 1}. ${L.title}`, cx + 36, ly + 22, {
      size: 13, weight: 700, color: on ? '#ffffff' : 'rgba(255,255,255,0.62)',
    });
    const best = app.bests[L.id] || 0;
    label(ctx, best ? `record ${fmt(best)}` : 'jamais joué', cx + 36, ly + 38, {
      size: 11, weight: 500, color: 'rgba(255,255,255,0.35)',
    });
  }

  // Hints, bottom left.
  let hx = x;
  hx += keyCap(ctx, hx, h - 58, '← →', 'niveau') + 22;
  hx += keyCap(ctx, hx, h - 58, 'M', 'son') + 22;
  hx += keyCap(ctx, hx, h - 58, 'F', 'plein écran') + 22;
  hx += keyCap(ctx, hx, h - 58, 'V', 'caméra') + 22;
  if (hasHangar()) hx += keyCap(ctx, hx, h - 58, 'H', 'hangar') + 22;

  label(ctx, 'v5.0 · 100 % hors-ligne · souris, clavier ou tactile', x, h - 24, {
    size: 11, weight: 500, color: 'rgba(255,255,255,0.3)',
  });
}

/** Card layout of the level select screen; shared with main.js for pointer hit-testing. */
export function selectLayout(w) {
  const n = LEVELS.length;
  const gap = 18;
  const ch = 292;
  const cw = Math.min(330, Math.floor((w - 120 - gap * (n - 1)) / n));
  const total = cw * n + gap * (n - 1);
  return { cw, ch, gap, y: 226, x0: (w - total) / 2 };
}

export function drawSelect(ctx, cam, app) {
  const w = cam.W, h = cam.H;
  ctx.fillStyle = 'rgba(3,7,15,0.78)';
  ctx.fillRect(0, 0, w, h);

  label(ctx, 'CHOISIS TA DESCENTE', 92, 126, {
    size: 12, weight: 800, color: 'rgba(255,255,255,0.5)', letter: 3.4,
  });
  label(ctx, 'Quatre terrains, quatre vitesses.', 92, 176, {
    size: 34, weight: 800, color: '#ffffff',
  });

  const { cw, ch, gap, y, x0 } = selectLayout(w);
  let x = x0;
  for (let i = 0; i < LEVELS.length; i += 1) {
    const L = LEVELS[i];
    const on = i === app.levelIndex;
    const lift = on ? -8 : 0;
    roundRect(ctx, x, y + lift, cw, ch, 18);
    ctx.fillStyle = on ? 'rgba(12,20,32,0.92)' : 'rgba(8,14,24,0.72)';
    ctx.fill();
    ctx.strokeStyle = on ? rgba(L.ring.light, 0.9) : 'rgba(255,255,255,0.10)';
    ctx.lineWidth = on ? 2 : 1;
    ctx.stroke();

    // Palette preview
    ctx.save();
    roundRect(ctx, x + 1, y + lift + 1, cw - 2, 108, 17);
    ctx.clip();
    const pg = ctx.createLinearGradient(0, y + lift, 0, y + lift + 108);
    for (const [stop, color] of L.sky) pg.addColorStop(stop, color);
    ctx.fillStyle = pg;
    ctx.fillRect(x, y + lift, cw, 108);
    // a hint of rock at the bottom of the preview
    const rg = ctx.createLinearGradient(0, y + lift + 62, 0, y + lift + 108);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(1, rgba(L.rock[1], 0.95));
    ctx.fillStyle = rg;
    ctx.fillRect(x, y + lift + 62, cw, 46);
    // ring glyph
    ctx.strokeStyle = rgba(L.ring.lit, 0.9);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x + cw * 0.68, y + lift + 58, 30, 30, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    label(ctx, String(i + 1).padStart(2, '0'), x + 22, y + lift + 148, {
      size: 12, weight: 800, color: rgba(L.ring.light, 0.9), letter: 2,
    });
    label(ctx, L.title, x + 22, y + lift + 182, { size: 25, weight: 800, color: '#ffffff' });
    label(ctx, L.subtitle, x + 22, y + lift + 204, { size: 13, weight: 400, color: 'rgba(255,255,255,0.5)' });

    // Difficulty pips
    for (let d = 0; d < 3; d += 1) {
      ctx.beginPath();
      ctx.arc(x + 26 + d * 14, y + lift + 228, 4, 0, TAU);
      ctx.fillStyle = d < Math.round(L.difficulty + 0.5) ? L.ring.lit : 'rgba(255,255,255,0.16)';
      ctx.fill();
    }
    label(ctx, `${L.timeLimit} s`, x + 78, y + lift + 233, {
      size: 11, weight: 600, color: 'rgba(255,255,255,0.45)',
    });

    const best = app.bests[L.id] || 0;
    label(ctx, best ? `RECORD ${fmt(best)}` : 'AUCUN RECORD', x + 22, y + lift + 262, {
      size: 11, weight: 700, color: best ? GOLD : 'rgba(255,255,255,0.32)', letter: 1.4,
    });
    label(ctx, on ? 'ENTRÉE' : 'CLIC', x + cw - 22, y + lift + 262, {
      size: 11, weight: 700, align: 'right', color: on ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.3)', letter: 1.2,
    });
    x += cw + gap;
  }

  label(ctx, 'ÉCHAP RETOUR · ← → CHOISIR · ENTRÉE VOLER', w / 2, h - 56, {
    size: 12, weight: 600, align: 'center', color: 'rgba(255,255,255,0.4)', letter: 2,
  });
}

export function drawPause(ctx, cam, app) {
  const w = cam.W, h = cam.H;
  ctx.fillStyle = 'rgba(3,7,15,0.66)';
  ctx.fillRect(0, 0, w, h);
  const panelW = 420, panelH = 320;
  const px = (w - panelW) / 2, py = (h - panelH) / 2;
  roundRect(ctx, px, py, panelW, panelH, 20);
  ctx.fillStyle = 'rgba(9,15,26,0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  label(ctx, 'PAUSE', px + panelW / 2, py + 76, {
    size: 36, weight: 800, align: 'center', color: '#ffffff', letter: 6,
  });
  label(ctx, LEVELS[app.levelIndex].title, px + panelW / 2, py + 102, {
    size: 13, weight: 600, align: 'center', color: 'rgba(255,255,255,0.45)',
  });
  const items = [
    ['ÉCHAP', 'reprendre'],
    ['R', 'recommencer'],
    ['Q', 'menu principal'],
    ['V', ['caméra : poursuite', 'caméra : plan large', 'caméra : cockpit'][app.view || 0]],
    ['M', app.muted ? 'son coupé' : 'son actif'],
  ];
  items.forEach(([k, v], i) => {
    const yy = py + 150 + i * 34;
    roundRect(ctx, px + 70, yy - 16, 46, 24, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fill();
    label(ctx, k, px + 93, yy + 1, { size: 11, weight: 800, align: 'center', color: 'rgba(255,255,255,0.8)' });
    label(ctx, v, px + 132, yy + 1, { size: 14, weight: 500, color: 'rgba(255,255,255,0.7)' });
  });
}

export function drawResults(ctx, cam, app) {
  const w = cam.W, h = cam.H;
  const r = app.results;
  ctx.fillStyle = 'rgba(3,7,15,0.8)';
  ctx.fillRect(0, 0, w, h);

  const panelW = 780, panelH = 500;
  const px = (w - panelW) / 2, py = (h - panelH) / 2 - 8;
  roundRect(ctx, px, py, panelW, panelH, 22);
  ctx.fillStyle = 'rgba(9,15,26,0.95)';
  ctx.fill();
  ctx.strokeStyle = rgba(r.rank === 'S' ? GOLD : 'rgba(255,255,255,1)', r.rank === 'S' ? 0.7 : 0.13);
  ctx.lineWidth = r.rank === 'S' ? 2 : 1;
  ctx.stroke();

  const level = LEVELS[app.levelIndex];
  label(ctx, `DESCENTE ${level.number} · ${level.title.toUpperCase()}`, px + 44, py + 48, {
    size: 12, weight: 800, color: 'rgba(255,255,255,0.45)', letter: 2.6,
  });
  label(ctx, 'TERMINÉ', px + 44, py + 86, { size: 30, weight: 800, color: '#ffffff' });

  // Rank letter
  const rk = RANK_COLOR[r.rank] || '#fff';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 168px "Inter", system-ui, sans-serif';
  ctx.shadowColor = rgba(rk, 0.55);
  ctx.shadowBlur = Q.tier === 0 ? 0 : 46;
  ctx.fillStyle = rk;
  ctx.fillText(r.rank, px + 150, py + 262);
  ctx.restore();
  label(ctx, 'RANG', px + 150, py + 300, {
    size: 11, weight: 800, align: 'center', color: 'rgba(255,255,255,0.4)', letter: 3,
  });
  if (r.record) {
    label(ctx, 'NOUVEAU RECORD', px + 150, py + 330, {
      size: 12, weight: 800, align: 'center', color: GOLD, letter: 1.6,
    });
  }

  // Divider
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 256, py + 120);
  ctx.lineTo(px + 256, py + 350);
  ctx.stroke();

  // Score total
  label(ctx, 'SCORE', px + 300, py + 140, { size: 11, weight: 800, color: 'rgba(255,255,255,0.4)', letter: 2.6 });
  ctx.save();
  ctx.font = '800 74px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(fmt(r.score), px + 296, py + 214);
  ctx.restore();

  const rows = [
    ['Anneaux traversés', `${r.rings}`, rk],
    ['Anneaux d\u2019or', `${r.golds}`, r.golds ? GOLD : 'rgba(255,255,255,0.4)'],
    ['Frôlements', `${r.grazes}`, '#ffffff'],
    ['Anneaux ratés', `${r.misses}`, r.misses ? '#ff9a8f' : '#ffffff'],
    ['Roche touchée', `${r.hits}`, r.hits ? '#ff9a8f' : '#ffffff'],
    ['Bonus de précision', `+${fmt(r.precision)}`, r.precision ? '#9ff5e8' : 'rgba(255,255,255,0.4)'],
    ['Bonus de chaîne', `+${fmt(r.bonus)}`, r.bonus >= 0 ? '#9ff5e8' : '#ff9a8f'],
  ];
  rows.forEach(([k, v, color], i) => {
    const yy = py + 246 + i * 23;
    label(ctx, k, px + 300, yy, { size: 13, weight: 500, color: 'rgba(255,255,255,0.55)' });
    label(ctx, v, px + panelW - 44, yy, { size: 14, weight: 700, align: 'right', color });
  });

  // Footer
  const by = py + panelH - 74;
  const label2 = app.campaignDone ? 'REJOUER LA CAMPAGNE' : (app.levelIndex < LEVELS.length - 1 ? 'DESCENTE SUIVANTE' : 'RECOMMENCER');
  const bw = pillButton(ctx, px + 44, by, `${label2} · ENTRÉE`, { size: 14, h: 44, fill: '#f2fffd' });
  pillButton(ctx, px + 44 + bw + 14, by, 'REJOUER · R', {
    size: 14, h: 44, fill: 'rgba(255,255,255,0.10)', color: '#ffffff', stroke: 'rgba(255,255,255,0.2)',
  });
  pillButton(ctx, px + 44 + bw + 14 + measure(ctx, 'REJOUER · R', 14, 800, '"Inter", system-ui, sans-serif', 1.6) + 60, by, 'MENU · Q', {
    size: 14, h: 44, fill: 'rgba(255,255,255,0.10)', color: '#ffffff', stroke: 'rgba(255,255,255,0.2)',
  });

  if (app.campaignDone) {
    label(ctx, `CAMPAGNE : ${fmt(app.campaignScore)} pts`, px + panelW - 44, by + 28, {
      size: 15, weight: 800, align: 'right', color: GOLD,
    });
  } else {
    label(ctx, `PAR ${fmt(parFor(app.levelIndex))}`, px + panelW - 44, by + 28, {
      size: 12, weight: 600, align: 'right', color: 'rgba(255,255,255,0.35)',
    });
  }
}

export function computeResults(app, state) {
  const level = LEVELS[app.levelIndex];
  const bonus = runBonus({
    rings: state.rings, misses: state.misses, bestCombo: state.bestCombo, hits: state.hits,
  });
  const score = Math.max(0, state.score + bonus);
  const par = parFor(app.levelIndex);
  return {
    score, bonus, rank: rankFor(score, par), precision: state.precision || 0,
    rings: state.rings, golds: state.golds, grazes: state.grazes, misses: state.misses, hits: state.hits,
  };
}
