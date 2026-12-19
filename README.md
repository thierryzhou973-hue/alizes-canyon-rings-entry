# ALIZÉS — Canyon of Rings · v6.0

Original static flight game for the make.fun "Make the best flight game" competition — rebuilt from scratch in **v4.0** as a modular, perspective-projected arcade flyer.

Four descents, one flight line: a red canyon at dawn, a white salt mirror at noon, a bioluminescent night descent, and a neon **Mega City** at dusk. Hand-rolled 3D projection on a 2D canvas, no library, no network request, no asset file.

![ALIZÉS gameplay — the giant ring dead ahead](screenshots/2-play.jpg)

## What v6.0 adds — HANGAR: the actual compiled code of the web games, embedded in `game.html`

v5.0 borrowed ideas; v6.0 puts **the real code in the file**. The three browser-playable projects of `depot-temporaire` are compiled unchanged (three.js included) and stored inside `game.html`; the six projects' sources are copied under [`depot-temporaire/`](depot-temporaire/README.md).

| embedded game | source (unchanged) | build | size |
|---|---|---|---|
| **Skytail** | TypeScript · three.js 0.185 + troika-three-text · MIT | `vite build --config vite.single.config.ts` (all assets inlined as data URIs), JS inlined | 10 749 645 B |
| **Drone Range** | React + three.js · TypeScript · AGPL-3.0 | `npm run build:single` (vite-plugin-singlefile) | 2 210 421 B |
| **Flight Simulator** | JavaScript · three.js 0.160 | esbuild IIFE minified (local three instead of the unpkg CDN) | 490 887 B |

- **`game.html` is now 13 681 221 bytes** (v5.0: 140 570). ALIZÉS itself is unchanged (149 000 B of script); the modular `game/index.html` contains no third-party code and shows no hangar.
- **Open it**: title/select screen → button `⌂ HANGAR · 3 JEUX` (bottom right) or key **H**; Esc closes. Each game runs full-screen in a Blob-URL iframe with a `◀ ALIZÉS` button to come back; ALIZÉS stays playable afterwards.
- **Lazy data**: the 3 HTML files live in `<script type="application/json" id="hangar-data">` (inert text, `<` escaped as `\u003c`), parsed only when the hangar opens.
- **Measured, headless software Chromium 1280×720, `file://`**: boot to title 2.12–2.30 s with the hangar vs 0.40–0.47 s without. Hangar opens with 3 cards; Skytail renders its 3D title (`60 FPS`, `navigator.getGamepads()` → ok 4), Drone Range loads its 3D drone picker, Flight Simulator shows "How to Play" → "Start Flying!" → HUD. Zero `pageerror`; ALIZÉS title → select → flight still works after closing the hangar.
- **Why Blob URL and not `srcdoc`**: measured on `file://`, a `srcdoc` iframe (or any iframe carrying `allow="gamepad"`) blocks `navigator.getGamepads()` in Chromium (Skytail died on it); a Blob-URL iframe without `allow` works on `file://`, and `allow="gamepad; fullscreen; autoplay"` is only set over http(s).
- **Not embeddable (copied, not executed)**: `valleyflight` (1999 ELF MIPS SGI binary, **no source**), `khymera-engine` (C++17 + Vulkan), `vfpv` (Godot 4) — none can run in a web page.
- **Licences**: embedding Drone Range (AGPL-3.0) makes the combined `game.html` an AGPL-3.0 work (source: this repo); ALIZÉS alone stays MIT, Skytail and khymera are MIT, the other three declare no licence. Details in `docs/FUSION.md` and `depot-temporaire/README.md`.
- **Rebuild**: `node tools/build-hangar.mjs` (= `build-single.mjs` + JSON injection); `node tools/build-single.mjs` still makes the light ALIZÉS-only file.

## What v5.0 adds — fusion with the six flight games of `depot-temporaire`

The private archive `thierryzhou973-hue/depot-temporaire` (release `jeux-de-vol`, asset `Jeux-de-vol-6-projets.zip`, 82 MB) held six flight projects. **No third-party code was copied**: every idea was re-implemented in ALIZÉS's own engine and the sources are credited in [`docs/FUSION.md`](docs/FUSION.md).

