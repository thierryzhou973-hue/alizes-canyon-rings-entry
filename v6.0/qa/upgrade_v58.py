#!/usr/bin/env python3
# ALIZÉS v5.8 « MARATHON » — patch d'upgrade atomique.
#   CONTENU  : mode MARATHON (Tab sur l'écran de sélection, paliers de 1000 m avec
#              +30 s, records séparés), décompte de départ 3·2·1·GO!, panneau des
#              défis du jour sur le titre, ligne de basse dans la musique, médaille
#              Marathon, mode affiché HUD/pause/résultats.
#   FLUIDITÉ : objets de tri du monde mis en pool (0 allocation/frame), ciel :
#              objet caméra réutilisé, traînées compactées sans filter().
import sys

path = sys.argv[1]
t = open(path, encoding='utf-8').read()
n = 0

def rep(old, new, label):
    global t, n
    c = t.count(old)
    assert c == 1, f"{label}: {c} occurrences au lieu de 1"
    t = t.replace(old, new)
    n += 1
    print(f"  ok  {label}")

def splice(start, end, new, label):
    global t, n
    i = t.index(start)
    j = t.index(end, i) + len(end)
    t = t[:i] + new + t[j:]
    n += 1
    print(f"  ok  {label}")

# ══════════════════════════════════════════════════════════════════════════════
# 1. core/physics.js — createState accepte des objectifs surchargés (marathon)
# ══════════════════════════════════════════════════════════════════════════════
rep("function createState(level, field) {",
    "function createState(level, field, opts = {}) {", "createState(opts)")
rep("    timeLeft: level.timeLimit,",
    "    timeLeft: opts.timeLimit ?? level.timeLimit,", "timeLimit surchargeable")
rep("    goal: levelDistance(level),",
    "    goal: opts.goal ?? levelDistance(level),", "goal surchargeable (marathon)")

# ══════════════════════════════════════════════════════════════════════════════
# 2. gfx/world.js — pooling des entrées de tri, caméra de ciel réutilisée
# ══════════════════════════════════════════════════════════════════════════════
rep("  const skyCam = { ...cam, W: w, H: h, hz: cam.hz * k, sx: cam.sx * k, sy: cam.sy * k };",
    """  const skyCam = skyBuf.cam;
  Object.assign(skyCam, cam, { W: w, H: h, hz: cam.hz * k, sx: cam.sx * k, sy: cam.sy * k });""",
    "skyCam réutilisé (0 alloc)")

rep("const skyBuf = { canvas: null, ctx: null, w: 0, h: 0 };",
    "const skyBuf = { canvas: null, ctx: null, w: 0, h: 0, cam: {} };", "skyBuf.cam")

OBJ_OLD = """  const objs = [];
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
  objs.sort((a, b) => b.d - a.d);"""
OBJ_NEW = """  // Entrées de tri mises en pool : après échauffement, zéro allocation par frame.
  const objs = drawObjs;
  objs.length = 0;
  const nextId = state && state.nextRingId;
  for (const r of field.rings) {
    const d = r.z - cam.dist;
    if (d < 1 || d > 360) continue;
    const e = entryPool[objs.length] || (entryPool[objs.length] = { d: 0, kind: '', o: null });
    e.d = d; e.kind = 'ring'; e.o = r;
    objs.push(e);
  }
  for (const h of field.hazards) {
    const d = h.z - cam.dist;
    if (d < 1 || d > 320) continue;
    const e = entryPool[objs.length] || (entryPool[objs.length] = { d: 0, kind: '', o: null });
    e.d = d; e.kind = 'hazard'; e.o = h;
    objs.push(e);
  }
  objs.sort((a, b) => b.d - a.d);"""
rep(OBJ_OLD, OBJ_NEW, "pool des entrées de tri")
rep("// --- orage : minuterie d'éclairs + tonnerre différé ---------------------------",
    """// Pool d'entrées pour le tri arrière-avant du monde (voir drawWorld).
const entryPool = [];
const drawObjs = [];

// --- orage : minuterie d'éclairs + tonnerre différé ---------------------------""",
    "déclaration entryPool/drawObjs")

# ══════════════════════════════════════════════════════════════════════════════
# 3. audio.js — ligne de basse par mesure
# ══════════════════════════════════════════════════════════════════════════════
rep("      if (this.stp % 16 === 0) this.padOsc.forEach((x, i) => x.frequency.setTargetAtTime(this.mtof(this.root + chord + [0, 7, 12, 16][i] - 12), this.nextT, 0.6));",
    """      if (this.stp % 16 === 0) {
        this.padOsc.forEach((x, i) => x.frequency.setTargetAtTime(this.mtof(this.root + chord + [0, 7, 12, 16][i] - 12), this.nextT, 0.6));
        this.pluck(this.mtof(this.root + chord - 24), this.nextT, 0.05 + 0.04 * this.inten);
      }""",
    "ligne de basse (musique)")

