// Post-processing and feedback: bloom buffer, speed streaks, vignette, film grain,
// floating score popups. Everything degrades gracefully when quality is lowered.
import { clamp, lerp, rgba, TAU } from '../core/mathx.js';
import { Q } from './quality.js';

export class Bloom {
  constructor(w, h, scale = 0.25) {
    this.scale = scale;
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.max(1, Math.round(w * scale));
    this.canvas.height = Math.max(1, Math.round(h * scale));
    this.ctx = this.canvas.getContext('2d');
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.w = w;
    this.h = h;
    this.enabled = true;
  }

  begin() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.canvas.width = Math.max(1, Math.round(w * this.scale));
    this.canvas.height = Math.max(1, Math.round(h * this.scale));
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
  }

  composite(ctx, strength = 0.55) {
    if (!this.enabled) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = strength;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.canvas, 0, 0, this.w, this.h);
    // A second, offset pass fakes the blur a real bloom kernel would give (high tier only).
    if (Q.tier >= 2) {
      ctx.globalAlpha = strength * 0.45;
      ctx.drawImage(this.canvas, -3, -2, this.w + 6, this.h + 4);
    }
    ctx.restore();
  }
}

let grainPattern = null;
function ensureGrain(ctx) {
  if (grainPattern) return grainPattern;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 96 + Math.random() * 78;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainPattern = ctx.createPattern(c, 'repeat');
  return grainPattern;
}

export class PostFX {
  constructor() {
    this.vignette = null;
    this.vw = 0;
    this.vh = 0;
    this.quality = 'high';
    this.t = 0;
  }

  setQuality(q) {
    this.quality = q;
  }

  drawStreaks(ctx, cam, speedFactor, alpha = 1) {
    if (this.quality === 'low' || speedFactor < 0.05) return;
    const cx = cam.W / 2 + cam.sx;
    const cy = cam.hz + cam.sy;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,255,255,${0.055 * speedFactor * alpha})`;
    ctx.lineWidth = 1.4;
    const n = Q.tier >= 2 ? 46 : 20;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + (i % 3) * 0.04;
      const r0 = 240 + ((i * 97 + this.t * 260 * speedFactor) % 620);
      const r1 = r0 + 60 + 150 * speedFactor;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawVignette(ctx, w, h, strength = 1, tint = null) {
    if (this.quality === 'low') return;
    if (!this.vignette || this.vw !== w || this.vh !== h) {
      // Bake the gradient into a 160x90 tile: stretching a small image is far cheaper
      // on software rasterisers than evaluating a full-screen radial gradient per frame.
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 90;
      const g2 = c.getContext('2d');
      const g = g2.createRadialGradient(80, 90 * 0.52, 90 * 0.28, 80, 90 * 0.52, 90 * 0.92);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.72, 'rgba(0,0,0,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0.62)');
      g2.fillStyle = g;
      g2.fillRect(0, 0, 160, 90);
      this.vignette = c;
      this.vw = w;
      this.vh = h;
    }
    ctx.drawImage(this.vignette, 0, 0, w, h);
    if (tint) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.5 * strength;
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  drawGrain(ctx, w, h, alpha = 0.035) {
    if (this.quality !== 'high') return;
    const p = ensureGrain(ctx);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'overlay';
    const ox = (Math.random() * 128) | 0;
    const oy = (Math.random() * 128) | 0;
    ctx.translate(-ox, -oy);
    ctx.fillStyle = p;
    ctx.fillRect(0, 0, w + 128, h + 128);
    ctx.restore();
  }

  drawHit(ctx, w, h, amount) {
    if (amount <= 0.01) return;
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.85);
    g.addColorStop(0, 'rgba(255,40,40,0)');
    g.addColorStop(1, `rgba(255,30,30,${0.55 * amount})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  drawFlash(ctx, w, h, amount, color = 'rgba(180,255,240,1)') {
    if (amount <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.22 * amount;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

export class Popups {
  constructor() {
    this.items = [];
  }

  add(text, x, y, opts = {}) {
    this.items.push({
      text,
      x,
      y,
      life: opts.life ?? 1.1,
      max: opts.life ?? 1.1,
      color: opts.color || '#ffffff',
      size: opts.size || 26,
      weight: opts.weight || 800,
      vy: opts.vy ?? -66,
      vx: opts.vx ?? 0,
      scale: opts.scale || 1,
    });
    if (this.items.length > 40) this.items.shift();
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const p = this.items[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy *= 0.965;
      if (p.life <= 0) this.items.splice(i, 1);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const p of this.items) {
      const t = 1 - p.life / p.max;
      const alpha = clamp(1 - t * t, 0, 1);
      const pop = 1 + 0.25 * Math.sin(clamp(t * 6, 0, Math.PI));
      ctx.globalAlpha = alpha;
      ctx.font = `${p.weight} ${Math.round(p.size * pop * p.scale)}px "Inter", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText(p.text, p.x + 1.5, p.y + 2);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }
}

/** A light, reusable easing helper for screen transitions. */
export function fadeAmount(t, duration) {
  return clamp(t / duration, 0, 1);
}

export { lerp, rgba };

/** Expanding shock rings and spark shards, spawned where an event happened. */
export class Bursts {
  constructor() {
    this.items = [];
  }

  ring(x, y, opts = {}) {
    this.items.push({
      kind: 'ring', x, y, t: 0, life: opts.life || 0.42,
      r0: opts.r0 || 26, r1: opts.r1 || 150,
      color: opts.color || 'rgba(255,255,255,1)', width: opts.width || 5,
    });
  }

  sparks(x, y, n, color) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + Math.random() * 0.5;
      const v = 180 + Math.random() * 320;
      this.items.push({
        kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        t: 0, life: 0.38 + Math.random() * 0.22, color, len: 5 + Math.random() * 9,
      });
    }
    if (this.items.length > 220) this.items.splice(0, this.items.length - 220);
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const b = this.items[i];
      b.t += dt;
      if (b.kind === 'spark') {
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.vx *= 0.92; b.vy *= 0.92;
      }
      if (b.t >= b.life) this.items.splice(i, 1);
    }
  }

  draw(ctx) {
    if (!this.items.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.items) {
      const k = clamp(b.t / b.life, 0, 1);
      const a = 1 - k;
      if (b.kind === 'ring') {
        const r = b.r0 + (b.r1 - b.r0) * (1 - Math.pow(1 - k, 2.2));
        ctx.globalAlpha = a * a;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.width * a + 0.6;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, TAU);
        ctx.stroke();
      } else {
        ctx.globalAlpha = a;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.2;
        const nl = Math.hypot(b.vx, b.vy) || 1;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - (b.vx / nl) * b.len * a, b.y - (b.vy / nl) * b.len * a);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