| source project | what it is | taken into v5.0 |
|---|---|---|
| `valleyflight` (SGI, 1999, binary only) | hoops, smaller = more points, 3 viewpoints (chase / long shot / pilot) | **precision bonus**, **V cameras** with a cockpit view |
| `khymera-engine` (C++17 Vulkan, MIT) | "Flying: Canyon and Mega City maps" | **Mega City** level |
| `skytail` (TS, MIT), `drone-range` (TS, AGPL-3.0), `vfpv` (Godot 4), `webgl-flight-simulator` (JS) | ring world + energy, drone physics, FPV gates, HP + timer | read, not carried over |

- **Level 4 — Mega City** (`theme: 'city'`, 100 s, cruise 54, seed 4404): two rows of towers on a 15-unit slot grid, lit window bands and neon signs per quality tier, rooftop beacons on high, no river, dusk skyline with sun and stars. The level select now lays out **4 cards** (`selectLayout(w)` shared by the drawing code and the click hit-test); keys `1`–`4`, campaign runs over 4 descents.
- **Precision bonus** (Valley Flight): `precisionBonus(base, ratio) = round(base × 0.5 × clamp(1 − ratio / 0.9, 0, 1))`, where `ratio = distance / (radius × 0.9)`. Dead centre pays **+50 %** of the ring's base points, the rim almost nothing. A `thread` event now carries `{ points, precision, total, perfect }` (`perfect` when `ratio < 0.22`); popups show `+total` and a « PLEIN AXE » tag on perfect threads; the results card lists « Bonus de précision ».
- **Three cameras, key V** (Valley Flight): 0 chase (default) · 1 long shot (focal × 0.8, jet smaller and higher) · 2 cockpit (focal × 1.22, no jet, no contrails — canopy frame, dashboard and a reticle locked on the flight axis). Works in flight and in pause; `?view=1|2` forces a view for captures.
- **Re-tuned pars**: `PAR = [37000, 62000, 95000, 124000]` (≈ 54 % of the autopilot score on each level).
- **Tests**: 24 (`node --test`), including the four levels and the precision bonus (centre = +50, rim < centre, outside = 0).
- **Measured on Mega City** — headless Chromium (software raster), 1280 × 720, `game.html` over `file://`, auto low tier: **60.3 fps** at ×1, **48.8 fps** at ×4, **33.0 fps** at ×6 (Canyon holds 44.8 fps at ×6).
- Verified on `file://`: title → select → Mega City → V (chase → long shot → cockpit) → pause → resume → results, zero console error.

## What v4.0 changes

| | v3.5 | **v4.0** |
|---|---|---|
| **World** | Flat 2D hills and a painted floor | Perspective projection (`FOCAL 900`): canyon walls built from world-space quads, strata, erosion ribs, crest shadow, cracks; per-segment haze |
| **Levels** | One scenery | **3 levels in v4.0** (4 in v5.0) — Canyon of Rings (90 s), Salt Mirror (85 s), Night Descent (95 s, aurora, bioluminescent river) |
| **Course** | Rings spawn forever | Course with a finish line (`goal` distance): the descent ends when you cross it or the clock hits zero |
| **Scoring** | +1000 per ring | Ring 100 / gold 220 / graze 30, combo ×1 to ×8, end-of-run chain bonus, ranks D→S against a par per level, records in `localStorage` |
| **Aircraft** | Flat silhouette | Layered jet: afterburner with hot core, swept wings, deflected flaps, intakes, canopy with specular, fin, nozzle petals, wingtip nav lights, vapour above cruise speed, damage marks |
| **Rings** | Screen-space circles | Perspective-scaled torus: dark contour, bronze body, lit inner wall, running lights, guidance chevrons, gold variant |
| **HUD** | 3 blocks + score strip | Score + combo badge, clock, rings / grazes / misses, speed dial, altitude tape, boost + heat bar, course progress, reticle |
| **Audio** | Silent | Procedural WebAudio: engine saws, filtered wind, ring / graze / hit / boost / UI cues — zero files |
| **Screens** | Title + end | Title with live demo flight, level select, pause, results with rank card, campaign progression across the 3 levels |
| **Engine** | 483-line single file | 13 ES modules under `game/src/` (`core/` pure & tested, `gfx/`, `ui/`), 24 unit tests |

