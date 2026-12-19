// The aircraft. Layered vector art in screen space: wings first, then the airframe,
// canopy, fin, nozzle and lights, with an animated afterburner and wingtip vapour.
// The API is one call per frame; nothing here touches game state.
import { clamp, rgba, TAU } from '../core/mathx.js';
import { glowDot } from './draw.js';

const BODY_TOP = '#f4f8fb';
const BODY_MID = '#c2cedb';
const BODY_LOW = '#6c7a89';
const BODY_DARK = '#2c3846';

function mirrored(ctx, dir, draw) {
  ctx.save();
  ctx.scale(dir, 1);
  draw();
  ctx.restore();
}

import { Q } from './quality.js';

export function drawPlane(ctx, opts) {
  const {
    x, y, scale = 1, roll = 0, pitch = 0, speed = 40, cruise = 40,
    boosting = false, time = 0, accent = '#2ff0e0', bloom, damage = 0,
  } = opts;

  const sp = clamp(speed / cruise, 0.3, 2);
  const s = scale * (0.94 + 0.1 * sp);
  const bob = Math.sin(time * 1.6) * 2.4 + Math.sin(time * 3.1) * 1.1;
  const sway = Math.sin(time * 1.05) * 2.8;

  ctx.save();
  ctx.translate(x + sway, y + bob - pitch * 26);
  ctx.rotate(roll * 0.26);
  ctx.scale(s, s);

  // --- cast shadow -------------------------------------------------------------
  ctx.save();
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(14, 92, 96, 15, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // --- afterburner -------------------------------------------------------------
  const flame = 30 + 36 * sp + (boosting ? 52 : 0) + Math.sin(time * 24) * 5;
  const flick = 0.8 + 0.2 * Math.sin(time * 39);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fg = ctx.createLinearGradient(0, 18, 0, 18 + flame);
  fg.addColorStop(0, rgba('#ffffff', 0.98));
  fg.addColorStop(0.14, rgba('#d8fbff', 0.85));
  fg.addColorStop(0.4, rgba(accent, 0.55));
  fg.addColorStop(1, rgba(accent, 0));
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-12, 16);
  ctx.quadraticCurveTo(-7, 16 + flame * 0.55, 0, 16 + flame * flick);
  ctx.quadraticCurveTo(7, 16 + flame * 0.55, 12, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.6 * flick);
  ctx.beginPath();
  ctx.ellipse(0, 20, 5.5, 9 + flame * 0.1, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (bloom) glowDot(bloom, x, y + 26 * s, 22 * s + flame * 0.55, rgba(accent, 0.65), 1);

  // --- wings -------------------------------------------------------------------
  const wing = () => {
    // Main wing: broad root, swept tip, dark trailing edge.
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.lineTo(60, 10);
    ctx.lineTo(120, 26);
    ctx.lineTo(116, 40);
    ctx.lineTo(56, 30);
    ctx.lineTo(12, 20);
    ctx.closePath();
    const g = ctx.createLinearGradient(10, -6, 110, 36);
    g.addColorStop(0, BODY_TOP);
    g.addColorStop(0.35, BODY_MID);
    g.addColorStop(0.75, '#8b98a6');
    g.addColorStop(1, '#4a5663');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,14,22,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Trailing edge shadow
    ctx.beginPath();
    ctx.moveTo(56, 30);
    ctx.lineTo(116, 40);
    ctx.lineTo(112, 46);
    ctx.lineTo(54, 34);
    ctx.closePath();
    ctx.fillStyle = 'rgba(18,26,36,0.55)';
    ctx.fill();

    // Leading-edge accent
    ctx.beginPath();
    ctx.moveTo(12, -2);
    ctx.lineTo(62, 12);
    ctx.lineTo(120, 27);
    ctx.strokeStyle = rgba(accent, 0.8);
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Flap, deflected by roll
    const flap = clamp(roll * 14, -10, 10);
    ctx.beginPath();
    ctx.moveTo(58, 26);
    ctx.lineTo(104, 36);
    ctx.lineTo(101, 42 + flap * 0.45);
    ctx.lineTo(56, 31 + flap * 0.65);
    ctx.closePath();
    ctx.fillStyle = 'rgba(26,38,52,0.5)';
    ctx.fill();

    // Pylon + stores: two small shapes that make the silhouette read as a jet.
    ctx.fillStyle = '#8d9aa8';
    ctx.beginPath();
    ctx.ellipse(74, 36, 9, 3.4, 0.18, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,16,24,0.4)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(96, 40, 7, 3, 0.2, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Wingtip: small winglet, then the navigation light
    ctx.beginPath();
    ctx.moveTo(120, 26);
    ctx.lineTo(126, 20);
    ctx.lineTo(128, 34);
    ctx.lineTo(116, 40);
    ctx.closePath();
    ctx.fillStyle = '#5b6a79';
    ctx.fill();
    glowDot(ctx, 126, 30, 15, 'rgba(255,64,58,0.5)', 1);
    if (bloom) glowDot(bloom, x + dirSign * 126 * s, y + 30 * s, 20 * s, 'rgba(255,70,60,0.75)', 1);
  };
  let dirSign = 1;
  mirrored(ctx, 1, wing);
  dirSign = -1;
  mirrored(ctx, -1, wing);

  // --- tailplanes ---------------------------------------------------------------
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.lineTo(52, 30);
    ctx.lineTo(48, 37);
    ctx.lineTo(9, 23);
    ctx.closePath();
    const tg = ctx.createLinearGradient(8, 12, 50, 36);
    tg.addColorStop(0, BODY_MID);
    tg.addColorStop(1, '#5c6875');
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,14,22,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // --- fuselage ----------------------------------------------------------------
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.bezierCurveTo(13, -36, 17, -8, 14, 18);
  ctx.lineTo(-14, 18);
  ctx.bezierCurveTo(-17, -8, -13, -36, 0, -44);
  ctx.closePath();
  const body = ctx.createLinearGradient(-18, -44, 18, 20);
  body.addColorStop(0, BODY_TOP);
  body.addColorStop(0.3, BODY_MID);
  body.addColorStop(0.62, BODY_LOW);
  body.addColorStop(1, BODY_DARK);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,14,22,0.6)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Spine highlight and panel lines
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.quadraticCurveTo(4, -14, 3, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(16,26,38,0.28)';
  ctx.lineWidth = 0.9;
  for (const yy of [-18, -4, 8]) {
    ctx.beginPath();
    ctx.moveTo(-11, yy);
    ctx.quadraticCurveTo(0, yy + 3, 11, yy);
    ctx.stroke();
  }

  // Side intakes
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.beginPath();
    ctx.moveTo(13, -6);
    ctx.lineTo(20, -2);
    ctx.lineTo(20, 14);
    ctx.lineTo(13, 12);
    ctx.closePath();
    ctx.fillStyle = '#1b2734';
    ctx.fill();
    ctx.strokeStyle = rgba(accent, 0.5);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // Canopy
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.bezierCurveTo(10, -35, 10, -18, 0, -13);
  ctx.bezierCurveTo(-10, -18, -10, -35, 0, -42);
  const can = ctx.createLinearGradient(0, -42, 0, -13);
  can.addColorStop(0, 'rgba(214,248,255,0.96)');
  can.addColorStop(0.42, 'rgba(46,120,164,0.94)');
  can.addColorStop(1, 'rgba(8,26,44,0.98)');
  ctx.fillStyle = can;
  ctx.fill();
  ctx.strokeStyle = rgba(accent, 0.6);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.ellipse(-2.6, -32, 2.1, 6.4, -0.18, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Vertical fin
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(3.5, -62);
  ctx.lineTo(11, -56);
  ctx.lineTo(8, -18);
  ctx.closePath();
  const fin = ctx.createLinearGradient(0, -62, 10, -18);
  fin.addColorStop(0, '#eef4f9');
  fin.addColorStop(0.5, '#a9b6c3');
  fin.addColorStop(1, '#4a5663');
  ctx.fillStyle = fin;
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,14,22,0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // Kills the "glider" read: a solid accent on the fin
  ctx.beginPath();
  ctx.moveTo(4.6, -56);
  ctx.lineTo(8.4, -36);
  ctx.strokeStyle = rgba(accent, 0.95);
  ctx.lineWidth = 2;
  ctx.stroke();

  // Nozzle petals
  ctx.beginPath();
  ctx.ellipse(0, 17, 12, 5.5, 0, 0, TAU);
  ctx.fillStyle = '#141d28';
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,210,225,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Navigation strobe on the fin tip
  if ((time % 1.3) < 0.08) glowDot(ctx, 6, -61, 14, 'rgba(255,255,255,0.95)', 1);

  // Damage
  if (damage > 0.05) {
    ctx.save();
    ctx.globalAlpha = clamp(damage, 0, 1) * 0.6;
    ctx.fillStyle = '#1a120c';
    ctx.beginPath();
    ctx.ellipse(-6, 4, 6.5, 10, 0.35, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // --- wingtip vapour ----------------------------------------------------------
  if (sp > 1.12 && Q.tier > 0) {
    const a = clamp((sp - 1.12) * 1.7, 0, 0.5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const dir of [-1, 1]) {
      const g = ctx.createLinearGradient(x + dir * 118 * s, y, x + dir * 210 * s, y + 46 * s);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.moveTo(x + dir * 118 * s, y + 30 * s);
      ctx.quadraticCurveTo(x + dir * 165 * s, y + 38 * s, x + dir * 214 * s, y + 58 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  return { x, y, s };
}

export function drawContrails(ctx, list) {
  if (!list.length || Q.tier === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const c of list) {
    const a = clamp(c.life / c.max, 0, 1) * 0.15;
    const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
    g.addColorStop(0, `rgba(222,242,255,${a})`);
    g.addColorStop(1, 'rgba(222,242,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function updateContrails(list, dt) {
  for (const c of list) {
    c.life -= dt;
    c.y += c.vy * dt;
    c.x += c.vx * dt;
    c.r += dt * 42;
  }
  for (let i = list.length - 1; i >= 0; i -= 1) if (list[i].life <= 0) list.splice(i, 1);
  return list;
}
