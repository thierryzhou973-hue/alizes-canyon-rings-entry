#!/usr/bin/env python3
# ALIZÉS v5.7 « RAY TRACED » — patch d'upgrade unique et atomique.
#   FLUIDITÉ : DRS continu, tampon ciel demi-résolution, sprites de glow, cache de
#              mesure de texte, pooling sans splice, lots de traits de roche, alpha
#              global au lieu de chaînes rgba par frame.
#   RAY TRACING : reflets marchés par rayons (stochastique + Fresnel), occlusion
#              ambiante par sondage d'horizon 8 directions, dans le passe GPU.
#   CONTENU  : niveau 5 « Storm Ridge » (orage : pluie, éclairs, tonnerre, rafales),
#              anneaux mobiles / turbo / temps, 10 défis du jour (3 tirés/jour),
#              8 médailles persistées, version v5.7.
import sys

path = sys.argv[1]
t = open(path, encoding='utf-8').read()
n_repl = 0

def rep(old, new, label):
    global t, n_repl
    c = t.count(old)
    assert c == 1, f"{label}: {c} occurrences au lieu de 1"
    t = t.replace(old, new)
    n_repl += 1
    print(f"  ok  {label}")

def splice(start_marker, end_marker, new, label):
    """Remplace [start_marker, end_marker] (1re occurrence) par new."""
    global t, n_repl
    i = t.index(start_marker)
    j = t.index(end_marker, i) + len(end_marker)
    t = t[:i] + new + t[j:]
    n_repl += 1
    print(f"  ok  {label}")

# ══════════════════════════════════════════════════════════════════════════════
# 1. core/levels.js — niveau 5 « Storm Ridge »
# ══════════════════════════════════════════════════════════════════════════════
STORM = """    win2: '#7fe8ff',     // néons froids
  },
  {
    id: 'storm',
    number: 5,
    title: 'Storm Ridge',
    subtitle: 'Orage sur la crête, vent de travers',
    seed: 5505,
    timeLimit: 88,
    cruise: 48,
    difficulty: 1.45,
    weather: 'storm',
    sky: [
      [0, '#04070c'], [0.3, '#0b121c'], [0.55, '#18222e'],
      [0.75, '#2b3947'], [0.9, '#45586a'], [1, '#6d8294'],
    ],
    fog: '#26313c',
    haze: '#7c93a6',
    sun: { x: 0.32, y: 0.17, r: 0.045, core: '#cfdde6', halo: '#8fb0c4' },
    rock: ['#0a1119', '#121c27', '#1a2836', '#243545', '#2f4354', '#3c5264', '#4c6478'],
    rockLight: '#a9c2d4',
    rockDark: '#05090e',
    floor: ['#1b2732', '#131d26', '#0a1219'],
    salt: '#2b3946',
    saltShade: '#1c2732',
    river: ['#081620', '#12404f', '#2f97a8', '#bfeef5'],
    ring: { body: '#0d2a3c', lit: '#66e0ff', spark: '#eafcff', light: '#49c8ff' },
    stars: 0,
    aurora: false,
    goldChance: 0.12,
    speedSense: 1.3,
    grade: [0.96, 1.0, 1.06], expo: 0.99, heatHaze: 0.4,
    moveChance: 0.2, boostChance: 0.09, timeChance: 0.08,
  },
];"""
rep("    win2: '#7fe8ff',     // néons froids\n  },\n];", STORM, "niveau 5 Storm Ridge")

# Chances d'anneaux spéciaux sur les 4 niveaux existants (config externalisée).
rep("grade: [1.06, 0.99, 0.94], expo: 1.03, heatHaze: 1.15,",
    "grade: [1.06, 0.99, 0.94], expo: 1.03, heatHaze: 1.15,\n    moveChance: 0.12, boostChance: 0.08, timeChance: 0.07,",
    "types anneaux · canyon")
rep("grade: [1.03, 1.01, 0.985], expo: 1.0, heatHaze: 1.35,",
    "grade: [1.03, 1.01, 0.985], expo: 1.0, heatHaze: 1.35,\n    moveChance: 0.14, boostChance: 0.08, timeChance: 0.07,",
    "types anneaux · salt")
rep("grade: [0.95, 1.0, 1.09], expo: 0.98, heatHaze: 0.5,",
    "grade: [0.95, 1.0, 1.09], expo: 0.98, heatHaze: 0.5,\n    moveChance: 0.16, boostChance: 0.09, timeChance: 0.08,",
    "types anneaux · night")
rep("grade: [1.04, 0.98, 1.03], expo: 1.01, heatHaze: 0.8,",
    "grade: [1.04, 0.98, 1.03], expo: 1.01, heatHaze: 0.8,\n    moveChance: 0.18, boostChance: 0.09, timeChance: 0.08,",
    "types anneaux · city")

# PAR du niveau 5.
rep("const PAR = [37000, 62000, 95000, 124000];",
    "const PAR = [37000, 62000, 95000, 124000, 152000];", "PAR niveau 5")

# Anneaux : kinds + position mobile déterministe.
RING_PUSH_OLD = """    field.rings.push({
      id: field.index,
      z,
      ox: clamp(p.x + jitter, -RING_X, RING_X),
      oy: clamp(p.y + (rng() - 0.5) * 0.35, -LANE.y + 0.9, LANE.y - 0.9),
      r,
      gold: rng() < level.goldChance,
      judged: false,
      result: null,        // 'thread' | 'graze' | 'miss'
    });"""
RING_PUSH_NEW = """    // Type d'anneau : or, mobile (oscillant), turbo, ou temps bonus.
    const kindRoll = rng();
    const gc = level.goldChance;
    const mc = level.moveChance ?? 0.14;
    const bc = level.boostChance ?? 0.08;
    const tc = level.timeChance ?? 0.07;
    let kind = 'plain';
    if (kindRoll < gc) kind = 'gold';
    else if (kindRoll < gc + mc) kind = 'move';
    else if (kindRoll < gc + mc + bc) kind = 'boost';
    else if (kindRoll < gc + mc + bc + tc) kind = 'time';
    const ring = {
      id: field.index,
      z,
      ox: clamp(p.x + jitter, -RING_X, RING_X),
      oy: clamp(p.y + (rng() - 0.5) * 0.35, -LANE.y + 0.9, LANE.y - 0.9),
      r,
      kind,
      gold: kind === 'gold',
      judged: false,
      result: null,        // 'thread' | 'graze' | 'miss'
    };
    if (kind === 'move') {
      // Chorégraphie mobile déterministe : même seed → même course, à la frame près.
      const mrng = mulberry32((level.seed * 31 + field.index * 104729) | 0);
      ring.move = {
        ax: 0.7 + mrng() * 1.0,
        ay: 0.3 + mrng() * 0.4,
        fx: 0.55 + mrng() * 0.5,
        fy: 0.5 + mrng() * 0.45,
        ph: mrng() * Math.PI * 2,
      };
    }
    field.rings.push(ring);"""
