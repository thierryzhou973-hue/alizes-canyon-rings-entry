// The world: sky, canyon, water, rings, hazards. A hand-rolled perspective projection
// instead of a 3D engine, because an entry has to stay one folder of static files.
import { clamp, lerp, mixHex, mulberry32, rgba, smoothstep, TAU } from '../core/mathx.js';
import { RING_R, pathAt } from '../core/levels.js';
import { glowDot, poly } from './draw.js';
import { Q } from './quality.js';

export const FLOOR = -1.95;
export const FOCAL = 900;

export function makeCamera() {
  return {
    focal: FOCAL,
    camX: 0, camY: 0, dist: 0,
    pitch: 0, roll: 0,
    hz: 720 * 0.455,
    sx: 0, sy: 0,
    W: 1280, H: 720,
  };
}

export function project(cam, x, y, z) {
  const d = z - cam.dist;
  if (d < 0.75) return null;
  const s = cam.focal / d;
  return {
    x: cam.W / 2 + (x - cam.camX) * s + cam.sx,
    y: cam.hz + (cam.camY - y) * s + cam.sy,
    s,
    d,
  };
}

/** Canyon wall inner face at depth z, for side = -1 (left) or +1 (right). */
export function wallInset(level, z, side) {
  const s = level.seed * 0.013 + (side > 0 ? 2.1 : 0.4);
  return 10.4
    + 1.75 * Math.sin(z * 0.0165 + s)
    + 0.7 * Math.sin(z * 0.0405 + s * 1.7)
    + 1.15 * Math.sin(z * 0.0083 + s * 0.6);
}

export function wallTop(level, z, side) {
  const s = level.seed * 0.009 + (side > 0 ? 1.4 : 3.7);
  return 5.6
    + 1.05 * Math.sin(z * 0.021 + s)
    + 0.6 * Math.sin(z * 0.047 + s * 2.3)
    + 0.42 * Math.sin(z * 0.099 + s)
    + 0.26 * Math.sin(z * 0.181 + s * 3.1);
}

const riverX = (level, z) => 2.35 * Math.sin(z * 0.0125 + level.seed * 0.01) + 1.05 * Math.sin(z * 0.028 + 1.7);
const riverW = (z) => 1.12 + 0.34 * Math.sin(z * 0.019 + 0.9) + 0.16 * Math.sin(z * 0.057 + 2.4);

// --- palettes cached per level (string building per pixel would be far too slow) ----
const rampCache = new WeakMap();

function rampFor(level) {
  let r = rampCache.get(level);
  if (r) return r;
  const fogSteps = 14;
  const bands = 16;
  const rock = [];
  for (let b = 0; b < bands; b += 1) {
    const t = b / (bands - 1);
    const idx = t * (level.rock.length - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(level.rock.length - 1, i0 + 1);
    const base = mixHex(level.rock[i0], level.rock[i1], idx - i0);
    const row = [];
    for (let f = 0; f < fogSteps; f += 1) {
      row.push(mixHex(base, level.haze, (f / (fogSteps - 1)) ** 1.35 * 0.92));
    }
    rock.push(row);
  }
  const floor = [];
  for (let f = 0; f < fogSteps; f += 1) {
    floor.push(mixHex(level.floor[0], level.haze, (f / (fogSteps - 1)) ** 1.2 * 0.95));
  }
  r = { rock, floor, fogSteps, bands };
  rampCache.set(level, r);
  return r;
}

const fogIndex = (d) => clamp(Math.floor((1 - Math.exp(-d / 210)) * 13), 0, 13);
const rockColor = (level, y, d) => {
  const r = rampFor(level);
  const band = clamp(Math.floor(((y - FLOOR) / 9) * r.bands), 0, r.bands - 1);
  return r.rock[band][fogIndex(d)];
};

// --- stars & clouds, generated once per level --------------------------------------
const skyCache = new WeakMap();

function skyFor(level) {
  let c = skyCache.get(level);
  if (c) return c;
  const rng = mulberry32(level.seed ^ 0x9e3779b9);
  const stars = [];
  const count = Math.round(150 * clamp(level.stars, 0, 2));
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: rng(), y: rng() * 0.62, r: 0.4 + rng() * 1.5, a: 0.25 + rng() * 0.7, ph: rng() * TAU,
    });
  }
  const clouds = [];
  for (let i = 0; i < 16; i += 1) {
    clouds.push({
      x: rng(), y: 0.06 + rng() * 0.4, w: 0.12 + rng() * 0.34, h: 0.02 + rng() * 0.05,
      a: 0.05 + rng() * 0.16, speed: 0.4 + rng() * 1.2,
    });
  }
  c = { stars, clouds };
  skyCache.set(level, c);
  return c;
}