## What v4.1 adds

- **`game.html` — one self-contained file.** Double-click it, no server, no `file://` CORS problem: the 12 modules are wrapped into a tiny in-house registry by `tools/build-single.mjs` (`node tools/build-single.mjs` regenerates it from `game/src/`). Same game, same code, 122 kB on disk.
- **Banking horizon.** The world tilts against the roll (and zooms slightly) while the jet banks; sky, haze and floor are drawn with overscan so no black edge ever shows. A `?shot=bank` frozen state captures it.
- **Boost FOV kick.** The focal length stretches when boosting (and eases in on motion) so speed is felt, not just read on the dial.
- **Gamepad + haptics.** Left stick steers, RT/A boosts, LT/X brakes, Start pauses (standard mapping, `navigator.getGamepads()`); a short vibration fires on gold rings (14 ms) and hits (60 ms) on phones that support it.
- **Settings survive reloads** (`localStorage` key `alizes.v4.settings`, only the mute flag for now) next to the existing records.
- **Results card** now lists gold rings on their own row.

## What v4.2 adds — playable on low-end CPUs (N4020 class)

Measured in headless Chromium with CPU throttling (software raster), 1280 × 720 viewport:

| throttle | high (before) | **low tier (now)** |
|---|---|---|
| ×1 | 33 fps | **60 fps** |
| ×4 | 7.9 fps | **55.5 fps** |
| ×6 | 5.2 fps | **38.9 fps** (41.8 in live play auto) |

- **3 quality tiers + dynamic resolution.** The backing store is smaller than the CSS box and the browser upscales it: high 1280×720 (dpr ≤ 1.75), medium ~1000×562, low **640×360**. Lower tiers also skip the costly optional passes.
- **Auto controller on measured frame time** (EMA): after a 12-frame warm-up a device under ~42 fps drops a tier (two if under ~18 fps); a tier is only regained after 9 clean checks. The chosen tier is remembered in `localStorage`.
- **Low tier cuts:** no bloom buffer (no 'lighter' full-screen composite), no film grain ('overlay' full-screen), no speed streaks, baked vignette tile instead of a full-screen radial gradient, no sun halo/rays, no clouds, no aurora, fewer depth slices for walls/strata/ribs, no cast-shadow pass or cracks, 2 mesa layers, 3 floor plate columns, 8 contour lines, 10 outcrops, fewer ring ticks / no halo on far rings, gentler bank overscan (1.08 instead of 1.16).
- **Medium tier cuts:** lighter reductions (depth slices ×1.4, 3 mesa layers, fewer ring ticks far away, single-pass bloom, no grain, baked vignette).
- **Diagnostics:** `?perf=1` writes rolling per-section timings to `window.__perf`; `?quality=low|medium|high` forces a tier (disables auto); `?res=0.6` multiplies the internal resolution.

## Architecture

```
game/
  index.html          page, CSS, favicon, portrait hint
  src/
    main.js           loop, input, screen state machine, frame composition
    audio.js          procedural WebAudio engine + one-shots
    core/
      mathx.js        clamp, lerp, mulberry32, colour mixing
      levels.js       4 level definitions (canyon, salt, night, city), pathAt(z), deterministic ring/hazard field
      scoring.js      points, combo, precision bonus, ranks, par, end-of-run bonus
      physics.js      step(state, input, dt, level, field) → { state, events }, autopilot
    gfx/
      draw.js         rounded rects, text, glows, tabular digits
      world.js        sky, sun, stars, aurora, mesas, canyon walls, city skyline & towers, floor, river, rings, hazards
      plane.js        the jet
      fx.js           bloom buffer, speed streaks, vignette, grain, popups, bursts
      hud.js          in-flight HUD
    ui/
      screens.js      title, select, pause, results
    hangar.js         v6.0: HANGAR overlay + Blob-URL iframe for the embedded games (single-file only)
hangar/               compiled single-file HTML of the 3 embedded games (skytail, drone-range, webgl-flight-simulator)
depot-temporaire/     full sources of the 6 flight projects copied from the depot-temporaire archive (+ README)
tests/                node --test tests/*.test.mjs (24 tests, no dependencies)
docs/FUSION.md        v5.0 ideas + v6.0 literal code merge, licences, measurements
tools/
  build-single.mjs    bundles game/src into the standalone ../game.html (ALIZÉS only)
  build-hangar.mjs    v6.0: build-single + injects hangar/*.html as #hangar-data → ../game.html (13.6 MB)
game.html             built single-file game (file:// friendly)
```