rep(RING_PUSH_OLD, RING_PUSH_NEW, "génération anneaux (4 types)")

RING_POS = """/** Position réelle d'un anneau à l'instant t : les anneaux mobiles oscillent
 *  autour de leur base, les autres sont fixes. Déterministe, sans allocation. */
function ringPosAt(ring, t) {
  if (!ring.move) return ring;
  const m = ring.move;
  return {
    ox: clamp(ring.ox + Math.sin(t * m.fx + m.ph) * m.ax, -RING_X - 1.2, RING_X + 1.2),
    oy: clamp(ring.oy + Math.sin(t * m.fy + m.ph * 1.7) * m.ay, -LANE.y + 0.55, LANE.y - 0.55),
  };
}

__exports.RING_R = RING_R;
__exports.LANE = LANE;"""
rep("__exports.RING_R = RING_R;\n__exports.LANE = LANE;", RING_POS, "ringPosAt()")
rep("__exports.pruneField = pruneField;",
    "__exports.pruneField = pruneField;\n__exports.ringPosAt = ringPosAt;", "export ringPosAt")

# ══════════════════════════════════════════════════════════════════════════════
# 2. core/physics.js — jugement sur position mobile + effets boost/temps
# ══════════════════════════════════════════════════════════════════════════════
rep("const { LANE, RING_R } = __require(\"core/levels.js\");",
    "const { LANE, RING_R, ringPosAt } = __require(\"core/levels.js\");", "physics import ringPosAt")

JUDGE_OLD = """    const t = at(ring.z);
    const dx = crossX(t) - ring.ox;
    const dy = crossY(t) - ring.oy;
    const d = Math.hypot(dx, dy);
    const gold = !!ring.gold;"""
JUDGE_NEW = """    const t = at(ring.z);
    const rp = ringPosAt(ring, s.elapsed + dt * t);
    const dx = crossX(t) - rp.ox;
    const dy = crossY(t) - rp.oy;
    const d = Math.hypot(dx, dy);
    const gold = !!ring.gold;
    const kind = ring.kind || 'plain';"""
rep(JUDGE_OLD, JUDGE_NEW, "jugement sur position mobile")

THREAD_OLD = """      n.timeLeft += gold ? TIME_PER_GOLD : TIME_PER_RING;
      n.boost = clamp(n.boost + BOOST_PER_RING, 0, 1);
      n.flash = 1;
      ev.push({
        type: 'thread', ring, points: pts, precision: extra, total: pts + extra, perfect: ratio < 0.22,
        gold, x: ring.ox, y: ring.oy, z: ring.z, mult: multiplier(n.combo),
      });"""
THREAD_NEW = """      n.timeLeft += gold ? TIME_PER_GOLD : TIME_PER_RING;
      n.boost = clamp(n.boost + BOOST_PER_RING, 0, 1);
      let kindFx = null;
      if (kind === 'boost') { n.boost = 1; n.heat = Math.max(0, n.heat - 0.55); kindFx = 'boost'; }
      else if (kind === 'time') { n.timeLeft += 5; kindFx = 'time'; }
      n.flash = 1;
      ev.push({
        type: 'thread', ring, points: pts, precision: extra, total: pts + extra, perfect: ratio < 0.22,
        gold, kind, kindFx, x: rp.ox, y: rp.oy, z: ring.z, mult: multiplier(n.combo),
      });"""
rep(THREAD_OLD, THREAD_NEW, "effets anneaux turbo/temps")

rep("ev.push({ type: 'graze', ring, points: pts, x: (ring.ox + crossX(t)) / 2, y: (ring.oy + crossY(t)) / 2, z: ring.z });",
    "ev.push({ type: 'graze', ring, points: pts, x: (rp.ox + crossX(t)) / 2, y: (rp.oy + crossY(t)) / 2, z: ring.z });",
    "événement frôlement (pos mobile)")
rep("ev.push({ type: 'miss', ring, x: ring.ox, y: ring.oy, z: ring.z });",
    "ev.push({ type: 'miss', ring, x: rp.ox, y: rp.oy, z: ring.z });",
    "événement raté (pos mobile)")

AUTO_OLD = """function autopilot(state, field) {
  const target = nearestRing(field, state.dist);
  if (!target) return { x: 0, y: 0, boost: false, brake: false };
  const lead = clamp((target.z - state.dist) / 150, 0.2, 1);
  const dx = target.ox - state.camX;
  const dy = target.oy - state.camY;"""
AUTO_NEW = """function autopilot(state, field) {
  const target = nearestRing(field, state.dist);
  if (!target) return { x: 0, y: 0, boost: false, brake: false };
  const tp = ringPosAt(target, state.elapsed + (target.z - state.dist) / Math.max(20, state.speed));
  const lead = clamp((target.z - state.dist) / 150, 0.2, 1);
  const dx = tp.ox - state.camX;
  const dy = tp.oy - state.camY;"""
rep(AUTO_OLD, AUTO_NEW, "autopilote vise les anneaux mobiles")

# ══════════════════════════════════════════════════════════════════════════════
# 3. gfx/world.js — ciel demi-résolution, orage, anneaux mobiles, lots, motes
# ══════════════════════════════════════════════════════════════════════════════
rep("const { RING_R, pathAt } = __require(\"core/levels.js\");",
    "const { RING_R, pathAt, ringPosAt } = __require(\"core/levels.js\");", "world import ringPosAt")

# --- drawRing : signature + palette par type + traînée mobile -------------------
rep("function drawRing(ctx, cam, level, ring, time, isNext, bloom) {\n  const p = project(cam, ring.ox, ring.oy, ring.z);",
    "function drawRing(ctx, cam, level, ring, time, isNext, bloom, ox = ring.ox, oy = ring.oy) {\n  const p = project(cam, ox, oy, ring.z);",
    "drawRing signature dynamique")

