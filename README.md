# ALIZÉS — Canyon of Rings · v4.1

Original static flight game for the make.fun "Make the best flight game" competition — rebuilt from scratch in **v4.0** as a modular, perspective-projected arcade flyer.

Three descents, one flight line: a red canyon at dawn, a white salt mirror at noon, a bioluminescent night descent. Hand-rolled 3D projection on a 2D canvas, no library, no network request, no asset file.

![ALIZÉS gameplay — the giant ring dead ahead](screenshots/2-play.jpg)

## What v4.0 changes

| | v3.5 | **v4.0** |
|---|---|---|
| **World** | Flat 2D hills and a painted floor | Perspective projection (`FOCAL 900`): canyon walls built from world-space quads, strata, erosion ribs, crest shadow, cracks; per-segment haze |
| **Levels** | One scenery | **3 levels** — Canyon of Rings (90 s), Salt Mirror (85 s), Night Descent (95 s, aurora, bioluminescent river) |
| **Course** | Rings spawn forever | Course with a finish line (`goal` distance): the descent ends when you cross it or the clock hits zero |
| **Scoring** | +1000 per ring | Ring 100 / gold 220 / graze 30, combo ×1 to ×8, end-of-run chain bonus, ranks D→S against a par per level, records in `localStorage` |
| **Aircraft** | Flat silhouette | Layered jet: afterburner with hot core, swept wings, deflected flaps, intakes, canopy with specular, fin, nozzle petals, wingtip nav lights, vapour above cruise speed, damage marks |
| **Rings** | Screen-space circles | Perspective-scaled torus: dark contour, bronze body, lit inner wall, running lights, guidance chevrons, gold variant |
| **HUD** | 3 blocks + score strip | Score + combo badge, clock, rings / grazes / misses, speed dial, altitude tape, boost + heat bar, course progress, reticle |
| **Audio** | Silent | Procedural WebAudio: engine saws, filtered wind, ring / graze / hit / boost / UI cues — zero files |
| **Screens** | Title + end | Title with live demo flight, level select, pause, results with rank card, campaign progression across the 3 levels |
| **Engine** | 483-line single file | 12 ES modules under `game/src/` (`core/` pure & tested, `gfx/`, `ui/`), 22 unit tests |

## What v4.1 adds

- **`game.html` — one self-contained file.** Double-click it, no server, no `file://` CORS problem: the 12 modules are wrapped into a tiny in-house registry by `tools/build-single.mjs` (`node tools/build-single.mjs` regenerates it from `game/src/`). Same game, same code, 122 kB on disk.
- **Banking horizon.** The world tilts against the roll (and zooms slightly) while the jet banks; sky, haze and floor are drawn with overscan so no black edge ever shows. A `?shot=bank` frozen state captures it.
- **Boost FOV kick.** The focal length stretches when boosting (and eases in on motion) so speed is felt, not just read on the dial.
- **Gamepad + haptics.** Left stick steers, RT/A boosts, LT/X brakes, Start pauses (standard mapping, `navigator.getGamepads()`); a short vibration fires on gold rings (14 ms) and hits (60 ms) on phones that support it.
- **Settings survive reloads** (`localStorage` key `alizes.v4.settings`, only the mute flag for now) next to the existing records.
- **Results card** now lists gold rings on their own row.

## Architecture

```
game/
  index.html          page, CSS, favicon, portrait hint
  src/
    main.js           loop, input, screen state machine, frame composition
    audio.js          procedural WebAudio engine + one-shots
    core/
      mathx.js        clamp, lerp, mulberry32, colour mixing
      levels.js       3 level definitions, pathAt(z), deterministic ring/hazard field
      scoring.js      points, combo, ranks, par, end-of-run bonus
      physics.js      step(state, input, dt, level, field) → { state, events }, autopilot
    gfx/
      draw.js         rounded rects, text, glows, tabular digits
      world.js        sky, sun, stars, aurora, mesas, canyon walls, floor, river, rings, hazards
      plane.js        the jet
      fx.js           bloom buffer, speed streaks, vignette, grain, popups, bursts
      hud.js          in-flight HUD
    ui/
      screens.js      title, select, pause, results
tests/                node --test (22 tests, no dependencies)
tools/
  build-single.mjs    bundles game/src into the standalone ../game.html
game.html             built single-file game (file:// friendly)
```

**Pure core.** `core/` holds no canvas and no clock: `step()` is a pure function returning a new state plus
events, the ring field is a deterministic function of `(level, seed, z)`. The same seed always produces the
same run, which is what the unit tests replay.

**Rendering order per frame:** sky → mesas → floor → canyon walls → river → hazards → rings (far to near)
→ contrails → jet → bloom composite → speed streaks → vignette → grain → hit/flash → popups → bursts → HUD → screen.

**Fallbacks.** `pointer` drag steers on touch/mouse, arrows/WASD/ZQSD on keyboard; adaptive quality drops bloom
grain and streaks after 90 slow frames; `localStorage` failures are swallowed (private mode just loses records).

## Testing

```bash
node --test          # 22 tests: levels, field determinism, physics, collision, scoring
```

Verified in Chromium 1280 × 720 (Playwright, headless): title → select → play, keyboard steering and boost,
pointer drag, pause/resume, end screen, next level, back to title — no page error.
Frame rate measured in software-rendered headless Chromium: 37 fps (hardware GPU not measured here).

Reference autopilot run per level (deterministic, `node` script):

| level | duration | rings | score + bonus | par |
|---|---|---|---|---|
| Canyon of Rings | 83.0 s | 61 | 42 080 + 5 795 = 47 875 | 26 000 |
| Salt Mirror | 78.4 s | 85 | 71 120 + 8 075 = 79 195 | 43 000 |
| Night Descent | 87.6 s | 128 | 109 720 + 12 160 = 121 880 | 66 000 |

## Play

```bash
# the fastest way: double-click game.html (or drag it into a browser) — no server needed
node tools/build-single.mjs   # rebuild game.html after editing game/src/

node serve.ts        # http://localhost:8080  for the modular version (ES modules need http://)
```

**Arrows / WASD / ZQSD** or **pointer drag**: steer · **Shift / Space**: boost · **Ctrl / X**: brake ·
**Enter / Space**: confirm · **Esc**: pause · **R**: restart · **Q** (menus): back · **M**: mute · **F**: fullscreen.

## Screenshots (`shots.json` → Chromium 1280 × 720, frozen states)

| # | state | what it shows |
|---|---|---|
| 1 | `?shot=title` | Title over the canyon, live demo flight |
| 2 | `?shot=play` | Chase view, Canyon of Rings, full HUD |
| 3 | `?shot=ring&level=2` | Threading a ring in Night Descent |
| 4 | `?shot=end` | Results card, rank S, 47 875 |

All four are real renders of `game/index.html` (no mock-ups). Other frozen states: `?shot=select`,
`?shot=bank`, `?shot=play&level=0|1|2`, `?shot=ring&level=0|1|2`, `?shot=end&level=0|1|2`.

## Build dossier

`node main.ts` (Node 22+), outside the grader:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — copies `game/` and the four screenshots and writes `out/dossier.json`.

## Badges

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/thierryzhou973-hue/alizes-canyon-rings-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/thierryzhou973-hue/alizes-canyon-rings-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)