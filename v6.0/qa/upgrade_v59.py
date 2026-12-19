#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# ══════════════════════════════════════════════════════════════════════════════
# ALIZÉS — v5.9 AAA RENDER PASS (guidé par captures QA headless)
#   CONTRASTE : rampes de brouillard resserrées (voile laiteux supprimé),
#               lumière directionnelle renforcée sur les murs, AO de contact.
#   GLOW      : halos d'anneaux resserrés, bloom adouci, sprites moins discaires.
#   CIEL      : halo solaire contrôlé, rayons plus structurés.
#   HUD       : ombres de texte par défaut, scrims renforcés, libellés plus lisibles.
#   VITESSE   : vignette dynamique (se resserre avec la vitesse).
# Atomique : rien n'est écrit tant que toutes les ancres ne sont pas validées.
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
# 1. CONTRASTE — brouillard : 92 % de mélange vers le haze à 300 m → 62 %
# ─────────────────────────────────────────────────────────────────────────────
rep("      row.push(mixHex(base, level.haze, (f / (fogSteps - 1)) ** 1.35 * 0.92));",
    "      row.push(mixHex(base, level.haze, (f / (fogSteps - 1)) ** 1.55 * 0.62));",
    "rocher : mélange brouillard 0.92 → 0.62")
rep("    floor.push(mixHex(level.floor[0], level.haze, (f / (fogSteps - 1)) ** 1.2 * 0.95));",
    "    floor.push(mixHex(level.floor[0], level.haze, (f / (fogSteps - 1)) ** 1.45 * 0.68));",
    "sol : mélange brouillard 0.95 → 0.68")
rep("const fogIndex = (d) => clamp(Math.floor((1 - Math.exp(-d / 210)) * 13), 0, 13);",
    "const fogIndex = (d) => clamp(Math.floor((1 - Math.exp(-d / 300)) * 13), 0, 13);",
    "brouillard : amorçage 210 m → 300 m")

# ─────────────────────────────────────────────────────────────────────────────
# 2. GLOW — halo/bloom d'anneau resserrés (blob orageux → anneau lisible)
# ─────────────────────────────────────────────────────────────────────────────
rep("  const haloR = R * 2.05;",
    "  const haloR = R * 1.78;", "halo anneau : rayon 2.05R → 1.78R")
rep("    halo.addColorStop(0, rgba(pal.light, 0.20 * fade * pulse));\n"
    "    halo.addColorStop(0.45, rgba(pal.light, 0.08 * fade * pulse));",
    "    halo.addColorStop(0, rgba(pal.light, 0.115 * fade * pulse));\n"
    "    halo.addColorStop(0.45, rgba(pal.light, 0.045 * fade * pulse));",
    "halo anneau : alpha 0.20/0.08 → 0.115/0.045")
rep("    bloom.strokeStyle = rgba(pal.light, 0.62 * fade);\n    bloom.lineWidth = R * 0.4;",
    "    bloom.strokeStyle = rgba(pal.light, 0.34 * fade);\n    bloom.lineWidth = R * 0.19;",
    "bloom anneau : trait 0.62/0.4R → 0.34/0.19R")
rep("  rg.addColorStop(0.35, color);",
    "  rg.addColorStop(0.28, color);", "sprite glow : plateau 0.35 → 0.28")
rep("  app.bloom.composite(ctx, 0.5);",
    "  app.bloom.composite(ctx, 0.34);", "bloom global : 0.5 → 0.34")
rep("      ctx.globalAlpha = strength * 0.45;",
    "      ctx.globalAlpha = strength * 0.42;", "bloom 2e passe : 0.45 → 0.42")

# ─────────────────────────────────────────────────────────────────────────────
# 3. CIEL — halo solaire contrôlé, rayons visibles
# ─────────────────────────────────────────────────────────────────────────────
rep("  halo.addColorStop(0, rgba(level.sun.halo, 0.34));\n  halo.addColorStop(0.25, rgba(level.sun.halo, 0.10));",
    "  halo.addColorStop(0, rgba(level.sun.halo, 0.21));\n  halo.addColorStop(0.25, rgba(level.sun.halo, 0.06));",
    "halo solaire : 0.34/0.10 → 0.21/0.06")
rep("  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 7);",
    "  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 5.6);",
    "halo solaire : rayon 7R → 5.6R")
rep("    ctx.fillRect(sunX - sunR * 7, sunY - sunR * 7, sunR * 14, sunR * 14);",
    "    ctx.fillRect(sunX - sunR * 5.6, sunY - sunR * 5.6, sunR * 11.2, sunR * 11.2);",
    "halo solaire : couverture du fillRect")
rep("    ctx.fillStyle = rgba(level.sun.halo, 0.028);",
    "    ctx.fillStyle = rgba(level.sun.halo, 0.05);", "rayons solaires : 0.028 → 0.05")

# ─────────────────────────────────────────────────────────────────────────────
# 4. MATIÈRE — lumière directionnelle + ombres/AO renforcées sur les murs
# ─────────────────────────────────────────────────────────────────────────────
rep("        ctx.fillStyle = side === litSide ? mixHex(rc2, level.rockLight, 0.11) : mixHex(rc2, level.rockDark, 0.13);",
    "        ctx.fillStyle = side === litSide ? mixHex(rc2, level.rockLight, 0.17) : mixHex(rc2, level.rockDark, 0.2);",
    "murs : lumière directionnelle 0.11/0.13 → 0.17/0.2")