PAL_OLD = """  const pal = ring.gold
    ? { body: '#7a4a06', lit: '#ffe066', spark: '#fffbe6', light: '#ffb63c' }
    : level.ring;"""
PAL_NEW = """  const pal = ring.gold
    ? { body: '#7a4a06', lit: '#ffe066', spark: '#fffbe6', light: '#ffb63c' }
    : ring.kind === 'boost'
      ? { body: '#063a44', lit: '#59f7ff', spark: '#eaffff', light: '#3ee8ff' }
      : ring.kind === 'time'
        ? { body: '#0b3a1c', lit: '#7dff8e', spark: '#f0fff2', light: '#5ce87a' }
        : ring.kind === 'move'
          ? { body: '#2c0f45', lit: '#c86bff', spark: '#f6e6ff', light: '#a45cff' }
          : level.ring;"""
rep(PAL_OLD, PAL_NEW, "palettes anneaux turbo/temps/mobiles")

rep("  // Torus body: dark outer wall, then a lit inner wall offset toward the light.",
    """  // Anneaux mobiles : trois fantômes en arrière montrent la chorégraphie.
  if (ring.move && Q.tier > 0 && p.d < 260) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 1; k <= 3; k += 1) {
      const pk = ringPosAt(ring, time - k * 0.13);
      const pp = project(cam, pk.ox, pk.oy, ring.z);
      if (!pp) continue;
      ctx.strokeStyle = rgba(pal.light, (0.12 * fade) / k);
      ctx.lineWidth = Math.max(1, R * 0.08);
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, R * (1 - k * 0.02), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Torus body: dark outer wall, then a lit inner wall offset toward the light.""",
    "traînée des anneaux mobiles")

# --- étoiles : globalAlpha au lieu de chaînes rgba par frame -------------------
rep("""    for (let si = 0; si < sky.stars.length; si += starStep) {
      const s = sky.stars[si];
      const a = s.a * (0.55 + 0.45 * Math.sin(time * 1.6 + s.ph));
      ctx.fillStyle = `rgba(226,244,255,${a * 0.9})`;""",
    """    ctx.fillStyle = '#e2f4ff';
    for (let si = 0; si < sky.stars.length; si += starStep) {
      const s = sky.stars[si];
      const a = s.a * (0.55 + 0.45 * Math.sin(time * 1.6 + s.ph));
      ctx.globalAlpha = a * 0.9;""",
    "étoiles sans allocation")

rep("""      ctx.fillStyle = `rgba(190,215,255,${0.05 + rng2() * 0.16})`;
      ctx.fillRect(bx, by, 1.7, 1.7);""",
    """      ctx.globalAlpha = 0.05 + rng2() * 0.16;
      ctx.fillStyle = '#bed7ff';
      ctx.fillRect(bx, by, 1.7, 1.7);""",
    "voie lactée sans allocation")

# --- nuages : globalAlpha ------------------------------------------------------
rep("""    g2.addColorStop(0, rgba(level.haze, c.a));
    g2.addColorStop(0.6, rgba(level.haze, c.a * 0.5));
    g2.addColorStop(1, rgba(level.haze, 0));
    ctx.fillStyle = g2;""",
    """    g2.addColorStop(0, rgba(level.haze, 1));
    g2.addColorStop(0.6, rgba(level.haze, 0.5));
    g2.addColorStop(1, rgba(level.haze, 0));
    ctx.fillStyle = g2;
    ctx.globalAlpha = c.a;""",
    "nuages sans allocation")
rep("""    top.addColorStop(0, rgba(level.sun.core, c.a * 0.55));""",
    """    top.addColorStop(0, rgba(level.sun.core, 0.55));""",
    "sommet de nuage (globalAlpha)")

# --- orage : éclairs + flash dans drawSky --------------------------------------
rep("  // Haze band on the horizon so geometry melts into the sky.",
    """  // Orage : éclair ramifié + flash ambiant, tonnerre différé via takeThunder().
  if (level.weather === 'storm') {
    updateStorm(time);
    const b = stormFx.bolt;
    if (b && time - b.t0 < 0.28) {
      const a = (1 - (time - b.t0) / 0.28) * 0.9;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(220,238,255,${a})`;
      ctx.lineWidth = 2.4;
      let bx = cam.W * (0.18 + ((b.seed * 0.37) % 1) * 0.6);
      let by = cam.hz * 0.1;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      for (let s2 = 0; s2 < 7; s2 += 1) {
        bx += Math.sin(b.seed + s2 * 2.1) * 46;
        by += (cam.hz * 0.9) / 7;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (stormFx.flash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(190,220,255,${stormFx.flash * 0.16})`;
      ctx.fillRect(-220, -220, cam.W + 440, cam.H + 440);
      ctx.restore();
    }
  }

  // Haze band on the horizon so geometry melts into the sky.""",
    "éclairs orage dans drawSky")

# --- drawWorld : tampon ciel demi-résolution + pluie ---------------------------
DW_OLD = """function drawWorld(ctx, cam, level, field, state, time, bloom) {
  drawSky(ctx, cam, level, time);
  drawMotes(ctx, cam, level, time, state);
  if (level.theme === 'city') {
    drawSkyline(ctx, cam, level, time);
    drawFloor(ctx, cam, level, time);
    drawCityWalls(ctx, cam, level, time);
  } else {
    drawMesas(ctx, cam, level, time);
    drawFloor(ctx, cam, level, time);
    drawWalls(ctx, cam, level, time);
  }"""
