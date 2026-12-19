// Drawing primitives shared by every renderer: rounded rectangles, text with letter
// spacing, cached gradients, soft glows. No game state in here.
import { Q } from './quality.js';

export const W = 1280;
export const H = 720;

export function roundRect(ctx, x, y, w, h, r) {
  const k = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.lineTo(x + w - k, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + k);
  ctx.lineTo(x + w, y + h - k);
  ctx.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  ctx.lineTo(x + k, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - k);
  ctx.lineTo(x, y + k);
  ctx.quadraticCurveTo(x, y, x + k, y);
  ctx.closePath();
}

export function poly(ctx, points, close = true) {
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  if (close) ctx.closePath();
}

export function label(ctx, str, x, y, opts = {}) {
  const size = opts.size || 16;
  const weight = opts.weight || 600;
  const family = opts.family || '"Inter", "Helvetica Neue", system-ui, sans-serif';
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'alphabetic';
  if (opts.letter) ctx.letterSpacing = `${opts.letter}px`;
  if (opts.shadow && Q.tier > 0) {
    ctx.shadowColor = opts.shadow;
    ctx.shadowBlur = opts.shadowBlur ?? 12;
    ctx.shadowOffsetY = opts.shadowY ?? 0;
  }
  ctx.fillStyle = opts.color || '#fff';
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  ctx.fillText(str, x, y);
  ctx.restore();
}

/** Text width with the same font settings as label(), for auto-sized plates. */
export function measure(ctx, str, size, weight = 600, family = '"Inter", "Helvetica Neue", system-ui, sans-serif', letter = 0) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  if (letter) ctx.letterSpacing = `${letter}px`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

export function glowDot(ctx, x, y, r, color, alpha = 1) {
  if (r <= 0.2) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw a string of digits with tabular spacing so counters do not jitter. */
export function tabular(ctx, str, x, y, size, weight, color, align = 'right') {
  ctx.save();
  ctx.font = `${weight} ${size}px "SF Mono", "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}
