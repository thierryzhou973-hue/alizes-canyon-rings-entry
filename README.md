# ALIZÉS — Canyon of Rings · v3.5

Original static flight game for the make.fun "Make the best flight game" competition — now in **v3.5**.

Chase view over a red canyon, giant luminous bronze rings, a turquoise river, salt flats, and a HUD built to stay readable at 25 % scale.

![ALIZÉS gameplay — the giant ring dead ahead](screenshots/2-play.jpg)

## What v3.5 changes

| | |
|---|---|
| **Aircraft +28 % wider** | 1.28× wingspan, wing roundels, rivets, nose chevron, wingtip lights, vortices at speed. |
| **Giant luminous ring** | Ring radius 0.5 world units with a 160 000/d projection: a gate at 700 m is ~114 px in radius (~228 px across), and the ring you thread fills the screen. Bronze torus, lit band, specular arc, soft halo, 16 running lights, inward chevrons, distance plate. |
| **HUD readable at 25 %** | ALT / SPD / HDG blocks 300 × 112 with 66 px digits, auto-width score strip in 32 px (`SCORE 4200 · RINGS 4 · 63 s`), every line clipped-free. Checked on a 320 × 180 downscale. |
| **Canyon / river / salt contrast** | Seven canyon strata with rim light, near-white salt plates with cracks, three-layer turquoise river (deep outline, body, pale core, animated glints, sparkles), 46 stars, lit sun halo. |
| **Feel** | Boost vortices, ring flash `+1000 RING!`, turbulence shake on a miss, WebAudio blips (no files), touch steering, reticle and instrument panel kept alive. |

## Screenshots (`shots.json` → Chromium 1280 × 720, frozen states)

| # | state | what it shows |
|---|---|---|
| 1 | `?shot=start` | Title over the canyon |
| 2 | `?shot=play` | Chase view, ring at 760 m, full HUD |
| 3 | `?shot=ring` | Passing a ring — the gate fills the screen |
| 4 | `?shot=end` | Flight complete, score |

All four are real renders of `game/index.html` (no mock-ups).

## Play

Open `game/index.html` in a desktop browser (offline, no network request, no dependency).
Arrows / WASD / mouse / touch steer · **Shift** boost · **Ctrl** brake · **Space** or click to fly.
Thread rings for +1000 and +4 seconds; a missed ring shakes the frame.

## Build dossier

`node main.ts` (Node 22+), outside the grader:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — copies `game/` and the four screenshots and writes `out/dossier.json`.

## Badges

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/thierryzhou973-hue/alizes-canyon-rings-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/thierryzhou973-hue/alizes-canyon-rings-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)