DW_NEW = """// --- orage : minuterie d'éclairs + tonnerre différé ---------------------------
const stormFx = { next: 6, flash: 0, bolt: null, thunder: [] };
function updateStorm(time) {
  if (time > stormFx.next) {
    stormFx.next = time + 4 + Math.abs(Math.sin(time * 7.7)) * 9;
    stormFx.flash = 1;
    stormFx.bolt = { t0: time, seed: (time * 13.7) % 100 };
    stormFx.thunder.push(time + 0.5 + Math.abs(Math.sin(time * 3.3)) * 1.4);
  }
  stormFx.flash = Math.max(0, stormFx.flash - 0.055);
}
/** Consomme le tonnerre à jouer : true si un coup est dû à cet instant. */
function takeThunder(time) {
  for (let i = stormFx.thunder.length - 1; i >= 0; i -= 1) {
    if (stormFx.thunder[i] <= time) { stormFx.thunder.splice(i, 1); return true; }
  }
  return false;
}

// --- pluie de l'orage : traînées inclinées, un seul chemin batché -------------
function drawRain(ctx, cam, level, time, state) {
  const n = Q.tier === 0 ? 36 : Q.tier === 1 ? 80 : 130;
  const speed = state ? clamp((state.speed || 40) / (state.cruise || 40), 0.4, 1.9) : 1;
  const wind = Math.sin(time * 0.23) * 0.35 + 0.55;
  ctx.save();
  ctx.strokeStyle = level.haze;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const h1 = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const h2 = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
    const x = h1 * (cam.W + 200) - 100;
    const y = ((h2 + time * (0.55 + speed * 0.5)) % 1) * (cam.H + 120) - 60;
    const len = 16 + speed * 22 * h1;
    ctx.moveTo(x, y);
    ctx.lineTo(x - wind * len * 0.5, y + len);
  }
  ctx.stroke();
  ctx.restore();
}

// --- ciel + silhouettes dans un tampon demi-résolution, puis étiré ------------
// ~4× moins de pixels remplis par frame ; gradients doux → perte invisible.
const skyBuf = { canvas: null, ctx: null, w: 0, h: 0 };
function drawSkyCached(ctx, cam, level, time) {
  const w = Q.tier >= 2 ? 832 : 640;
  const h = Math.round((w * cam.H) / cam.W);
  const b = skyBuf;
  if (!b.canvas || b.w !== w) {
    b.canvas = document.createElement('canvas');
    b.canvas.width = w;
    b.canvas.height = h;
    b.ctx = b.canvas.getContext('2d');
    b.w = w;
    b.h = h;
  }
  const k = w / cam.W;
  const skyCam = { ...cam, W: w, H: h, hz: cam.hz * k, sx: cam.sx * k, sy: cam.sy * k };
  drawSky(b.ctx, skyCam, level, time);
  if (level.theme === 'city') drawSkyline(b.ctx, skyCam, level, time);
  else drawMesas(b.ctx, skyCam, level, time);
  ctx.drawImage(b.canvas, -40, -40, cam.W + 80, cam.H + 80);
}

function drawWorld(ctx, cam, level, field, state, time, bloom) {
  drawSkyCached(ctx, cam, level, time);
  drawMotes(ctx, cam, level, time, state);
  drawFloor(ctx, cam, level, time);
  if (level.theme === 'city') {
    drawCityWalls(ctx, cam, level, time);
  } else {
    drawWalls(ctx, cam, level, time);
  }"""
rep(DW_OLD, DW_NEW, "drawWorld → tampon ciel + orage")

rep("      drawRing(ctx, cam, level, o.o, time, o.o.id === nextId, bloom);",
    """      const rp = ringPosAt(o.o, state ? state.elapsed : 0);
      drawRing(ctx, cam, level, o.o, time, o.o.id === nextId, bloom, rp.ox, rp.oy);""",
    "drawWorld passe la position mobile")

rep("  return ringBuf;\n}",
    """  if (level.weather === 'storm') drawRain(ctx, cam, level, time, state);

  return ringBuf;
}""",
    "pluie en fin de drawWorld")

rep("__exports.drawWorld = drawWorld;",
    "__exports.drawWorld = drawWorld;\n__exports.takeThunder = takeThunder;",
    "export takeThunder")

# --- lots de traits d'érosion (3 appels de stroke au lieu de ~19) --------------
RIBS_OLD = """    const step = Q.tier === 0 ? 20 : Q.tier === 1 ? 12 : 8;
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
    }"""
RIBS_NEW = """    const step = Q.tier === 0 ? 20 : Q.tier === 1 ? 12 : 8;
    const zStart = Math.ceil((cam.dist + 4) / step) * step;
    const ribBuckets = [[], [], []];
    for (let z = zStart; z < cam.dist + 150; z += step) {
      const d = z - cam.dist;
      const p0 = project(cam, side * wallInset(level, z, side), FLOOR, z);
      const p1 = project(cam, side * wallInset(level, z, side), wallTop(level, z, side), z);
      if (!p0 || !p1) continue;
      const bi = d < 30 ? 0 : d < 80 ? 1 : 2;
      ribBuckets[bi].push(p0.x, p0.y, p1.x, p1.y);
    }
    const ribAlpha = [0.2, 0.11, 0.05], ribWidth = [5.2, 2.2, 0.9];
    for (let bi = 0; bi < 3; bi += 1) {
      const arr = ribBuckets[bi];
      if (!arr.length) continue;
      ctx.strokeStyle = rgba(level.rockDark, ribAlpha[bi]);
      ctx.lineWidth = ribWidth[bi];
      ctx.beginPath();
      for (let i = 0; i < arr.length; i += 4) {
        ctx.moveTo(arr[i], arr[i + 1]);
        ctx.lineTo(arr[i + 2], arr[i + 3]);
      }
      ctx.stroke();
    }"""
rep(RIBS_OLD, RIBS_NEW, "traits d'érosion groupés")

# --- motes : traînée sans gradient, alpha global ------------------------------
MOTES_OLD = """    const streak = clamp((speed - 0.78) * 2.4, 0, 1);
    if (streak > 0.06 && p.s > 2.2) {
      // Trainée radiale : la particule file du point de fuite vers l'extérieur.
      const dx = p.x - cxv, dy = p.y - cyv;
      const dl = Math.hypot(dx, dy) || 1;
      const len = streak * r * 5;
      const g = ctx.createLinearGradient(p.x, p.y, p.x - (dx / dl) * len, p.y - (dy / dl) * len);
      g.addColorStop(0, rgba(level.haze, a));
      g.addColorStop(1, rgba(level.haze, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - (dx / dl) * len + 0.8, p.y - (dy / dl) * len + 0.8);
      ctx.lineTo(p.x - (dx / dl) * len - 0.8, p.y - (dy / dl) * len - 0.8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = rgba(level.haze, a);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r, 0, 0, TAU);
      ctx.fill();
    }"""
