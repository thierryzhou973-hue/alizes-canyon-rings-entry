#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# v5.9b — itération QA n°2 : lisibilité du titre (scrim + textes), strates de
# rocher adoucies, sol décollé de l'horizon. Atomique (écriture en fin de run).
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

rep("  const gl = ctx.createRadialGradient(x0Title, 250, 40, x0Title, 250, 460);\n"
    "  gl.addColorStop(0, 'rgba(3,7,15,0.55)');",
    "  const gl = ctx.createRadialGradient(x0Title, 250, 40, x0Title, 250, 640);\n"
    "  gl.addColorStop(0, 'rgba(3,7,15,0.74)');",
    "scrim titre : rayon 460 → 640, alpha 0.55 → 0.74")
rep("    size: 15, weight: 400, color: 'rgba(255,255,255,0.5)',",
    "    size: 15, weight: 400, color: 'rgba(255,255,255,0.72)',",
    "tagline : 0.5 → 0.72")
rep("    size: 13, weight: 500, color: 'rgba(255,255,255,0.45)',",
    "    size: 13, weight: 500, color: 'rgba(255,255,255,0.68)',",
    "invite ESPACE : 0.45 → 0.68")
rep("        ctx.globalAlpha = band % 2 ? 0.58 : 0.36;",
    "        ctx.globalAlpha = band % 2 ? 0.55 : 0.42;",
    "strates : alternance 0.58/0.36 → 0.55/0.42")
rep("    floor.push(mixHex(level.floor[0], level.haze, (f / (fogSteps - 1)) ** 1.45 * 0.68));",
    "    floor.push(mixHex(level.floor[0], level.haze, (f / (fogSteps - 1)) ** 1.5 * 0.6));",
    "sol : mélange brouillard 0.68 → 0.6")

open(path, 'w', encoding='utf-8').write(t)
print(f"\n{n} patches appliqués → {path}")