# ══════════════════════════════════════════════════════════════════════════════
# 4. main.js — mode marathon, décompte, paliers, records, médaille
# ══════════════════════════════════════════════════════════════════════════════
rep("  view: 0, // 0 poursuite, 1 plan large, 2 cockpit (touche V — idée Valley Flight 2000)",
    """  view: 0, // 0 poursuite, 1 plan large, 2 cockpit (touche V — idée Valley Flight 2000)
  mode: 'descent', // 'descent' (butoir de distance) | 'marathon' (tant qu'il reste du temps)
  countdown: 0,
  nextMilestone: 1000,""",
    "app.mode / countdown / paliers")

rep("  const state = createState(app.level, field);",
    """  const state = createState(app.level, field, app.mode === 'marathon' && !opts.simulateSeconds
    ? { goal: 1e9, timeLimit: Math.round(app.level.timeLimit * 0.75) }
    : {});""",
    "createState marathon")

rep("""  app.screen = 'play';
  app.sm = null; app.slowT = 0; missionBrief();""",
    """  app.screen = 'play';
  app.sm = null; app.slowT = 0;
  app.nextMilestone = 1000;
  app.countdown = (!opts.silent && !opts.simulateSeconds) ? 3.2 : 0;
  missionBrief();""",
    "décompte + paliers dans startRun")

# Décompte 3·2·1·GO! en tête de la boucle de jeu.
rep("""  // play
  input = readInput();""",
    """  // Décompte de départ : 3 · 2 · 1 · GO ! — le vol est gelé, l'ambiance continue.
  if (app.countdown > 0) {
    const prev = app.countdown;
    app.countdown -= dt;
    const marks = [[2.4, '3'], [1.6, '2'], [0.8, '1'], [0, 'GO !']];
    for (const [th, txt] of marks) {
      if (prev > th && app.countdown <= th) {
        app.popups.add(txt, W / 2, H * 0.42, {
          color: txt === 'GO !' ? '#9dffa8' : '#ffffff',
          size: txt === 'GO !' ? 72 : 64, weight: 900, life: 0.75,
        });
        app.audio.ui(true);
      }
    }
    app.popups.update(dt);
    app.bursts.update(dt);
    app.audio.setIdle();
    syncCamera(dt);
    return;
  }

  // play
  input = readInput();""",
    "décompte 3·2·1·GO!")

# Paliers marathon : +30 s et popup tous les 1000 m.
rep("""  app.state = cur;
  handleEvents(events);""",
    """  app.state = cur;
  if (app.mode === 'marathon') {
    while (cur.dist >= app.nextMilestone) {
      cur.timeLeft += 30;
      app.popups.add(`PALIER ${app.nextMilestone} M · +30 S`, W / 2, H * 0.3, {
        color: '#9dffa8', size: 22, weight: 800, life: 1.4,
      });
      app.audio.ring(true, 0, 0, 'time');
      app.nextMilestone += 1000;
    }
  }
  handleEvents(events);""",
    "paliers marathon (+30 s)")

# Bascule de mode + raccourci Tab + clic sur la pilule.
rep("  if (k === 'f' || k === 'F') toggleFullscreen();",
    """  if (k === 'f' || k === 'F') toggleFullscreen();
  if (k === 'Tab' && app.screen === 'select') { e.preventDefault(); toggleMode(); return; }""",
    "raccourci Tab (mode)")
rep("if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(k)) e.preventDefault();",
    "if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter', 'Tab'].includes(k)) e.preventDefault();",
    "preventDefault Tab")
rep("""  if (app.screen === 'select') {
    // click a card""",
    """  if (app.screen === 'select') {
    // pilule « mode » en haut à droite (descente ⇄ marathon)
    if (p.x >= W - 252 && p.x <= W - 46 && p.y >= 96 && p.y <= 136) { toggleMode(); return; }
    // click a card""",
    "clic pilule mode")

rep("const VIEW_NAMES = ['Poursuite', 'Plan large', 'Cockpit'];",
    """const VIEW_NAMES = ['Poursuite', 'Plan large', 'Cockpit'];

function toggleMode() {
  app.mode = app.mode === 'marathon' ? 'descent' : 'marathon';
  app.audio.ui(true);
  app.popups.add(app.mode === 'marathon' ? 'MODE MARATHON' : 'MODE DESCENTE', W / 2, H * 0.24, {
    color: '#9ff5e8', size: 20, weight: 800, life: 1.1,
  });
}""",
    "toggleMode()")

# Records séparés + campagne réservée à la descente + rejouer le marathon.
rep("  const key = app.level.id;",
    "  const key = app.mode === 'marathon' ? app.level.id + '.m' : app.level.id;",
    "records marathon séparés")