MOTES_NEW = """    const streak = clamp((speed - 0.78) * 2.4, 0, 1);
    ctx.globalAlpha = a;
    if (streak > 0.06 && p.s > 2.2) {
      // Trainée radiale en deux segments (tête pleine, queue évanouie) : zéro gradient.
      const dx = p.x - cxv, dy = p.y - cyv;
      const dl = Math.hypot(dx, dy) || 1;
      const len = streak * r * 5;
      const ex = p.x - (dx / dl) * len, ey = p.y - (dy / dl) * len;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(ex + 0.8, ey + 0.8);
      ctx.lineTo(ex - 0.8, ey - 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = a * 0.45;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(ex - (dx / dl) * len * 0.6 + 0.6, ey - (dy / dl) * len * 0.6 + 0.6);
      ctx.lineTo(ex - (dx / dl) * len * 0.6 - 0.6, ey - (dy / dl) * len * 0.6 - 0.6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r, 0, 0, TAU);
      ctx.fill();
    }"""
rep(MOTES_OLD, MOTES_NEW, "motes sans gradient")

# ══════════════════════════════════════════════════════════════════════════════
# 4. gfx/draw.js — cache de mesure + sprites de glow
# ══════════════════════════════════════════════════════════════════════════════
MEASURE_OLD = """/** Text width with the same font settings as label(), for auto-sized plates. */
function measure(ctx, str, size, weight = 600, family = '"Inter", "Helvetica Neue", system-ui, sans-serif', letter = 0) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  if (letter) ctx.letterSpacing = `${letter}px`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}"""
MEASURE_NEW = """/** Text width with the same font settings as label(), for auto-sized plates.
 *  Mesuré une fois puis mis en cache : le HUD ne re-mesure plus rien par frame. */
const measureCache = new Map();
function measure(ctx, str, size, weight = 600, family = '"Inter", "Helvetica Neue", system-ui, sans-serif', letter = 0) {
  const key = str + '|' + size + '|' + weight + '|' + family + '|' + letter;
  const hit = measureCache.get(key);
  if (hit !== undefined) return hit;
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  if (letter) ctx.letterSpacing = `${letter}px`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  if (measureCache.size > 2500) measureCache.clear();
  measureCache.set(key, w);
  return w;
}"""
rep(MEASURE_OLD, MEASURE_NEW, "cache de measureText")

GLOW_OLD = """function glowDot(ctx, x, y, r, color, alpha = 1) {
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
}"""
GLOW_NEW = """// Sprites de glow pré-rendus par couleur : un drawImage remplace la création
// d'un gradient radial par appel (les anneaux en lancent des centaines par frame).
const glowSprites = new Map();
function glowSprite(color) {
  let s = glowSprites.get(color);
  if (s) return s;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, color);
  rg.addColorStop(0.35, color);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 64, 64);
  if (glowSprites.size > 60) glowSprites.clear();
  glowSprites.set(color, c);
  return c;
}

function glowDot(ctx, x, y, r, color, alpha = 1) {
  if (r <= 0.2) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.restore();
}"""
rep(GLOW_OLD, GLOW_NEW, "sprites de glow")

# ══════════════════════════════════════════════════════════════════════════════
# 5. gfx/fx.js — pooling sans splice + stries pré-calculées
# ══════════════════════════════════════════════════════════════════════════════
POP_OLD = """  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const p = this.items[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy *= 0.965;
      if (p.life <= 0) this.items.splice(i, 1);
    }
  }"""
POP_NEW = """  update(dt) {
    // Retrait par échange-queue : pas de splice, pas de recopie du tableau.
    const a = this.items;
    for (let i = a.length - 1; i >= 0; i -= 1) {
      const p = a[i];
      p.life -= dt;
      if (p.life <= 0) { a[i] = a[a.length - 1]; a.pop(); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy *= 0.965;
    }
  }"""
rep(POP_OLD, POP_NEW, "Popups sans splice")

BURST_OLD = """  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const b = this.items[i];
      b.t += dt;
      if (b.kind === 'spark') {
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.vx *= 0.92; b.vy *= 0.92;
      }
      if (b.t >= b.life) this.items.splice(i, 1);
    }
  }"""
BURST_NEW = """  update(dt) {
    const a = this.items;
    for (let i = a.length - 1; i >= 0; i -= 1) {
      const b = a[i];
      b.t += dt;
      if (b.t >= b.life) { a[i] = a[a.length - 1]; a.pop(); continue; }
      if (b.kind === 'spark') {
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.vx *= 0.92; b.vy *= 0.92;
      }
    }
  }"""
rep(BURST_OLD, BURST_NEW, "Bursts sans splice")

STREAK_OLD = """    const n = Q.tier >= 2 ? 46 : 20;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + (i % 3) * 0.04;
      const r0 = 240 + ((i * 97 + this.t * 300 * speedFactor) % 620);
      const r1 = r0 + 70 + 190 * speedFactor;
      // Segments décroissants : la strie s'effile au lieu de s'arrêter net.
      for (let k = 0; k < 3; k += 1) {
        const t0 = k / 3, t1 = (k + 1) / 3;
        const sr0 = r0 + (r1 - r0) * t0, sr1 = r0 + (r1 - r0) * t1;
        ctx.strokeStyle = `rgba(255,255,255,${0.075 * speedFactor * alpha * (1 - t0 * 0.72)})`;
        ctx.lineWidth = 1.5 - k * 0.35;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * sr0, cy + Math.sin(a) * sr0 * 0.62);
        ctx.lineTo(cx + Math.cos(a) * sr1, cy + Math.sin(a) * sr1 * 0.62);
        ctx.stroke();
      }
    }"""
STREAK_NEW = """    const n = Q.tier >= 2 ? 46 : 20;
    ctx.strokeStyle = '#ffffff';
    const baseA = 0.075 * speedFactor * alpha;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + (i % 3) * 0.04;
      const ca = Math.cos(a), sa = Math.sin(a) * 0.62;
      const r0 = 240 + ((i * 97 + this.t * 300 * speedFactor) % 620);
      const r1 = r0 + 70 + 190 * speedFactor;
      // Segments décroissants : la strie s'effile au lieu de s'arrêter net.
      // Trig calculé une fois par strie, alpha via globalAlpha : zéro allocation.
      for (let k = 0; k < 3; k += 1) {
        const t0 = k / 3, t1 = (k + 1) / 3;
        const sr0 = r0 + (r1 - r0) * t0, sr1 = r0 + (r1 - r0) * t1;
        ctx.globalAlpha = baseA * (1 - t0 * 0.72);
        ctx.lineWidth = 1.5 - k * 0.35;
        ctx.beginPath();
        ctx.moveTo(cx + ca * sr0, cy + sa * sr0);
        ctx.lineTo(cx + ca * sr1, cy + sa * sr1);
        ctx.stroke();
      }
    }"""