function drawSky(ctx, cam, level, time) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.hz + 40);
  for (const [stop, color] of level.sky) g.addColorStop(stop, color);
  ctx.fillStyle = g;
  ctx.fillRect(-220, -220, cam.W + 440, cam.hz + 300);

  // Sun: core, halo, soft rays.
  const sunX = cam.W * level.sun.x + cam.sx * 0.3;
  const sunY = cam.H * level.sun.y - (cam.camY * 3) + cam.pitch * 30;
  const sunR = cam.H * level.sun.r;
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 7);
  halo.addColorStop(0, rgba(level.sun.halo, 0.34));
  halo.addColorStop(0.25, rgba(level.sun.halo, 0.10));
  halo.addColorStop(1, rgba(level.sun.halo, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (Q.tier > 0) {
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - sunR * 7, sunY - sunR * 7, sunR * 14, sunR * 14);
  }
  for (let i = 0; Q.tier > 0 && i < (Q.tier >= 2 ? 9 : 5); i += 1) {
    const a = (i / 9) * TAU + time * 0.03;
    const len = sunR * (5 + 2.2 * Math.sin(i * 2.7 + time * 0.25));
    ctx.beginPath();
    ctx.moveTo(sunX, sunY);
    ctx.lineTo(sunX + Math.cos(a - 0.035) * len, sunY + Math.sin(a - 0.035) * len);
    ctx.lineTo(sunX + Math.cos(a + 0.035) * len, sunY + Math.sin(a + 0.035) * len);
    ctx.closePath();
    ctx.fillStyle = rgba(level.sun.halo, 0.028);
    ctx.fill();
  }
  ctx.restore();

  const core = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
  core.addColorStop(0, level.sun.core);
  core.addColorStop(0.72, level.sun.core);
  core.addColorStop(1, rgba(level.sun.halo, 0.1));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Stars (night mostly, a few at dawn).
  const sky = skyFor(level);
  if (sky.stars.length) {
    ctx.save();
    const starStep = Q.tier === 0 ? 3 : Q.tier === 1 ? 2 : 1;
    for (let si = 0; si < sky.stars.length; si += starStep) {
      const s = sky.stars[si];
      const a = s.a * (0.55 + 0.45 * Math.sin(time * 1.6 + s.ph));
      ctx.fillStyle = `rgba(226,244,255,${a * 0.9})`;
      ctx.beginPath();
      ctx.arc(s.x * cam.W, s.y * cam.hz, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Aurora for the night level: three slow ribbons.
  if (level.aurora && Q.tier > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 3; band += 1) {
      const y0 = cam.hz * (0.18 + band * 0.1);
      const grad = ctx.createLinearGradient(0, y0 - 70, 0, y0 + 120);
      grad.addColorStop(0, 'rgba(80,255,210,0)');
      grad.addColorStop(0.45, band === 1 ? 'rgba(120,255,190,0.11)' : 'rgba(90,190,255,0.09)');
      grad.addColorStop(1, 'rgba(40,80,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= cam.W; x += 32) {
        const y = y0 + 34 * Math.sin(x * 0.006 + time * 0.22 + band) + 16 * Math.sin(x * 0.017 - time * 0.4);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(cam.W, y0 + 150);
      ctx.lineTo(0, y0 + 150);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Clouds: soft ellipse clusters drifting with the camera.
  ctx.save();
  for (const c of (Q.tier > 0 ? sky.clouds : [])) {
    const drift = ((c.x - (cam.dist * 0.00035 * c.speed)) % 1 + 1) % 1;
    const x = drift * cam.W * 1.3 - cam.W * 0.15 + cam.sx * 0.2;
    const y = c.y * cam.hz + Math.sin(time * 0.2 + c.x * 9) * 3;
    const w = c.w * cam.W;
    const h = c.h * cam.H;
    const g2 = ctx.createRadialGradient(x, y, 0, x, y, w * 0.6);
    g2.addColorStop(0, rgba(level.haze, c.a));
    g2.addColorStop(0.6, rgba(level.haze, c.a * 0.5));
    g2.addColorStop(1, rgba(level.haze, 0));
    ctx.fillStyle = g2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, h / (w * 0.6) * 2.2);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Haze band on the horizon so geometry melts into the sky.
  const hg = ctx.createLinearGradient(0, cam.hz - 70, 0, cam.hz + 90);
  hg.addColorStop(0, rgba(level.haze, 0));
  hg.addColorStop(0.6, rgba(level.haze, 0.5));
  hg.addColorStop(1, rgba(level.haze, 0.8));
  ctx.fillStyle = hg;
  ctx.fillRect(-220, cam.hz - 46, cam.W + 440, 120);
}

// --- distant mesas: cheap parallax silhouettes --------------------------------------
function drawMesas(ctx, cam, level, time) {
  const layers = [
    { h: 0.105, a: 0.30, par: 0.30, seed: 11, step: 54 },
    { h: 0.085, a: 0.45, par: 0.45, seed: 47, step: 44 },
    { h: 0.07, a: 0.62, par: 0.62, seed: 93, step: 36 },
    { h: 0.055, a: 0.8, par: 0.8, seed: 131, step: 30 },
  ];
  const layerCount = Q.tier === 0 ? 2 : Q.tier === 1 ? 3 : 4;
  for (let li = 0; li < layerCount; li += 1) {
    const L = layers[li];
    const rng = mulberry32(level.seed + L.seed);
    const pts = [];
    let x = -120;
    let hgt = 0.5;
    while (x < cam.W + 140) {
      hgt += (rng() - 0.5) * 0.55;
      hgt = clamp(hgt, 0.25, 1.35);
      pts.push({ x, y: cam.hz - L.h * cam.H * hgt });
      x += L.step * (0.6 + rng() * 0.9);
    }
    const shift = -((cam.dist * L.par * 1.6) % (cam.W + 280));
    ctx.save();
    ctx.translate(shift, 0);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, cam.hz + 4);
    for (const p of pts) {
      ctx.lineTo(p.x, p.y);
      const nx = p.x + L.step * 0.35;
      ctx.lineTo(nx, p.y + 3);
    }
    ctx.lineTo(pts[pts.length - 1].x + 260, cam.hz + 4);
    ctx.closePath();
    ctx.fillStyle = mixHex(level.rock[2], level.haze, 0.5 + (1 - L.a) * 0.35);
    ctx.globalAlpha = L.a;
    ctx.fill();
    ctx.restore();

    // second copy shifted by one screen width keeps the scroll seamless
    ctx.save();
    ctx.translate(shift + cam.W + 280, 0);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, cam.hz + 4);
    for (const p of pts) {
      ctx.lineTo(p.x, p.y);
      const nx = p.x + L.step * 0.35;
      ctx.lineTo(nx, p.y + 3);
    }
    ctx.lineTo(pts[pts.length - 1].x + 260, cam.hz + 4);
    ctx.closePath();
    ctx.fillStyle = mixHex(level.rock[2], level.haze, 0.5 + (1 - L.a) * 0.35);
    ctx.globalAlpha = L.a;
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}


// --- Mega City (theme 'city'): skyline + towers along the avenue ---------------------
// Adapté de la carte « Flying: Canyon and Mega City » de Khymera Engine (games/flying_demo,
// MIT) et des scènes City de vfpv : on garde notre projection maison, on remplace la roche
// par des façades, des fenêtres allumées, des enseignes et des balises de toit.
const CITY_SLOT = 15;

function cityBuilding(level, k, side) {
  const rng = mulberry32((level.seed * 7919 + k * 104729 + (side > 0 ? 17 : 3)) | 0);
  const z0 = k * CITY_SLOT + 0.4 + rng() * 1.8;
  const z1 = (k + 1) * CITY_SLOT - 0.4 - rng() * 1.8;
  const x = 8.3 + rng() * 1.4;
  const top = 8.5 + rng() * 16;
  const tone = rng();
  const lit = rng();
  const sign = rng();
  const tall = rng();
  return { z0, z1, x, top, tone, lit, sign, tall };
}

function drawSkyline(ctx, cam, level, time) {
  const layers = [
    { h: 0.085, a: 0.30, par: 0.28, seed: 11, wmin: 26, wmax: 54, min: 2 },
    { h: 0.105, a: 0.48, par: 0.45, seed: 47, wmin: 24, wmax: 50, min: 1 },
    { h: 0.13, a: 0.70, par: 0.65, seed: 93, wmin: 22, wmax: 46, min: 1 },
    { h: 0.155, a: 0.9, par: 0.85, seed: 131, wmin: 20, wmax: 44, min: 0 },
  ];
  const span = cam.W + 280;
  for (let li = 0; li < layers.length; li += 1) {
    const L = layers[li];
    if (Q.tier < L.min) continue;
    const rng = mulberry32(level.seed + L.seed);
    const towers = [];
    let x = 0;
    while (x < span) {
      const w = L.wmin + rng() * (L.wmax - L.wmin);
      const h = L.h * cam.H * (0.3 + rng() * 1.15);
      const dots = [];
      if (li >= 2 && Q.tier >= 1) {
        const n = 2 + ((rng() * 4) | 0);
        for (let d = 0; d < n; d += 1) dots.push([rng(), rng()]);
      }
      towers.push({ x, w, h, dots });
      x += w + 3 + rng() * 12;
    }
    const shift = -((cam.dist * L.par * 1.6) % span);
    const body = mixHex(level.rock[1], level.haze, 0.5 + (1 - L.a) * 0.3);
    ctx.save();
    ctx.globalAlpha = L.a;
    for (let pass = 0; pass < 2; pass += 1) {
      const ox = shift + pass * span;
      for (const t of towers) {
        const tx = ox + t.x;
        if (tx > cam.W + 4 || tx + t.w < -4) continue;
        const ty = cam.hz - t.h;
        ctx.fillStyle = body;
        ctx.fillRect(tx, ty, t.w, t.h + 6);
        if (t.dots.length) {
          ctx.fillStyle = level.win;
          for (const [dx, dy] of t.dots) ctx.fillRect(tx + 3 + dx * (t.w - 8), ty + 4 + dy * (t.h - 10), 2.2, 1.6);
        }
      }
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawCityWalls(ctx, cam, level, time) {
  const k0 = Math.floor((cam.dist + 1.2) / CITY_SLOT);
  const k1 = Math.floor((cam.dist + 340) / CITY_SLOT);
  const zClip = cam.dist + 1.05;
  const winCol = level.win || '#ffd58a';
  const neon = level.win2 || level.ring.lit;
  for (let k = k1; k >= k0; k -= 1) {
    for (const side of [-1, 1]) {
      const b = cityBuilding(level, k, side);
      if (b.z1 <= zClip + 0.2) continue;
      const zA = Math.max(b.z0, zClip);
      const dMid = (zA + b.z1) / 2 - cam.dist;
      if (dMid > 335) continue;
      const sx = side * b.x;
      // Le bord avant est projeté au plan de coupe (x constant) : pas de trou quand un coin
      // passe derrière la caméra.
      const a0 = project(cam, sx, FLOOR, zA);
      const a1 = project(cam, sx, b.top, zA);
      const b0 = project(cam, sx, FLOOR, b.z1);
      const b1 = project(cam, sx, b.top, b.z1);
      if (!a0 || !a1 || !b0 || !b1) continue;

      const fog = clamp(dMid / 300, 0, 1);
      const fadeA = 1 - fog * 0.8;
      const base = mixHex(level.rock[1 + Math.floor(b.tone * 3)], level.rock[0], 0.25);
      ctx.fillStyle = mixHex(base, level.haze, fog * 0.62);
      ctx.beginPath();
      ctx.moveTo(a1.x, a1.y); ctx.lineTo(a0.x, a0.y); ctx.lineTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y);
      ctx.closePath();
      ctx.fill();

      // Arête de toit et arête d'angle.
      ctx.strokeStyle = rgba(level.rockLight, 0.42 * fadeA);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke();
      if (b.z0 >= zClip) {
        ctx.strokeStyle = rgba(level.rockDark, 0.5 * fadeA);
        ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a0.x, a0.y); ctx.stroke();
      }

      // Fenêtres : bandeaux horizontaux, seulement de près et hors palier bas.
      const nearWin = Q.tier > 0 && dMid < (Q.tier >= 2 ? 150 : 105);
      if (nearWin) {
        const wz0 = Math.max(b.z0 + 0.85, zClip);
        const wz1 = b.z1 - 0.85;
        if (wz1 > wz0 + 0.4) {
          const rows = Math.min(14, Math.floor((b.top - FLOOR - 1.2) / 1.55));
          for (let r = 0; r < rows; r += 1) {
            const y0 = FLOOR + 1.3 + r * 1.55;
            const y1 = y0 + 0.62;
            if (y1 > b.top - 0.3) break;
            const wa = project(cam, sx, y1, wz0);
            const wb = project(cam, sx, y0, wz0);
            const wc = project(cam, sx, y0, wz1);
            const wd = project(cam, sx, y1, wz1);
            if (!wa || !wb || !wc || !wd) continue;
            if (Math.abs(wb.y - wa.y) < 0.9) continue;
            const litRow = Math.sin(b.tone * 40 + r * 2.7) > 0.15;
            ctx.fillStyle = litRow ? rgba(winCol, (0.34 + 0.26 * b.lit) * fadeA) : rgba(level.rockLight, 0.1 * fadeA);
            ctx.beginPath();
            ctx.moveTo(wa.x, wa.y); ctx.lineTo(wb.x, wb.y); ctx.lineTo(wc.x, wc.y); ctx.lineTo(wd.x, wd.y);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // Enseigne néon verticale sur certaines tours (haut/moyen palier).
      if (Q.tier >= 1 && b.sign > 0.58 && dMid < 120) {
        const zs = b.z0 + (b.z1 - b.z0) * 0.28;
        if (zs > zClip) {
          const zs2 = zs + 0.7;
          const ys = FLOOR + 3.2 + b.sign * 4;
          const yt = Math.min(b.top - 0.6, ys + 6.5);
          const q0 = project(cam, sx, yt, zs), q1 = project(cam, sx, ys, zs);
          const q2 = project(cam, sx, ys, zs2), q3 = project(cam, sx, yt, zs2);
          if (q0 && q1 && q2 && q3) {
            ctx.fillStyle = rgba(b.sign > 0.8 ? winCol : neon, 0.78 * fadeA);
            ctx.beginPath();
            ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.lineTo(q3.x, q3.y);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // Balise rouge clignotante au sommet des grandes tours (palier haut).
      if (Q.tier >= 2 && b.tall > 0.72 && dMid < 160 && Math.sin(time * 3.2 + k * 1.7 + side) > 0.2) {
        const bl = project(cam, sx, b.top + 0.35, b.z0 + (b.z1 - b.z0) / 2);
        if (bl) {
          const rr = clamp(bl.s * 0.09, 1.2, 4);
          ctx.fillStyle = `rgba(255,90,110,${0.85 * fadeA})`;
          ctx.beginPath(); ctx.arc(bl.x, bl.y, rr, 0, TAU); ctx.fill();
        }
      }
    }
  }
}

// --- the canyon itself -------------------------------------------------------------
function depthSamples(cam) {
  const ds = [];
  let d = 1.6;
  // Coarser slices on lower tiers: every quad costs a path + a fill in canvas 2D.
  const k = Q.tier === 2 ? 1 : Q.tier === 1 ? 1.4 : 2.1;
  while (d < 520) {
    ds.push(d);
    if (d < 14) d += 1.1 * k;
    else if (d < 46) d += 3.2 * k;
    else if (d < 140) d += 9 * k;
    else if (d < 300) d += 22 * k;
    else d += 55 * k;
  }
  return ds;
}

const BANDS = [0, 0.85, 1.7, 2.6, 3.55, 4.6, 5.75, 7.0, 8.4, 10];

function drawWalls(ctx, cam, level, time) {
  const ds = depthSamples(cam);
  for (const side of [-1, 1]) {
    // 1. Solid face, one quad per depth slice: the base the strata sit on.
    for (let i = ds.length - 1; i > 0; i -= 1) {
      const d0 = ds[i], d1 = ds[i - 1];
      const z0 = cam.dist + d0, z1 = cam.dist + d1;
      const x0 = side * wallInset(level, z0, side);
      const x1 = side * wallInset(level, z1, side);
      const t0 = wallTop(level, z0, side);
      const t1 = wallTop(level, z1, side);
      const a = project(cam, x0, t0, z0);
      const b = project(cam, x0, FLOOR - 0.6, z0);
      const c = project(cam, x1, FLOOR - 0.6, z1);
      const e = project(cam, x1, t1, z1);
      if (!a || !b || !c || !e) continue;
      ctx.fillStyle = rockColor(level, FLOOR + (t0 + t1) * 0.35, (d0 + d1) / 2);
      poly(ctx, [a, b, c, e]);
      ctx.fill();
      const n = Math.sin(z0 * 0.31 + side * 2.3) * 0.5 + Math.sin(z0 * 0.093 + side) * 0.5;
      if (n > 0.15) {
        ctx.fillStyle = rgba(level.rockDark, 0.06 + n * 0.2);
        ctx.fill();
      } else if (n < -0.2) {
        ctx.fillStyle = rgba(level.rockLight, 0.05 + -n * 0.1);
        ctx.fill();
      }
    }

    // 2. Strata: each layer is filled on its own so the wall reads as rock, not paint.
    const bandStep = Q.tier === 0 ? 2 : 1;
    for (let band = 0; band < BANDS.length - 1; band += bandStep) {
      const h0 = BANDS[band];
      const h1 = BANDS[Math.min(band + bandStep, BANDS.length - 1)];
      for (let i = ds.length - 1; i > 0; i -= 1) {
        const d0 = ds[i], d1 = ds[i - 1];
        const z0 = cam.dist + d0, z1 = cam.dist + d1;
        const t0 = wallTop(level, z0, side);
        const t1 = wallTop(level, z1, side);
        const top0 = Math.min(h1, t0);
        const top1 = Math.min(h1, t1);
        if (top0 <= h0 + 0.02 && top1 <= h0 + 0.02) continue;
        const x0 = side * wallInset(level, z0, side);
        const x1 = side * wallInset(level, z1, side);
        const a = project(cam, x0, Math.max(h0, Math.min(top0, h1)), z0);
        const b = project(cam, x0, h0, z0);
        const c = project(cam, x1, h0, z1);
        const e = project(cam, x1, Math.max(h0, Math.min(top1, h1)), z1);
        if (!a || !b || !c || !e) continue;
        // Skip slivers: sub-pixel quads cost as much as big ones.
        if (Math.abs(b.y - a.y) < 0.9 && Math.abs(c.y - e.y) < 0.9) continue;
        ctx.fillStyle = rockColor(level, FLOOR + (h0 + h1) / 2, (d0 + d1) / 2);
        ctx.globalAlpha = band % 2 ? 0.58 : 0.36;
        poly(ctx, [a, b, c, e]);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 3. Erosion ribs: thin vertical shadows that stream past and sell the speed.
    const step = Q.tier === 0 ? 20 : Q.tier === 1 ? 12 : 8;
    const zStart = Math.ceil((cam.dist + 4) / step) * step;
    for (let z = zStart; z < cam.dist + 150; z += step) {
      const d = z - cam.dist;
      const p0 = project(cam, side * wallInset(level, z, side), FLOOR, z);
      const p1 = project(cam, side * wallInset(level, z, side), wallTop(level, z, side), z);
      if (!p0 || !p1) continue;
      ctx.strokeStyle = rgba(level.rockDark, clamp(0.22 - d / 600, 0.03, 0.22));
      ctx.lineWidth = clamp(180 / d, 0.6, 8);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // 4. Crest: a bright rim, then a soft halo above it.
    ctx.beginPath();
    let started = false;
    for (const d of ds) {
      const z = cam.dist + d;
      const p = project(cam, side * wallInset(level, z, side), wallTop(level, z, side), z);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = rgba(level.rockLight, 0.65);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = rgba(level.rockLight, 0.16);
    ctx.lineWidth = 8;
    ctx.stroke();

    // 5. Volume: shade the face top-to-bottom and darken the contact line with the floor.
    const crest = [];
    const base = [];
    for (let i = ds.length - 1; i >= 0; i -= 1) {
      const d = ds[i];
      const z = cam.dist + d;
      const p = project(cam, side * wallInset(level, z, side), wallTop(level, z, side), z);
      if (p) crest.push(p);
    }
    for (let i = 0; i < ds.length; i += 1) {
      const d = ds[i];
      const z = cam.dist + d;
      const p = project(cam, side * wallInset(level, z, side), FLOOR - 0.6, z);
      if (p) base.push(p);
    }
    if (crest.length > 2 && base.length > 2) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(crest[0].x, crest[0].y);
      for (const p of crest) ctx.lineTo(p.x, p.y);
      for (const p of base) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      if (Q.tier > 0) {
      ctx.clip();
      const topY = Math.min(...crest.map((p) => p.y));
      const vg = ctx.createLinearGradient(0, topY, 0, topY + 430);
      vg.addColorStop(0, rgba(level.rockDark, 0.5));
      vg.addColorStop(0.3, rgba(level.rockDark, 0.1));
      vg.addColorStop(0.62, rgba(level.rockLight, 0.05));
      vg.addColorStop(1, rgba(level.rockDark, 0.42));
      ctx.fillStyle = vg;
      ctx.fillRect(0, topY, cam.W, cam.H - topY);
      // ambient occlusion where the rock meets the floor
      ctx.beginPath();
      ctx.moveTo(base[0].x, base[0].y);
      for (const p of base) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = rgba(level.rockDark, 0.55);
      ctx.lineWidth = 14;
      ctx.stroke();

      // cast shadow: the crest throws a soft band down the face, which is what
      // stops the wall from reading as a flat plane
      ctx.beginPath();
      ctx.moveTo(crest[0].x, crest[0].y);
      for (const p of crest) ctx.lineTo(p.x, p.y + 120);
      for (let i = crest.length - 1; i >= 0; i -= 1) ctx.lineTo(crest[i].x, crest[i].y);
      ctx.closePath();
      const sg = ctx.createLinearGradient(0, topY, 0, topY + 130);
      sg.addColorStop(0, rgba(level.rockDark, 0.5));
      sg.addColorStop(0.5, rgba(level.rockDark, 0.18));
      sg.addColorStop(1, rgba(level.rockDark, 0));
      ctx.fillStyle = sg;
      ctx.fill();
      } // end Q.tier > 0 volume block

      // cracks
      const crng = mulberry32(level.seed + (side > 0 ? 5 : 9));
      for (let k = 0; k < (Q.tier === 0 ? 0 : Q.tier === 1 ? 3 : 7); k += 1) {
        const d = 14 + crng() * 120;
        const zz = cam.dist + d;
        const xi = side * (wallInset(level, zz, side) - 0.05);
        const top = wallTop(level, zz, side);
        const a0 = project(cam, xi, top - 0.2, zz);
        const a1 = project(cam, xi, FLOOR + 0.2, zz);
        if (!a0 || !a1) continue;
        const jitter = (crng() - 0.5) * 0.6;
        const mid = project(cam, xi + jitter, (top + FLOOR) / 2, zz);
        ctx.beginPath();
        ctx.moveTo(a0.x, a0.y);
        if (mid) ctx.lineTo(mid.x, mid.y);
        ctx.lineTo(a1.x, a1.y);
        ctx.strokeStyle = rgba(level.rockDark, 0.22);
        ctx.lineWidth = clamp(90 / d, 0.8, 3);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}


/** The river, built row by row so its alpha can fade in near the camera and melt
 *  into the haze far away — a single polygon never loses that "light beam" look. */
function drawRiver(ctx, cam, level, time) {
  if (level.noRiver) return;
  const ds = [];
  const rk = Q.tier === 0 ? 1.8 : 1;
  for (let d = 2; d < 340; d += (d < 16 ? 1.2 : d < 50 ? 3 : d < 120 ? 8 : 22) * rk) ds.push(d);
  const rows = [];
  for (const d of ds) {
    const z = cam.dist + d;
    const cx = riverX(level, z);
    const w = riverW(z);
    const l = project(cam, cx - w, FLOOR + 0.02, z);
    const r = project(cam, cx + w, FLOOR + 0.02, z);
    const c = project(cam, cx, FLOOR + 0.02, z);
    if (l && r && c) rows.push({ d, z, l, r, c });
  }
  if (rows.length < 2) return;

  const quad = (a0, a1, b1, b0) => {
    ctx.beginPath();
    ctx.moveTo(a0.x, a0.y);
    ctx.lineTo(a1.x, a1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.closePath();
  };
  const inset = (p, c, k) => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k });

  for (let i = 0; i < rows.length - 1; i += 1) {
    const r0 = rows[i];
    const r1 = rows[i + 1];
    const d = (r0.d + r1.d) / 2;
    const nearFade = smoothstep((d - 4) / 16);
    const farFade = 1 - smoothstep((d - 200) / 120);
    const a = nearFade * farFade;
    if (a <= 0.01) continue;
    const fog = fogIndex(d) / 13;

    // bank: wet sand, barely wider than the water
    quad(inset(r0.l, r0.c, 1.45), inset(r0.r, r0.c, 1.45), inset(r1.r, r1.c, 1.45), inset(r1.l, r1.c, 1.45));
    ctx.fillStyle = mixHex(level.river[0], level.haze, fog * 0.9);
    ctx.globalAlpha = a * 0.85;
    ctx.fill();

    // water body: deep near, sky-reflection far
    const tone = mixHex(level.river[0], level.river[2], clamp(1 - d / 150, 0, 1) * 0.85);
    quad(r0.l, r0.r, r1.r, r1.l);
    ctx.fillStyle = mixHex(tone, level.haze, fog * 0.8);
    ctx.globalAlpha = a;
    ctx.fill();

    // sheen down the middle
    if (Q.tier > 0) {
      ctx.globalCompositeOperation = 'lighter';
      quad(inset(r0.l, r0.c, 0.55), inset(r0.r, r0.c, 0.55), inset(r1.r, r1.c, 0.55), inset(r1.l, r1.c, 0.55));
      ctx.fillStyle = rgba(level.river[2], 0.12);
      ctx.globalAlpha = a;
      ctx.fill();
      quad(inset(r0.l, r0.c, 0.22), inset(r0.r, r0.c, 0.22), inset(r1.r, r1.c, 0.22), inset(r1.l, r1.c, 0.22));
      ctx.fillStyle = rgba(level.river[3], 0.16);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.globalAlpha = 1;

  // Specular glints, flattened by perspective so they read as light on water.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const srng = mulberry32(level.seed + 31);
  const glints = Q.tier === 0 ? 0 : Q.tier === 1 ? 14 : 30;
  for (let i = 0; i < glints; i += 1) {
    const phase = srng();
    const d = 12 + ((phase * 150 + time * (18 + phase * 26)) % 150);
    const z = cam.dist + d;
    const cx = riverX(level, z);
    const w = riverW(z) * 0.7;
    const p = project(cam, cx + (srng() - 0.5) * 2 * w, FLOOR + 0.05, z);
    if (!p) continue;
    const w2 = clamp(p.s * (0.1 + srng() * 0.26), 1.2, 28);
    const h2 = clamp(p.s * 0.02, 0.5, 3);
    ctx.fillStyle = rgba(level.river[3], 0.1 + srng() * 0.32);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w2, h2, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloor(ctx, cam, level, time) {
  // Base: a gradient from the horizon haze down to the near floor tone.
  const near = project(cam, 0, FLOOR, cam.dist + 3.2);
  const far = project(cam, 0, FLOOR, cam.dist + 400);
  const y0 = far ? far.y : cam.hz;
  const y1 = near ? near.y : cam.H + 200;
  const g = ctx.createLinearGradient(0, y0, 0, Math.max(y1, y0 + 10));
  g.addColorStop(0, mixHex(level.floor[2], level.haze, 0.85));
  g.addColorStop(0.35, mixHex(level.floor[1], level.haze, 0.35));
  g.addColorStop(1, level.floor[0]);
  ctx.fillStyle = g;
  ctx.fillRect(-220, y0, cam.W + 440, cam.H - y0 + 320);

  // Salt / rock plates: quads that stream toward the camera.
  const rng = mulberry32(level.seed + 7);
  const ds = [3, 4, 5.4, 7, 9, 11.5, 15, 19, 24, 30, 38, 48, 60, 76, 96, 122, 155, 200, 260, 340];
  ctx.save();
  for (let i = 0; i < ds.length - 1; i += 1) {
    const d0 = ds[i], d1 = ds[i + 1];
    const z0 = cam.dist + d0, z1 = cam.dist + d1;
    const halfW0 = wallInset(level, z0, 1) - 0.6;
    const halfW1 = wallInset(level, z1, 1) - 0.6;
    const n = Q.tier === 0 ? 3 : 5;
    for (let k = 0; k < n; k += 1) {
      const s0 = -1 + (2 * k) / n;
      const s1 = -1 + (2 * (k + 1)) / n;
      const tone = rng();
      const a = project(cam, halfW0 * s0, FLOOR, z0);
      const b = project(cam, halfW0 * s1, FLOOR, z0);
      const c = project(cam, halfW1 * s1, FLOOR, z1);
      const e = project(cam, halfW1 * s0, FLOOR, z1);
      if (!a || !b || !c || !e) continue;
      const fog = fogIndex(d0) / 13;
      const base = mixHex(level.salt, level.floor[1], 0.25 + tone * 0.4);
      ctx.fillStyle = mixHex(base, level.haze, fog * 0.9);
      ctx.globalAlpha = 0.2 + tone * 0.22;
      poly(ctx, [a, b, c, e]);
      ctx.fill();
    }
  }
  ctx.restore();

  // Contour lines across the flats: cheap, and they sell forward speed better than
  // any amount of texture, because they converge on the vanishing point.
  ctx.save();
  const contours = Q.tier === 0 ? 8 : 16;
  for (let i = 0; i < contours; i += 1) {
    const d = 6 + i * 9 + ((time * 26) % 9);
    const z = cam.dist + d;
    ctx.beginPath();
    let started = false;
    for (let k = 0; k <= 10; k += 1) {
      const t = -1 + k * 0.2;
      const p = project(cam, t * (wallInset(level, z, 1) - 1), FLOOR, z);
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = rgba(level.rockDark, clamp(0.22 - d / 160, 0.02, 0.22));
    ctx.lineWidth = clamp(60 / d, 0.7, 5);
    ctx.stroke();
  }
  ctx.restore();

  drawRiver(ctx, cam, level, time);

  // Scattered outcrops give the flats a sense of scale and of speed.
  ctx.save();
  const orng = mulberry32(level.seed + 57);
  const outcropCount = Q.tier === 0 ? 10 : Q.tier === 1 ? 18 : 26;
  for (let i = 0; i < outcropCount; i += 1) {
    const phase = orng();
    const d = 12 + ((phase * 190 + (i * 17) % 40) % 190);
    const z = cam.dist + d;
    const span = wallInset(level, z, 1) * 0.82;
    const ox = (orng() * 2 - 1) * span;
    if (Math.abs(ox - riverX(level, z)) < riverW(z) + 1.2) continue;
    const p = project(cam, ox, FLOOR, z);
    if (!p) continue;
    const rw = clamp(p.s * (0.5 + orng() * 1.4), 2, 260);
    const rh = rw * 0.22;
    const og = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rw);
    og.addColorStop(0, rgba(level.rockDark, 0.22));
    og.addColorStop(0.7, rgba(level.rockDark, 0.08));
    og.addColorStop(1, rgba(level.rockDark, 0));
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rw, Math.max(1.5, rh), 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Near-field floor darkening so the eye is pulled to the horizon.
  const dark = ctx.createLinearGradient(0, cam.H * 0.62, 0, cam.H);
  dark.addColorStop(0, 'rgba(30,10,6,0)');
  dark.addColorStop(1, 'rgba(30,10,6,0.38)');
  ctx.fillStyle = dark;
  ctx.fillRect(-220, cam.H * 0.62, cam.W + 440, cam.H * 0.38 + 120);

  // Sun reflection column on the floor haze.
  if (Q.tier > 0) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rx = cam.W * level.sun.x;
  const refl = ctx.createLinearGradient(0, cam.hz, 0, cam.H);
  refl.addColorStop(0, rgba(level.sun.halo, 0.16));
  refl.addColorStop(1, rgba(level.sun.halo, 0));
  ctx.fillStyle = refl;
  ctx.beginPath();
  ctx.moveTo(rx - 40, cam.hz);
  ctx.lineTo(rx + 40, cam.hz);
  ctx.lineTo(rx + 220, cam.H);
  ctx.lineTo(rx - 220, cam.H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  }
}

// --- hazards: rock spires and floating shards --------------------------------------
function drawHazards(ctx, cam, level, list) {
  for (const h of list) {
    const p = project(cam, h.ox, FLOOR, h.z);
    if (!p) continue;
    const top = project(cam, h.ox, FLOOR + h.h * 2.1, h.z);
    if (!top) continue;
    const w = clamp(h.w * p.s, 1.5, 600);
    const H2 = p.y - top.y;
    if (H2 < 2) continue;
    const fog = fogIndex(p.d) / 13;
    const dark = mixHex(level.rockDark, level.haze, fog * 0.8);
    const lit = mixHex(level.rock[4], level.haze, fog * 0.7);
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.75, p.y);
    ctx.lineTo(p.x - w * 0.18, top.y + H2 * 0.12);
    ctx.lineTo(p.x + w * 0.08, top.y);
    ctx.lineTo(p.x + w * 0.5, top.y + H2 * 0.3);
    ctx.lineTo(p.x + w * 0.85, p.y);
    ctx.closePath();
    const gg = ctx.createLinearGradient(p.x - w, 0, p.x + w, 0);
    gg.addColorStop(0, lit);
    gg.addColorStop(0.45, mixHex(lit, dark, 0.55));
    gg.addColorStop(1, dark);
    ctx.fillStyle = gg;
    ctx.fill();
    ctx.strokeStyle = rgba(level.rockLight, 0.35);
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

// --- rings -------------------------------------------------------------------------
function drawRing(ctx, cam, level, ring, time, isNext, bloom) {
  const p = project(cam, ring.ox, ring.oy, ring.z);
  if (!p) return;
  const R = ring.r * p.s;
  if (R < 2) return;
  const fade = clamp((340 - p.d) / 90, 0, 1) * clamp((R - 2) / 12, 0, 1);
  if (fade <= 0.01) return;
  const pal = ring.gold
    ? { body: '#7a4a06', lit: '#ffe066', spark: '#fffbe6', light: '#ffb63c' }
    : level.ring;
  const pulse = 0.86 + 0.14 * Math.sin(time * 3.1 + ring.id * 0.7);

  // Outer halo, both on the scene and on the bloom buffer.
  const haloR = R * 2.05;
  if (Q.tier > 0 && p.d < 260) {
    const halo = ctx.createRadialGradient(p.x, p.y, R * 0.65, p.x, p.y, haloR);
    halo.addColorStop(0, rgba(pal.light, 0.20 * fade * pulse));
    halo.addColorStop(0.45, rgba(pal.light, 0.08 * fade * pulse));
    halo.addColorStop(1, rgba(pal.light, 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, haloR, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (bloom) {
    bloom.save();
    bloom.globalCompositeOperation = 'lighter';
    bloom.strokeStyle = rgba(pal.light, 0.62 * fade);
    bloom.lineWidth = R * 0.4;
    bloom.beginPath();
    bloom.arc(p.x, p.y, R * 0.93, 0, TAU);
    bloom.stroke();
    bloom.restore();
  }

  // Torus body: dark outer wall, then a lit inner wall offset toward the light.
  ctx.save();
  ctx.lineWidth = Math.max(1.6, R * 0.185);
  ctx.strokeStyle = rgba('#0b0704', 0.55 * fade);
  ctx.beginPath();
  ctx.arc(p.x, p.y, R, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.2, R * 0.155);
  ctx.strokeStyle = mixHex(pal.body, level.haze, clamp(p.d / 420, 0, 0.6));
  ctx.beginPath();
  ctx.arc(p.x, p.y, R, 0, TAU);
  ctx.stroke();

  ctx.lineWidth = Math.max(0.8, R * 0.075);
  const lg = ctx.createLinearGradient(p.x - R, p.y - R, p.x + R, p.y + R);
  lg.addColorStop(0, pal.lit);
  lg.addColorStop(0.5, mixHex(pal.lit, pal.body, 0.55));
  lg.addColorStop(1, pal.body);
  ctx.strokeStyle = lg;
  ctx.beginPath();
  ctx.arc(p.x, p.y, R - R * 0.075, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // Inner sparkle rim + tick lights.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(pal.spark, 0.5 * fade);
  ctx.lineWidth = Math.max(0.7, R * 0.018);
  ctx.beginPath();
  ctx.arc(p.x, p.y, R * 0.9, 0, TAU);
  ctx.stroke();
  const fullTicks = ring.gold ? 20 : 14;
  // Far or low-tier rings keep a few lights: each one is a radial gradient fill.
  const ticks = Q.tier === 0 ? 6 : Q.tier === 1 ? (p.d < 150 ? fullTicks : 8) : (p.d < 210 ? fullTicks : 8);
  for (let i = 0; i < ticks; i += 1) {
    const a = (i / ticks) * TAU + time * (ring.gold ? 1.1 : 0.6) + ring.id;
    const tx = p.x + Math.cos(a) * R * 0.925;
    const ty = p.y + Math.sin(a) * R * 0.925;
    const tr = clamp(R * 0.035, 0.8, 7) * (0.7 + 0.5 * Math.sin(time * 5 + i));
    glowDot(ctx, tx, ty, tr * 2.2, rgba(pal.spark, 0.85 * fade), 1);
    if (bloom) glowDot(bloom, tx, ty, tr * 3, rgba(pal.light, 0.5 * fade), 1);
  }
  ctx.restore();

  // Next-ring guidance: four chevrons aimed at the centre.
  if (isNext && p.d < 220) {
    const a = 0.35 + 0.25 * Math.sin(time * 5);
    ctx.save();
    ctx.strokeStyle = rgba(pal.spark, a);
    ctx.lineWidth = Math.max(1.2, R * 0.02);
    for (let i = 0; i < 4; i += 1) {
      const ang = (i / 4) * TAU + Math.PI / 4;
      const r0 = R * 1.28;
      const r1 = R * 1.14;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(ang) * r0, p.y + Math.sin(ang) * r0);
      ctx.lineTo(p.x + Math.cos(ang) * r1, p.y + Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawWorld(ctx, cam, level, field, state, time, bloom) {
  drawSky(ctx, cam, level, time);
  if (level.theme === 'city') {
    drawSkyline(ctx, cam, level, time);
    drawFloor(ctx, cam, level, time);
    drawCityWalls(ctx, cam, level, time);
  } else {
    drawMesas(ctx, cam, level, time);
    drawFloor(ctx, cam, level, time);
    drawWalls(ctx, cam, level, time);
  }

  const objs = [];
  const nextId = state && state.nextRingId;
  for (const r of field.rings) {
    const d = r.z - cam.dist;
    if (d < 1 || d > 360) continue;
    objs.push({ d, kind: 'ring', o: r });
  }
  for (const h of field.hazards) {
    const d = h.z - cam.dist;
    if (d < 1 || d > 320) continue;
    objs.push({ d, kind: 'hazard', o: h });
  }
  objs.sort((a, b) => b.d - a.d);

  const ringBuf = [];
  const hazBuf = [];
  for (const o of objs) {
    if (o.kind === 'ring') {
      drawRing(ctx, cam, level, o.o, time, o.o.id === nextId, bloom);
    } else {
      hazBuf.push(o.o);
    }
  }
  drawHazards(ctx, cam, level, hazBuf);
  return ringBuf;
}

/** Projected screen position of an object, for popups. */
export function screenOf(cam, x, y, z) {
  return project(cam, x, y, z);
}
