# ALIZÉS — Canyon of Rings — build transcript

Competition: make.fun "Make the best flight game" (best-flight-game-20261219-1200), free entry, deadline 2026-12-20T12:00Z.
Account: @thierryzhou973-hue (signed in via GitHub/Google in the browser).

## Concept (external model team debate, planner+coder, bansos/claude-fable-5.2)
Verdict PASS. Concept: "ALIZÉS — Le Canyon des Anneaux". Low chase view, art-deco delta bolide
yellow/orange with turquoise canopy in the lower third, a luminous bronze ceremonial ring ahead at
the vanishing point with distance marker and guidance chevrons, red sandstone canyon, turquoise
S-river, white salt flats, low sun, rim light. HUD: ALT/SPD/HDG blocks. Translucent instrument
panel: artificial horizon + heading dial, both lit. Signature palette red–turquoise–gold.
Screenshot checklist: plane 20–28% width, ring ≥20% width centred, lit MFDs, HUD readable at 25%,
recognisable landmark terrain, deterministic seed, offline file://.

## Build (Muse Spark)
- Downloaded the official kit, extracted starter (main.ts, vendor/makefun-game.ts unchanged,
  LICENSE, serve.ts, shots.json).
- Wrote game/index.html (single static file, no network, canvas 1280×720): sunset sky, layered
  ridges, stratified canyon walls, salt flats, turquoise S-river, bronze rings with orbiting
  lights, distance labels and chevrons, art-deco delta aircraft with lit nav lights and engine
  glow, HUD ALT/SPD/HDG + score/rings/timer, instrument panel with artificial horizon, compass
  and NAV MFD. Controls: arrows/WASD/mouse, Shift boost, Ctrl brake. Ring = +1000 and +4 s.
  Deterministic shot modes ?shot=start|play|end&seed=1.
- JS syntax checked with node --check. Dossier build verified locally with node main.ts
  (MAKEFUN_OUTPUT_DIR) — dossier.json generated, no refusals.
- Screenshots rendered headlessly from the game's own code (Chrome headless shell, 1280×720,
  converted to JPEG < 256 KiB): screenshots/1-start.jpg, 2-play.jpg, 3-end.jpg.
  Iterations: fixed ring projection scale, reduced ring size/overlap, moved aircraft up so wings
  clear the instrument panel, fixed NAV distance label, moved title below the score bar.

## v4.0 — refonte complète (2026-12-19)
- Rewrote the game as 12 ES modules under game/src/ (core/ pure + tested, gfx/, ui/, audio.js, main.js).
- Perspective-projected canyon, 3 levels, bounded course, combo scoring with ranks and records,
  procedural WebAudio, bloom + post FX, title / select / pause / results screens.
- 22 node --test unit tests; browser flow verified in headless Chromium 1280x720; 4 screenshots
  regenerated from ?shot=title|play|ring&level=2|end.

## v4.1 — fichier unique + finitions (2026-12-19)
- tools/build-single.mjs bundles game/src (12 modules) into root game.html (122 kB), classic script inlined — verified from file:// in headless Chromium: title → select → play → steer → results, no console error.
- Horizon rolls with bank (overscan fills), boost FOV kick, gamepad + vibration, settings persistence, gold row in results; 22 unit tests pass; 4 screenshots regenerated; make.fun dossier text 123 666 B.

## v4.2 — N4020 lag (2026-12-19)
- Profiled with ?perf=1: JS render ~3 ms, so the bottleneck is canvas raster. Added gfx/quality.js (3 tiers), dynamic internal resolution (1280x720 / 1024x576 / 640x360), auto tier controller on measured frame time, tier persistence, and targeted cuts per tier (bloom, grain, streaks, clouds, wall slices, ring ticks...).
- Headless software Chromium w/ CPU throttle: x1 33.1→60.2 fps, x4 7.9→55.5 fps, x6 5.2→38.9 fps. Single-file game.html at file://, throttled x6: 44.8 fps auto-low. High-tier screenshots differ by ~1.3/255 mean (no visible regression); 22 tests pass; make.fun dossier 129 319 B text.


## v5.0 — fusion avec les six jeux de vol de `depot-temporaire`
- Source : `thierryzhou973-hue/depot-temporaire`, release `jeux-de-vol`, asset `Jeux-de-vol-6-projets.zip`
  (téléchargé par l'API asset, le `browser_download_url` renvoyant « Not Found »).
- Projets lus : valleyflight (SGI 1999, binaire), khymera-engine (C++17 Vulkan, MIT), skytail (TS, MIT),
  drone-range (TS, AGPL-3.0), vfpv (Godot 4), webgl-flight-simulator (JS). Aucun code copié.
- Idées adaptées : précision (Valley Flight) → `precisionBonus` ; 3 points de vue → touche V + cockpit ;
  « Mega City maps » (Khymera) → niveau 4 `city` avec skyline et tours en slot de 15 unités.
- Tests 24/24, captures Mega City, `game.html` reconstruit, par recalibrés, `docs/FUSION.md` rédigé.

## v6.0 — fusion littérale (HANGAR)
- « vraiment mettre tout les code ensemble » : les 3 projets web de l'archive (skytail, drone-range,
  webgl-flight-simulator) sont compilés tels quels (npm ci + vite / esbuild, three.js inclus) puis
  embarqués dans game.html derrière un HANGAR (hangar.js, JSON inerte #hangar-data, iframe Blob URL).
- Mesures : game.html 13 681 221 o ; boot 2,12–2,30 s avec hangar vs 0,40–0,47 s sans ; tests 24/24.
- Sources des 6 projets copiées dans depot-temporaire/ ; README de provenance et licences (AGPL pour
  game.html combiné à cause de drone-range).