rep("  app.campaign[app.levelIndex] = results.score;",
    "  if (app.mode !== 'marathon') app.campaign[app.levelIndex] = results.score;",
    "campagne = descente seule")
rep("""function nextLevel() {
  if (app.levelIndex < LEVELS.length - 1) {""",
    """function nextLevel() {
  if (app.mode === 'marathon') { startRun(app.levelIndex, { mode: 'marathon' }); return; }
  if (app.levelIndex < LEVELS.length - 1) {""",
    "nextLevel → rejouer le marathon")
rep("  awardRun(results);\n  missionAdd('fly', Math.round(app.state.dist), true);",
    "  results.milestones = app.mode === 'marathon' ? Math.floor(app.state.dist / 1000) : 0;\n  awardRun(results);\n  missionAdd('fly', Math.round(app.state.dist), true);",
    "compteur de paliers (médaille)")

# startRun doit propager le mode demandé (rejeu du marathon).
rep("function startRun(index, opts = {}) {\n  app.levelIndex = clamp(index, 0, LEVELS.length - 1);",
    "function startRun(index, opts = {}) {\n  if (opts.mode) app.mode = opts.mode;\n  app.levelIndex = clamp(index, 0, LEVELS.length - 1);",
    "startRun(opts.mode)")

# Médaille Marathon (9e badge).
rep("  { id: 'points', txt: '40 000 points' },\n];",
    "  { id: 'points', txt: '40 000 points' },\n  { id: 'marathon', txt: 'Marathon (5 paliers)' },\n];",
    "médaille Marathon")
rep("  if ((results.score || 0) >= 40000) unlock('points');",
    "  if ((results.score || 0) >= 40000) unlock('points');\n  if ((results.milestones || 0) >= 5) unlock('marathon');",
    "déblocage médaille Marathon")

# Exposer le tirage du jour à l'UI + mode forcé (?mode=marathon pour tests).
rep("  app.meta = META;\n  app.medals = MEDALS;\n  applyTier();",
    "  app.meta = META;\n  app.medals = MEDALS;\n  app.todayMissions = todayMissions;\n  if (params.get('mode') === 'marathon') app.mode = 'marathon';\n  applyTier();",
    "app.todayMissions + ?mode=marathon")

# Perf : vue réutilisée + traînées compactées sans filter().
rep("  const view = { ...s, nextRingId: nextRing ? nextRing.id : -1 };",
    """  const view = app.viewObj || (app.viewObj = {});
  Object.assign(view, s);
  view.nextRingId = nextRing ? nextRing.id : -1;""",
    "view réutilisé (0 alloc)")
rep("  app.contrails = app.contrails.filter((c) => c.life > 0);",
    """  const ct = app.contrails;
  let ci = 0;
  for (let i = 0; i < ct.length; i += 1) if (ct[i].life > 0) ct[ci++] = ct[i];
  ct.length = ci;""",
    "traînées compactées sans filter")

# ══════════════════════════════════════════════════════════════════════════════
# 5. gfx/hud.js — mode affiché + barre de palier en marathon
# ══════════════════════════════════════════════════════════════════════════════
rep("function drawHud(ctx, { state, level, cam, time, next }) {",
    "function drawHud(ctx, { state, level, cam, time, next, mode }) {", "drawHud(mode)")
rep("  label(ctx, level.title.toUpperCase(), w / 2, 40, {",
    "  label(ctx, level.title.toUpperCase() + (mode === 'marathon' ? ' · MARATHON' : ''), w / 2, 40, {",
    "titre HUD + mode")

PROG_OLD = """  label(ctx, 'PARCOURS', px, py - 12, { size: 10, weight: 800, color: 'rgba(255,255,255,0.55)', letter: 2 });
  ctx.fillStyle = 'rgba(8,14,24,0.6)';
  roundRect(ctx, px, py, pw, 8, 4);
  ctx.fill();
  ctx.fillStyle = level.ring.light;
  roundRect(ctx, px, py, pw * clamp(state.dist / state.goal, 0, 1), 8, 4);
  ctx.fill();"""
PROG_NEW = """  const isM = mode === 'marathon';
  label(ctx, isM ? `PALIER ${Math.floor(state.dist / 1000) * 1000} M` : 'PARCOURS', px, py - 12, {
    size: 10, weight: 800, color: 'rgba(255,255,255,0.55)', letter: 2,
  });
  ctx.fillStyle = 'rgba(8,14,24,0.6)';
  roundRect(ctx, px, py, pw, 8, 4);
  ctx.fill();
  ctx.fillStyle = level.ring.light;
  roundRect(ctx, px, py, pw * (isM ? (state.dist % 1000) / 1000 : clamp(state.dist / state.goal, 0, 1)), 8, 4);
  ctx.fill();"""
