#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# ══════════════════════════════════════════════════════════════════════════════
# ALIZÉS — v6.0 FLUX : grand public, immersion, « encore une course »
#   ONBOARDING : coaching contextuel (3 conseils) pour les nouveaux pilotes.
#   ACCRO      : record en direct sur le HUD, jalons de combo, XP visible
#                (barre + rang sur les résultats, profil sur le titre),
#                traînées cosmétiques débloquées par rang (touche T).
#   TENSION    : battement de cœur sous les 15 s, micro slow-mo sur frôlement.
# Atomique : écriture uniquement si toutes les ancres passent.
# ══════════════════════════════════════════════════════════════════════════════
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

# ─────────────────────────────────────────────────────────────────────────────
# 1. HUD — poursuite du record en direct
# ─────────────────────────────────────────────────────────────────────────────
rep("function drawHud(ctx, { state, level, cam, time, next, mode }) {",
    "function drawHud(ctx, { state, level, cam, time, next, mode, best }) {",
    "drawHud accepte le record de référence")
rep("      state: s, level, cam, time: app.time, mode: app.mode,",
    "      state: s, level, cam, time: app.time, mode: app.mode,\n"
    "      best: (app.bests && app.bests[app.mode === 'marathon' ? level.id + '.m' : level.id]) || 0,",
    "main transmet le record au HUD")
rep("  comboBadge(ctx, 46 + scoreW + 18, 96, state.combo);",
    "  comboBadge(ctx, 46 + scoreW + 18, 96, state.combo);\n"
    "  if (best > 0) {\n"
    "    const ahead = state.score - best;\n"
    "    label(ctx, `RECORD ${fmt(best)}`, 46, 122, {\n"
    "      size: 11, weight: 800, color: 'rgba(255,255,255,0.42)', letter: 1.8,\n"
    "    });\n"
    "    if (ahead > 0) {\n"
    "      label(ctx, `▲ +${fmt(ahead)}`, 46 + measure(ctx, `RECORD ${fmt(best)}`, 11, 800, undefined, 1.8) + 14, 122, {\n"
    "        size: 11, weight: 800, color: '#9dffa8', letter: 1.2,\n"
    "      });\n"
    "    }\n"
    "  }",
    "HUD : RECORD + delta en direct")

# ─────────────────────────────────────────────────────────────────────────────
# 2. Jalons de combo + frôlement dopamine
# ─────────────────────────────────────────────────────────────────────────────
rep("      missionAdd('combo', s.combo, true);",
    "      missionAdd('combo', s.combo, true);\n"
    "      if (s.combo === 10 || s.combo === 25 || s.combo === 50 || s.combo === 100) {\n"
    "        app.popups.add(`COMBO ×${s.combo}`, W / 2, H * 0.36, { color: '#ffd45c', size: 26, weight: 900, life: 1.3 });\n"
    "        app.audio.milestone();\n"
    "        s.shake = Math.min(1, s.shake + 0.22);\n"
    "      }",
    "jalons de combo ×10/×25/×50/×100")
rep("      missionAdd('graze', 1);",
    "      missionAdd('graze', 1);\n"
    "      if (!app.slowT) { app.slowT = 0.08; app.slowK = 0.55; }",
    "micro slow-mo sur frôlement")