`gfx/quality.js` exports `Q.tier` (2 high / 1 medium / 0 low) read by the renderers; `main.js` owns the
tier list, the resolution table and the auto controller.

**Pure core.** `core/` holds no canvas and no clock: `step()` is a pure function returning a new state plus
events, the ring field is a deterministic function of `(level, seed, z)`. The same seed always produces the
same run, which is what the unit tests replay.

**Rendering order per frame:** sky → mesas → floor → canyon walls → river → hazards → rings (far to near)
→ contrails → jet → bloom composite → speed streaks → vignette → grain → hit/flash → popups → bursts → HUD → screen.

**Fallbacks.** `pointer` drag steers on touch/mouse, arrows/WASD/ZQSD on keyboard; adaptive quality drops bloom
grain and streaks after 90 slow frames; `localStorage` failures are swallowed (private mode just loses records).

## Testing

```bash
npm test             # 24 tests: levels, field determinism, physics, collision, precision bonus, scoring
# (= node --test tests/*.test.mjs — keep the path: depot-temporaire/ holds other projects' tests)
```

Verified in Chromium 1280 × 720 (Playwright, headless): title → select → play, keyboard steering and boost,
pointer drag, pause/resume, end screen, next level, back to title — no page error.
Frame rate measured in software-rendered headless Chromium: 37 fps (hardware GPU not measured here).

Reference autopilot run per level (deterministic, `node` script):

| level | duration | rings | precision | score + chain bonus | total | par |
|---|---|---|---|---|---|---|
| Canyon of Rings | 83.0 s | 61 | 21 040 | 63 120 + 5 795 | **68 915** | 37 000 |
| Salt Mirror | 78.4 s | 85 | 35 520 | 106 640 + 8 075 | **114 715** | 62 000 |
| Night Descent | 87.6 s | 128 | 54 647 | 164 367 + 12 160 | **176 527** | 95 000 |
| Mega City | 92.2 s | 162 | 71 273 | 214 913 + 15 390 | **230 303** | 124 000 |

## Play

```bash
# the fastest way: double-click game.html (or drag it into a browser) — no server needed
node tools/build-hangar.mjs   # rebuild game.html WITH the hangar (v6.0, 13.6 MB) after editing game/src/
node tools/build-single.mjs   # rebuild the light ALIZÉS-only game.html (no hangar)

node serve.ts        # http://localhost:8080  for the modular version (ES modules need http://)
```

**Arrows / WASD / ZQSD** or **pointer drag**: steer · **Shift / Space**: boost · **Ctrl / X**: brake ·
**Enter / Space**: confirm · **Esc**: pause · **R**: restart · **V**: camera (chase / long shot / cockpit) · **H**: hangar (game.html only) · **Q** (menus): back · **M**: mute · **F**: fullscreen.

## Screenshots (`shots.json` → Chromium 1280 × 720, frozen states)

| # | state | what it shows |
|---|---|---|
| 1 | `?shot=title` | Title over the canyon, live demo flight |
| 2 | `?shot=play` | Chase view, Canyon of Rings, full HUD |
| 3 | `?shot=ring&level=3` | Threading a ring in Mega City |
| 4 | `?shot=end&level=3` | Results card, rank S, 230 303, with the precision-bonus row |

All four are real renders of `game/index.html` (no mock-ups). Other frozen states: `?shot=select`,
`?shot=bank`, `?shot=play&level=0..3`, `?shot=ring&level=0..3`, `?shot=end&level=0..3`, `&view=1|2`.

## Build dossier

`node main.ts` (Node 22+), outside the grader:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — copies `game/` and the four screenshots and writes `out/dossier.json`.

## Badges

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/thierryzhou973-hue/alizes-canyon-rings-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/thierryzhou973-hue/alizes-canyon-rings-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)