rep(STREAK_OLD, STREAK_NEW, "stries pré-calculées")

# ══════════════════════════════════════════════════════════════════════════════
# 6. audio.js — tonnerre, pluie, timbres des anneaux spéciaux
# ══════════════════════════════════════════════════════════════════════════════
rep("""    src.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    src.start();""",
    """    src.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    src.start();

    // --- rain: filtered noise loop (storm level) --------------------------------
    const rsrc = ac.createBufferSource();
    rsrc.buffer = buf;
    rsrc.loop = true;
    const rFilter = ac.createBiquadFilter();
    rFilter.type = 'bandpass';
    rFilter.frequency.value = 2400;
    rFilter.Q.value = 0.4;
    this.rainGain = ac.createGain();
    this.rainGain.gain.value = 0;
    rsrc.connect(rFilter);
    rFilter.connect(this.rainGain);
    this.rainGain.connect(this.master);
    rsrc.start();
    this.rainOn = false;""",
    "couche de pluie audio")

rep("""  graze(pan = 0) {
    this.blip(1180, 0.07, 'triangle', 0.09, -260, pan);
  }""",
    """  graze(pan = 0) {
    this.blip(1180, 0.07, 'triangle', 0.09, -260, pan);
  }

  /** Coup de tonnerre : grondement grave quelques instants après l'éclair. */
  thunder() {
    if (!this.ready || this.muted) return;
    this.noise(1.4, 0.22, 160, 'lowpass');
    this.blip(48, 0.9, 'sine', 0.12, -18);
  }

  /** Couche de pluie continue (niveau orage). Idempotent. */
  setRain(on) {
    if (!this.ready || this.rainOn === on) return;
    this.rainOn = on;
    const t = this.ac.currentTime;
    this.rainGain.gain.setTargetAtTime(on ? 0.045 : 0, t, 0.8);
  }""",
    "thunder()/setRain()")

rep("  ring(gold = false, combo = 0, pan = 0) {",
    "  ring(gold = false, combo = 0, pan = 0, kind = 'plain') {", "ring(kind)")
rep("    this.noise(0.22, 0.05, 2600, 'bandpass', pan);",
    """    this.noise(0.22, 0.05, 2600, 'bandpass', pan);
    if (kind === 'boost') this.blip(f * 2, 0.16, 'square', 0.06, 220, pan);
    else if (kind === 'time') this.blip(f * 0.5, 0.4, 'sine', 0.1, 0, pan);""",
    "timbres anneaux turbo/temps")

# ══════════════════════════════════════════════════════════════════════════════
# 7. main.js — DRS, rafales d'orage, missions du jour, médailles
# ══════════════════════════════════════════════════════════════════════════════
rep("const { makeCamera, drawWorld, FOCAL } = __require(\"gfx/world.js\");",
    "const { makeCamera, drawWorld, FOCAL, takeThunder } = __require(\"gfx/world.js\");",
    "main import takeThunder")

rep("""let renderScale = 1;
let resOverride = 1; // test hook: ?res=0.5 forces an extra resolution multiplier""",
    """let renderScale = 1;
let resOverride = 1; // test hook: ?res=0.5 forces an extra resolution multiplier
let drs = 1; // Dynamic Resolution Scaling : la fluidité avant tout (0.62 → 1)""",
    "variable DRS")

RESIZE_OLD = """function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, TIER_DPR[app.tier]);
  const disp = Math.min(window.innerWidth / W, window.innerHeight / H);
  // Netteté : le canvas est rendu à la taille réellement affichée (pixels physiques), plafonné pour le GPU.
  renderScale = Math.min(Math.max(disp * dpr, 0.5), Math.sqrt(3.6e6 / (W * H))) * TIER_RES[app.tier] * resOverride;
  canvas.width = Math.max(2, Math.round(W * renderScale));
  canvas.height = Math.max(2, Math.round(H * renderScale));
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);"""
RESIZE_NEW = """// Recalcule uniquement la résolution du backing store (léger, appelé par la DRS).
function applyRenderScale() {
  const dpr = Math.min(window.devicePixelRatio || 1, TIER_DPR[app.tier]);
  const disp = Math.min(window.innerWidth / W, window.innerHeight / H);
  renderScale = Math.min(Math.max(disp * dpr, 0.5), Math.sqrt(3.6e6 / (W * H))) * TIER_RES[app.tier] * resOverride * drs;
  canvas.width = Math.max(2, Math.round(W * renderScale));
  canvas.height = Math.max(2, Math.round(H * renderScale));
}

function resize() {
  applyRenderScale();
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);"""
rep(RESIZE_OLD, RESIZE_NEW, "applyRenderScale() + resize()")

AUTOQ_OLD = """  AUTO.frames = 0;
  if (ms > 24 && app.tier > 0) {            // under ~42 fps: drop
    const drop = ms > 55 ? 2 : 1;
    AUTO.cap = Math.max(0, app.tier - drop);
    AUTO.good = 0;
    setAutoTier(AUTO.cap);
  } else if (ms < 18.5 && app.tier < AUTO.cap) {
    AUTO.good += 1;
    if (AUTO.good >= 9) setAutoTier(app.tier + 1);
  } else {
    AUTO.good = 0;
  }"""
AUTOQ_NEW = """  AUTO.frames = 0;
  // Fluidité : on règle d'abord la résolution (DRS, rapide et invisible), les
  // features (tiers) seulement si la résolution au plancher ne suffit plus.
  if (ms > 20.5 && drs > 0.62) {
    drs = Math.max(0.62, drs * 0.9);
    applyRenderScale();
  } else if (ms < 14.5 && drs < 1) {
    drs = Math.min(1, drs * 1.07);
    applyRenderScale();
  } else if (app.tier > 0 && (ms > 30 || (ms > 24 && drs <= 0.621))) {
    const drop = ms > 55 ? 2 : 1;
    AUTO.cap = Math.max(0, app.tier - drop);
    AUTO.good = 0;
    drs = 1;
    setAutoTier(AUTO.cap);
  } else if (ms < 18.5 && app.tier < AUTO.cap && drs >= 0.99) {
    AUTO.good += 1;
    if (AUTO.good >= 9) setAutoTier(app.tier + 1);
  } else {
    AUTO.good = 0;
  }"""