rep(PROG_OLD, PROG_NEW, "barre de palier marathon")

rep("""    drawHud(ctx, {
      state: s, level, cam, time: app.time,""",
    """    drawHud(ctx, {
      state: s, level, cam, time: app.time, mode: app.mode,""",
    "main passe mode au HUD")

# ══════════════════════════════════════════════════════════════════════════════
# 6. ui/screens.js — pilule mode, défis du jour, mode partout, version v5.8
# ══════════════════════════════════════════════════════════════════════════════
rep("  label(ctx, 'CHOISIS TA DESCENTE', 92, 126, {",
    """  // Pilule « mode » : descente classique (butor de distance) ou marathon (survie).
  {
    const pw2 = 206, pxx = w - 46 - pw2;
    roundRect(ctx, pxx, 96, pw2, 40, 20);
    ctx.fillStyle = app.mode === 'marathon' ? 'rgba(157,255,168,0.16)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = app.mode === 'marathon' ? 'rgba(157,255,168,0.8)' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    label(ctx, app.mode === 'marathon' ? 'MODE · MARATHON' : 'MODE · DESCENTE', pxx + pw2 / 2, 121, {
      size: 12, weight: 800, align: 'center', color: app.mode === 'marathon' ? '#9dffa8' : 'rgba(255,255,255,0.75)', letter: 1.8,
    });
    label(ctx, 'TAB', pxx + pw2 / 2, 148, {
      size: 9, weight: 700, align: 'center', color: 'rgba(255,255,255,0.35)', letter: 1.6,
    });
  }

  label(ctx, 'CHOISIS TA DESCENTE', 92, 126, {""",
    "pilule mode (sélection)")

rep("label(ctx, 'ÉCHAP RETOUR · ← → CHOISIR · ENTRÉE VOLER', w / 2, h - 56, {",
    "label(ctx, 'ÉCHAP RETOUR · ← → CHOISIR · TAB MODE · ENTRÉE VOLER', w / 2, h - 56, {",
    "aide clavier sélection")

rep("  // Médailles : huit badges, gagnés en or, manqués éteints.",
    """  // Défis du jour : trois objectifs tirés ce jour, progression persistée.
  if (app.todayMissions && app.meta) {
    const mpw = 388, mpx = w - 46 - mpw, mpy = 352;
    roundRect(ctx, mpx, mpy, mpw, 172, 16);
    ctx.fillStyle = 'rgba(9,15,26,0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(159,245,232,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    label(ctx, 'DÉFIS DU JOUR', mpx + 22, mpy + 32, {
      size: 11, weight: 800, color: '#9ff5e8', letter: 2.6,
    });
    const todays = app.todayMissions();
    todays.forEach((m, i) => {
      const done = app.meta.done && app.meta.done[m.id];
      const prog = Math.min((app.meta.prog && app.meta.prog[m.id]) || 0, m.goal);
      label(ctx, done ? '✓' : '·', mpx + 22, mpy + 64 + i * 34, {
        size: 14, weight: 800, color: done ? '#9dffa8' : 'rgba(255,255,255,0.35)',
      });
      label(ctx, m.txt, mpx + 42, mpy + 64 + i * 34, {
        size: 13, weight: 600, color: done ? 'rgba(157,255,168,0.85)' : 'rgba(255,255,255,0.6)',
      });
      label(ctx, `${Math.min(prog, m.goal)}/${m.goal}`, mpx + mpw - 22, mpy + 64 + i * 34, {
        size: 12, weight: 700, align: 'right', color: done ? '#9dffa8' : 'rgba(255,255,255,0.4)',
      });
    });
  }

  // Médailles : huit badges, gagnés en or, manqués éteints.""",
    "panneau défis du jour (titre)")

rep("label(ctx, `DESCENTE ${level.number} · ${level.title.toUpperCase()}`, px + 44, py + 48, {",
    "label(ctx, app.mode === 'marathon' ? `MARATHON · ${level.title.toUpperCase()}` : `DESCENTE ${level.number} · ${level.title.toUpperCase()}`, px + 44, py + 48, {",
    "en-tête résultats (mode)")

rep("""  label(ctx, LEVELS[app.levelIndex].title, px + panelW / 2, py + 102, {""",
    """  label(ctx, LEVELS[app.levelIndex].title + (app.mode === 'marathon' ? ' · MARATHON' : ''), px + panelW / 2, py + 102, {""",
    "mode dans la pause")

rep("label(ctx, 'v5.7 RAY TRACED · 100 % hors-ligne · souris, clavier ou tactile', x, h - 24, {",
    "label(ctx, 'v5.8 MARATHON · 100 % hors-ligne · souris, clavier ou tactile', x, h - 24, {",
    "version v5.8")

open(path, 'w', encoding='utf-8').write(t)
print(f"\n{n} patches appliqués avec succès → {path}")