# ─────────────────────────────────────────────────────────────────────────────
# 3. Coaching nouveau joueur + tension (battement de cœur)
# ─────────────────────────────────────────────────────────────────────────────
rep("      app.nextMilestone += 1000;\n    }\n  }\n  handleEvents(events);",
    "      app.nextMilestone += 1000;\n    }\n  }\n"
    "  // Coaching (nouveau pilote) : trois conseils contextuels, puis terminé.\n"
    "  {\n"
    "    const coach = META.coach || 0;\n"
    "    if (coach < 3 && !app.countdown && app.screen === 'play') {\n"
    "      const d = cur.dist;\n"
    "      if ((coach === 0 && d > 40) || (coach === 1 && d > 150) || (coach === 2 && d > 320)) {\n"
    "        const tips = ['Pilote : flèches, souris ou doigt', 'MAJ ou ESPACE : boost de poussée', 'Frôle les anneaux : points bonus !'];\n"
    "        toast(tips[coach], '#9ff5e8');\n"
    "        META.coach = coach + 1;\n"
    "        metaSave();\n"
    "      }\n"
    "    }\n"
    "  }\n"
    "  // Tension : le cœur s'accélère quand le temps presse.\n"
    "  if (cur.timeLeft < 15 && cur.timeLeft > 0 && app.screen === 'play' && !app.countdown) app.audio.heart(cur.timeLeft);\n"
    "  handleEvents(events);",
    "coaching + battement de cœur")

# ─────────────────────────────────────────────────────────────────────────────
# 4. Traînées cosmétiques (collection) + touche T
# ─────────────────────────────────────────────────────────────────────────────
rep("function metaSave() { try { localStorage.setItem('alizes.meta', JSON.stringify(META)); } catch (e) { /* stockage indisponible */ } }",
    "function metaSave() { try { localStorage.setItem('alizes.meta', JSON.stringify(META)); } catch (e) { /* stockage indisponible */ } }\n"
    "\n"
    "// --- Traînées cosmétiques : débloquées par le rang de pilote ----------------\n"
    "const TRAILS = [\n"
    "  { id: 'classique', txt: 'Classique', color: '222,242,255', rank: 1 },\n"
    "  { id: 'or', txt: 'Or', color: '255,212,92', rank: 2 },\n"
    "  { id: 'neon', txt: 'Néon', color: '125,244,255', rank: 3 },\n"
    "  { id: 'givre', txt: 'Givre', color: '191,233,255', rank: 5 },\n"
    "  { id: 'feu', txt: 'Feu', color: '255,138,92', rank: 7 },\n"
    "  { id: 'aurore', txt: 'Aurore', color: '200,107,255', rank: 10 },\n"
    "];\n"
    "function trailColor() {\n"
    "  const t = TRAILS[META.trail || 0];\n"
    "  return t && t.color ? t.color : '222,242,255';\n"
    "}\n"
    "function cycleTrail() {\n"
    "  const lvl = pilotLevel();\n"
    "  const avail = [];\n"
    "  for (let i = 0; i < TRAILS.length; i += 1) if (lvl >= TRAILS[i].rank) avail.push(i);\n"
    "  if (!avail.length) return;\n"
    "  const curIdx = avail.indexOf(META.trail || 0);\n"
    "  const nx = avail[(curIdx + 1) % avail.length];\n"
    "  META.trail = nx;\n"
    "  META.trailName = TRAILS[nx].txt;\n"
    "  metaSave();\n"
    "  toast(`Traînée : ${TRAILS[nx].txt}`, '#9ff5e8');\n"
    "  app.audio.ui(true);\n"
    "}",
    "traînées cosmétiques + cycleTrail()")

# ─────────────────────────────────────────────────────────────────────────────
# 5. Récompenses : XP (paliers marathon), suivi pour la barre, débloquages
# ─────────────────────────────────────────────────────────────────────────────
rep("  const gain = Math.floor((r.score || 0) / 50) + (r.record ? 100 : 0);",
    "  const gain = Math.floor((r.score || 0) / 50) + (r.record ? 100 : 0) + (r.milestones || 0) * 40;",
    "XP : +40 par palier marathon")
rep("  metaSave();\n  toast(`+${gain} XP · Pilote niveau ${after}${META.streak > 1 ? ` · série ${META.streak} j` : ''}`, '#9ff5e8');",
    "  metaSave();\n  app.xpGain = gain; app.xpLevel = after;\n"
    "  toast(`+${gain} XP · Pilote niveau ${after}${META.streak > 1 ? ` · série ${META.streak} j` : ''}`, '#9ff5e8');",
    "gain XP exposé pour les résultats")