rep(AUTOQ_OLD, AUTOQ_NEW, "contrôleur DRS dans autoQuality")

rep("  const turb = 0.4 + over * 1.2;",
    "  const turb = 0.4 + over * 1.2 + (app.level && app.level.weather === 'storm' ? 0.9 : 0);",
    "rafales d'orage (caméra)")

rep("""      app.audio.ring(e.gold, Math.max(0, s.combo - 1), pan);
      app.audio.whoosh(pan);""",
    """      app.audio.ring(e.gold, Math.max(0, s.combo - 1), pan, e.kind || 'plain');
      app.audio.whoosh(pan);
      if (e.kindFx === 'boost') {
        app.popups.add('BOOST MAX', px, py - 74, { color: '#7df4ff', size: 15, weight: 800, life: 1.1 });
        app.audio.boostOn();
      } else if (e.kindFx === 'time') {
        app.popups.add('+5 S', px, py - 74, { color: '#9dffa8', size: 17, weight: 800, life: 1.1 });
      }
      missionAdd('rings', 1);
      if (e.perfect) missionAdd('perfect', 1);
      if (e.kindFx === 'boost') missionAdd('boost', 1);
      if (e.kindFx === 'time') missionAdd('time', 1);
      missionAdd('score', s.score, true);""",
    "popups + missions des anneaux spéciaux")

rep("""  if (cur.boosting && !app.wasBoosting) app.audio.boostOn();
  app.wasBoosting = cur.boosting;
  app.audio.setFlight(cur.speed / cur.cruise, cur.boosting);""",
    """  if (cur.boosting && !app.wasBoosting) app.audio.boostOn();
  app.wasBoosting = cur.boosting;
  app.audio.setFlight(cur.speed / cur.cruise, cur.boosting);
  app.audio.setRain(app.level.weather === 'storm' && app.screen === 'play');
  if (takeThunder(app.time)) app.audio.thunder();""",
    "pluie + tonnerre dans update()")

# --- missions du jour (pool de 10, tirage déterministe) ------------------------
splice("const MISSIONS = [", "\n];", """const MISSION_POOL = [
  { id: 'gold', txt: 'Enfile 8 anneaux d’or', goal: 8 },
  { id: 'graze', txt: 'Frôle 20 anneaux', goal: 20 },
  { id: 'combo', txt: 'Atteins un combo de 10', goal: 10 },
  { id: 'boost', txt: 'Prends 3 anneaux turbo', goal: 3 },
  { id: 'time', txt: 'Prends 2 anneaux temps', goal: 2 },
  { id: 'perfect', txt: '5 pleins d’axe', goal: 5 },
  { id: 'score', txt: 'Marque 15 000 points', goal: 15000 },
  { id: 'rings', txt: 'Enfile 25 anneaux', goal: 25 },
  { id: 'clean', txt: 'Finis une course sans impact', goal: 1 },
  { id: 'fly', txt: 'Vole 3 km en une course', goal: 3000 },
];
// Trois défis tirés par jour (déterministe selon la date, sans doublon).
function todayMissions() {
  const day = (META && META.day) || new Date().toISOString().slice(0, 10);
  let h = 0;
  for (let i = 0; i < day.length; i += 1) h = (h * 31 + day.charCodeAt(i)) | 0;
  const out = [];
  const used = new Set();
  for (let i = 0; i < 3; i += 1) {
    let k = Math.abs((h + i * 7919) % MISSION_POOL.length);
    while (used.has(k)) k = (k + 1) % MISSION_POOL.length;
    used.add(k);
    out.push(MISSION_POOL[k]);
  }
  return out;
}""", "pool de 10 défis + tirage du jour")

rep("  const m = MISSIONS.find((x) => x.id === id);",
    "  const m = todayMissions().find((x) => x.id === id);", "missionAdd (tirage du jour)")
rep("  const m = MISSIONS.find((x) => !META.done[x.id]);",
    "  const m = todayMissions().find((x) => !META.done[x.id]);", "missionBrief (tirage du jour)")

# --- médailles -----------------------------------------------------------------
MEDALS_BLOCK = """
// ── Médailles : huit badges persistés, vérifiés à chaque fin de course ──
const MEDALS = [
  { id: 'clean', txt: 'Vol sans faute' },
  { id: 's', txt: 'Rang S' },
  { id: 'combo20', txt: 'Série de 20' },
  { id: 'golds10', txt: 'Chasseur d’or' },
  { id: 'graze15', txt: 'Voltigeur' },
  { id: 'storm', txt: 'Intemporel' },
  { id: 'veteran', txt: 'Vétéran (10 courses)' },
  { id: 'points', txt: '40 000 points' },
];
function medalCheck(results, levelId) {
  META.runs = (META.runs || 0) + 1;
  const unlock = (id) => {
    META.medals = META.medals || {};
    if (META.medals[id]) return;
    META.medals[id] = 1;
    const m = MEDALS.find((x) => x.id === id);
    if (m) toast(`Médaille débloquée : ${m.txt}`, '#ffd45c');
  };
  if (!results.misses && !results.hits) unlock('clean');
  if (results.rank === 'S') unlock('s');
  if ((results.bestCombo || 0) >= 20) unlock('combo20');
  if ((results.golds || 0) >= 10) unlock('golds10');
  if ((results.grazes || 0) >= 15) unlock('graze15');
  if (levelId === 'storm') unlock('storm');
  if (META.runs >= 10) unlock('veteran');
  if ((results.score || 0) >= 40000) unlock('points');
  metaSave();
}

function handleEvents(events) {"""
rep("\nfunction handleEvents(events) {", MEDALS_BLOCK, "bloc médailles")