rep("      vg.addColorStop(0, rgba(level.rockDark, 0.5));",
    "      vg.addColorStop(0, rgba(level.rockDark, 0.62));", "volume mur : haut 0.5 → 0.62")
rep("      vg.addColorStop(1, rgba(level.rockDark, 0.42));",
    "      vg.addColorStop(1, rgba(level.rockDark, 0.55));", "volume mur : bas 0.42 → 0.55")
rep("      ctx.strokeStyle = rgba(level.rockDark, 0.55);\n      ctx.lineWidth = 14;",
    "      ctx.strokeStyle = rgba(level.rockDark, 0.72);\n      ctx.lineWidth = 20;",
    "AO de contact : 0.55/14px → 0.72/20px")
rep("      sg.addColorStop(0, rgba(level.rockDark, 0.5));",
    "      sg.addColorStop(0, rgba(level.rockDark, 0.6));", "ombre portée : 0.5 → 0.6")

# ─────────────────────────────────────────────────────────────────────────────
# 5. POST — vignette contraste + pilotée par la vitesse
# ─────────────────────────────────────────────────────────────────────────────
rep("      g.addColorStop(0.72, 'rgba(0,0,0,0.18)');\n      g.addColorStop(1, 'rgba(0,0,0,0.62)');",
    "      g.addColorStop(0.72, 'rgba(0,0,0,0.22)');\n      g.addColorStop(1, 'rgba(0,0,0,0.74)');",
    "vignette : 0.18/0.62 → 0.22/0.74")
rep("  app.post.drawVignette(ctx, W, H, 1);",
    "  app.post.drawVignette(ctx, W, H, 1 + speedFactor * 0.3);",
    "vignette dynamique (vitesse)")

# ─────────────────────────────────────────────────────────────────────────────
# 6. HUD — lisibilité AAA : ombres de texte, scrims, contrastes de libellés
# ─────────────────────────────────────────────────────────────────────────────
rep("  if (opts.shadow && Q.tier > 0) {\n    ctx.shadowColor = opts.shadow;\n"
    "    ctx.shadowBlur = opts.shadowBlur ?? 12;\n    ctx.shadowOffsetY = opts.shadowY ?? 0;\n  }",
    "  const sh = opts.shadow || (size <= 13 && Q.tier > 0 ? 'rgba(4,10,20,0.9)' : null);\n"
    "  if (sh && Q.tier > 0) {\n    ctx.shadowColor = sh;\n"
    "    ctx.shadowBlur = opts.shadowBlur ?? (opts.shadow ? 12 : 7);\n"
    "    ctx.shadowOffsetY = opts.shadowY ?? (opts.shadow ? 0 : 1);\n  }",
    "label : ombre de texte par défaut pour ≤ 13 px")
rep("  ctx.fillStyle = color;\n  ctx.fillText(str, x, y);\n  ctx.restore();",
    "  ctx.fillStyle = color;\n  if (Q.tier > 0) { ctx.shadowColor = 'rgba(4,10,20,0.8)'; ctx.shadowBlur = 10; }\n"
    "  ctx.fillText(str, x, y);\n  ctx.restore();",
    "tabular : ombre portée sur les chiffres")
rep("  top.addColorStop(0, 'rgba(2,6,14,0.55)');",
    "  top.addColorStop(0, 'rgba(2,6,14,0.66)');", "scrim haut : 0.55 → 0.66")
rep("  bot.addColorStop(1, 'rgba(2,6,14,0.62)');",
    "  bot.addColorStop(1, 'rgba(2,6,14,0.72)');", "scrim bas : 0.62 → 0.72")
rep("  label(ctx, 'SCORE', 46, 52, { size: 12, weight: 800, color: 'rgba(255,255,255,0.55)', letter: 2.6 });",
    "  label(ctx, 'SCORE', 46, 52, { size: 12, weight: 800, color: 'rgba(255,255,255,0.72)', letter: 2.6 });",
    "libellé SCORE : 0.55 → 0.72")
rep("    size: 12, weight: 700, align: 'center', color: 'rgba(255,255,255,0.6)', letter: 2.4,",
    "    size: 12, weight: 700, align: 'center', color: 'rgba(255,255,255,0.78)', letter: 2.4,",
    "titre niveau HUD : 0.6 → 0.78")
rep("      size: 11, weight: 700, align: 'center',",
    "      size: 12, weight: 700, align: 'center',",
    "prochain anneau : 11 → 12 px")
rep("      color: next.gold ? 'rgba(255,212,92,0.9)' : 'rgba(159,245,232,0.75)', letter: 2.2,",
    "      color: next.gold ? 'rgba(255,212,92,0.95)' : 'rgba(159,245,232,0.92)', letter: 2.2,",
    "prochain anneau : alpha 0.9/0.75 → 0.95/0.92")
rep("    label(ctx, k, sx, 82, { size: 9, weight: 700, align: 'right', color: 'rgba(255,255,255,0.45)', letter: 1.4 });",
    "    label(ctx, k, sx, 82, { size: 9, weight: 700, align: 'right', color: 'rgba(255,255,255,0.62)', letter: 1.4 });",
    "libellés stats : 0.45 → 0.62")

# ─────────────────────────────────────────────────────────────────────────────
# 7. VERSION
# ─────────────────────────────────────────────────────────────────────────────
rep("v5.8 MARATHON · 100 % hors-ligne · souris, clavier ou tactile",
    "v5.9 AAA RENDER · 100 % hors-ligne · souris, clavier ou tactile",
    "pied de page v5.9")

open(path, 'w', encoding='utf-8').write(t)
print(f"\n{n} patches appliqués avec succès → {path}")