rep("  if (after > before) setTimeout(() => toast(`NIVEAU ${after} ATTEINT`, '#ffd45c'), 2800);",
    "  if (after > before) setTimeout(() => {\n"
    "    toast(`NIVEAU ${after} ATTEINT`, '#ffd45c');\n"
    "    const t = TRAILS.find((x) => x.rank === after);\n"
    "    if (t) toast(`Nouvelle traînée : ${t.txt} (T)`, '#c86bff');\n"
    "  }, 2800);",
    "débloquage de traînée annoncé au rang")

# ─────────────────────────────────────────────────────────────────────────────
# 6. Écran résultats : barre XP + rang
# ─────────────────────────────────────────────────────────────────────────────
rep("  if (r.record) {\n    label(ctx, 'NOUVEAU RECORD', px + 150, py + 330, {\n      size: 12, weight: 800, align: 'center', color: GOLD, letter: 1.6,\n    });\n  }",
    "  if (r.record) {\n    label(ctx, 'NOUVEAU RECORD', px + 150, py + 330, {\n      size: 12, weight: 800, align: 'center', color: GOLD, letter: 1.6,\n    });\n  }\n"
    "  // Progression du pilote : barre XP (boucle « encore une course »).\n"
    "  const xpNow = (app.meta && app.meta.xp) || 0;\n"
    "  const lvl = app.xpLevel || Math.floor(Math.sqrt(xpNow / 150)) + 1;\n"
    "  const tPrev = 150 * (lvl - 1) * (lvl - 1);\n"
    "  const tNext = 150 * lvl * lvl;\n"
    "  const frac = Math.max(0, Math.min(1, (xpNow - tPrev) / Math.max(1, tNext - tPrev)));\n"
    "  label(ctx, `PILOTE · NIVEAU ${lvl}`, px + 150, py + 358, {\n"
    "    size: 11, weight: 800, align: 'center', color: 'rgba(255,255,255,0.55)', letter: 2,\n"
    "  });\n"
    "  const xbw = 190, xbx = px + 150 - xbw / 2;\n"
    "  ctx.fillStyle = 'rgba(255,255,255,0.12)';\n"
    "  roundRect(ctx, xbx, py + 368, xbw, 7, 3.5); ctx.fill();\n"
    "  ctx.fillStyle = '#9ff5e8';\n"
    "  roundRect(ctx, xbx, py + 368, xbw * frac, 7, 3.5); ctx.fill();\n"
    "  label(ctx, `+${app.xpGain || 0} XP${(app.meta && app.meta.streak) > 1 ? ` · série ${app.meta.streak} j` : ''}`, px + 150, py + 398, {\n"
    "    size: 11, weight: 700, align: 'center', color: 'rgba(255,255,255,0.4)',\n"
    "  });",
    "résultats : barre XP + rang")

# ─────────────────────────────────────────────────────────────────────────────
# 7. Titre : profil pilote + touche T
# ─────────────────────────────────────────────────────────────────────────────
rep("  // Hints, bottom left.",
    "  // Profil pilote : rang, série et traînée (boucle de progression).\n"
    "  const xpNowT = (app.meta && app.meta.xp) || 0;\n"
    "  const lvlT = Math.floor(Math.sqrt(xpNowT / 150)) + 1;\n"
    "  label(ctx, `PILOTE · NIV ${lvlT}`, w - 46, 612, {\n"
    "    size: 11, weight: 800, align: 'right', color: '#9ff5e8', letter: 1.8,\n"
    "  });\n"
    "  if (((app.meta && app.meta.streak) || 0) > 1) {\n"
    "    label(ctx, `SÉRIE ${app.meta.streak} J`, w - 46, 632, {\n"
    "      size: 11, weight: 800, align: 'right', color: '#ffd45c', letter: 1.8,\n"
    "    });\n"
    "  }\n"
    "  label(ctx, `TRAÎNÉE : ${((app.meta && app.meta.trailName) || 'CLASSIQUE').toUpperCase()}`, w - 46, 652, {\n"
    "    size: 11, weight: 700, align: 'right', color: 'rgba(255,255,255,0.5)', letter: 1.8,\n"
    "  });\n"
    "\n"
    "  // Hints, bottom left.",
    "titre : profil pilote (rang, série, traînée)")