rep("""  awardRun(results);
  app.screen = 'results';""",
    """  awardRun(results);
  missionAdd('fly', Math.round(app.state.dist), true);
  if (!results.misses && !results.hits) missionAdd('clean', 1);
  medalCheck(results, app.level.id);
  app.screen = 'results';""",
    "hooks de fin de course")

rep("    rings: state.rings, golds: state.golds, grazes: state.grazes, misses: state.misses, hits: state.hits,",
    "    rings: state.rings, golds: state.golds, grazes: state.grazes, misses: state.misses, hits: state.hits, bestCombo: state.bestCombo,",
    "computeResults.bestCombo")

rep("  app.audio.setMuted(app.muted);\n  applyTier();",
    "  app.audio.setMuted(app.muted);\n  app.meta = META;\n  app.medals = MEDALS;\n  applyTier();",
    "exposition meta/medals vers l'UI")

# ══════════════════════════════════════════════════════════════════════════════
# 8. ui/screens.js — médailles sur le titre + version v5.7
# ══════════════════════════════════════════════════════════════════════════════
rep("  // Hints, bottom left.",
    """  // Médailles : huit badges, gagnés en or, manqués éteints.
  if (app.medals) {
    const mCount = Object.keys((app.meta && app.meta.medals) || {}).length;
    label(ctx, `MÉDAILLES · ${mCount}/${app.medals.length}`, x, 632, {
      size: 11, weight: 800, color: 'rgba(255,255,255,0.45)', letter: 2.2,
    });
    for (let i = 0; i < app.medals.length; i += 1) {
      const on = app.meta && app.meta.medals && app.meta.medals[app.medals[i].id];
      ctx.beginPath();
      ctx.arc(x + 8 + i * 22, 652, 6, 0, TAU);
      ctx.fillStyle = on ? GOLD : 'rgba(255,255,255,0.12)';
      ctx.fill();
    }
  }

  // Hints, bottom left.""",
    "rangée de médailles (titre)")

rep("label(ctx, 'v5.5 CINEMATIC · 100 % hors-ligne · souris, clavier ou tactile', x, h - 24, {",
    "label(ctx, 'v5.7 RAY TRACED · 100 % hors-ligne · souris, clavier ou tactile', x, h - 24, {",
    "version v5.7")


# ══════════════════════════════════════════════════════════════════════════════
# 9. Passe GPU — qualité ray tracing : reflets marchés par rayons + AO écran
# ══════════════════════════════════════════════════════════════════════════════
rep("uniform float ca, mb, haze, expo, grain; uniform vec3 grd;",
    "uniform float ca, mb, haze, expo, grain, ao; uniform vec3 grd;",
    "fsC uniform ao")

SSR_OLD = """  // Reflets par rayons sous l'horizon (sels miroirs, eau nocturne).
  if (refl > 0. && h < 0.) {
    float dist = -h;
    float wob2 = sin(uv.y * 240. + tm * 1.6) * .0096 * dist + sin(uv.y * 90. - tm) * .0008;
    vec3 rf = vec3(0.);
    for (int i = 0; i < 6; i++) {
      float j = float(i) / 5. - .5;
      vec2 r = (q0 - 2. * h * nn) / A + hz + vec2(wob2 + j * dist * .05, j * dist * .035);
      rf += texture(S, clamp(r, 0., 1.)).rgb;
    }
    rf /= 6.;
    float fr = refl * mix(.5, .12, smoothstep(0., .45, dist));
    c = mix(c, rf, fr);
  }"""
SSR_NEW = """  // Reflets march\u00e9s par rayons (qualit\u00e9 ray tracing) : marche stochastique
  // le long du rayon r\u00e9fl\u00e9chi, pas quadratiques, poids de Fresnel sur la distance.
  if (refl > 0. && h < 0.) {
    float dist = -h;
    float wob2 = sin(uv.y * 240. + tm * 1.6) * .0096 * dist + sin(uv.y * 90. - tm) * .0008;
    vec2 mir = (q0 - 2. * h * nn) / A + hz + vec2(wob2, 0.);
    vec2 rdir = vec2(cos(ang) * .004, -1.) * .018 * (.35 + dist);
    vec3 rf = vec3(0.); float rw = 0.;
    for (int i = 0; i < 10; i++) {
      float k2 = float(i) / 9.;
      float w = 1. - k2 * .8;
      vec2 j2 = (vec2(hash2(uv * 331. + float(i) * 7.7 + fract(tm)), hash2(uv * 197. + float(i) * 3.1 - fract(tm))) - .5) * .004 * dist;
      rf += texture(S, clamp(mir + rdir * k2 * k2 + j2, 0., 1.)).rgb * w;
      rw += w;
    }
    rf /= rw;
    float fres = pow(clamp(1. - dist * 1.7, 0., 1.), 1.6);
    float fr = refl * mix(.12, .55, fres);
    c = mix(c, rf, fr);
  }"""
rep(SSR_OLD, SSR_NEW, "fsC reflets ray-marchés")

rep("  // Passe lumière (rayons, stries, fantômes).",
    """  // Occlusion ambiante par rayons : sondage d'horizon en espace écran (8 directions).
  if (ao > 0.) {
    float occ = 0.;
    for (int i = 0; i < 8; i++) {
      float a2 = float(i) * 0.7853981;
      vec2 o2 = vec2(cos(a2) / asp, sin(a2)) * .012;
      vec3 s2 = texture(S, clamp(uvh + o2, 0., 1.)).rgb;
      occ += clamp(dot(c - s2, vec3(.333)), 0., 1.);
    }
    c *= 1. - clamp(occ * .5, 0., .4) * ao;
  }

  // Passe lumière (rayons, stries, fantômes).""",
    "fsC occlusion ambiante 8 rayons")

rep("'ca', 'mb', 'haze', 'expo', 'grain', 'grd'",
    "'ca', 'mb', 'haze', 'expo', 'grain', 'ao', 'grd'",
    "uniforms uc + ao")

rep("gl.uniform1f(uc.grain, Q.tier >= 2 ? 0.03 : 0.016);",
    "gl.uniform1f(uc.grain, Q.tier >= 2 ? 0.03 : 0.016);\n  gl.uniform1f(uc.ao, Q.tier >= 2 ? 0.8 : 0.4);",
    "glowDraw uniform ao")

open(path, 'w', encoding='utf-8').write(t)
print(f"\n{n_repl} patches appliqués avec succès → {path}")