rep("  hx += keyCap(ctx, hx, h - 58, 'V', 'caméra') + 22;\n  if (hasHangar()) hx += keyCap(ctx, hx, h - 58, 'H', 'hangar') + 22;",
    "  hx += keyCap(ctx, hx, h - 58, 'V', 'caméra') + 22;\n  hx += keyCap(ctx, hx, h - 58, 'T', 'traînée') + 22;\n  if (hasHangar()) hx += keyCap(ctx, hx, h - 58, 'H', 'hangar') + 22;",
    "touche T dans les raccourcis")
rep("  if (k === 'f' || k === 'F') toggleFullscreen();",
    "  if (k === 'f' || k === 'F') toggleFullscreen();\n  if (k === 't' || k === 'T') cycleTrail();",
    "raccourci clavier T")

# ─────────────────────────────────────────────────────────────────────────────
# 8. Traînées colorées par la cosmétique choisie
# ─────────────────────────────────────────────────────────────────────────────
rep("function drawContrails(ctx, list) {",
    "function drawContrails(ctx, list, col = '222,242,255') {",
    "drawContrails : couleur paramétrable")
rep("    g.addColorStop(0, `rgba(222,242,255,${a})`);\n    g.addColorStop(1, 'rgba(222,242,255,0)');",
    "    g.addColorStop(0, `rgba(${col},${a})`);\n    g.addColorStop(1, `rgba(${col},0)`);",
    "traînée : couleur de la cosmétique")
rep("  if (app.screen !== 'title' && app.screen !== 'select') drawContrails(ctx, app.contrails);",
    "  if (app.screen !== 'title' && app.screen !== 'select') drawContrails(ctx, app.contrails, trailColor());",
    "main passe la couleur de traînée")

# ─────────────────────────────────────────────────────────────────────────────
# 9. Audio : jalon de combo + battement de cœur
# ─────────────────────────────────────────────────────────────────────────────
rep("  fanfare() {\n    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'sine', 0.13), i * 110));\n  }\n}",
    "  fanfare() {\n    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'sine', 0.13), i * 110));\n  }\n"
    "\n"
    "  /** Jalon de combo : petite ascante joyeuse. */\n"
    "  milestone() {\n"
    "    [660, 880, 1320].forEach((f, i) => setTimeout(() => this.blip(f, 0.16, 'triangle', 0.11), i * 70));\n"
    "  }\n"
    "\n"
    "  /** Battement de cœur quand le temps presse (throttled). */\n"
    "  heart(tl) {\n"
    "    if (!this.ready || this.muted || !this.ac) return;\n"
    "    const t = this.ac.currentTime;\n"
    "    if (this.nextHeart !== undefined && t < this.nextHeart) return;\n"
    "    const period = tl < 6 ? 0.5 : tl < 10 ? 0.68 : 0.9;\n"
    "    this.nextHeart = t + period;\n"
    "    this.blip(52, 0.16, 'sine', 0.16, -10);\n"
    "    setTimeout(() => this.blip(46, 0.13, 'sine', 0.11, -8), 190);\n"
    "  }\n"
    "}",
    "audio : milestone() + heart()")

# ─────────────────────────────────────────────────────────────────────────────
# 10. Version
# ─────────────────────────────────────────────────────────────────────────────
rep("v5.9 AAA RENDER · 100 % hors-ligne · souris, clavier ou tactile",
    "v6.0 FLUX · 100 % hors-ligne · souris, clavier ou tactile",
    "pied de page v6.0")

open(path, 'w', encoding='utf-8').write(t)
print(f"\n{n} patches appliqués avec succès → {path}")
