# depot-temporaire — les 6 projets de jeux de vol (sources copiées)

Provenance : archive **`Jeux-de-vol-6-projets.zip`** (82 352 945 octets), release `jeux-de-vol`
« Jeux de vol — 6 projets » du dépôt privé `thierryzhou973-hue/depot-temporaire`.
Copiée dans ce dépôt le 2026-12-20 pour la **v6.0 « fusion »** d'ALIZÉS : le code de chaque projet
est ici, et le code compilé des projets web navigables est embarqué dans `game.html` (dossier
`hangar/`, voir `docs/FUSION.md`).

## Ce qui est là, et ce qui a été écarté

| projet | dossier | licence | dans `game.html` ? | copié | écarté |
|---|---|---|---|---|---|
| skytail | `skytail/` | MIT (voir `LICENSE`, `LICENSE.fonts`, `LICENSE.third-party`) | **oui** → `hangar/skytail.html` | `src/`, `web/` (dont `vite.single.config.ts` ajouté), `icons/`, `test/`, configs, licences | `docs/` (24 Mo de captures), `node_modules`, `dist*` |
| drone-range | `drone-range/` | **AGPL-3.0** (`LICENSE`) | **oui** → `hangar/drone-range.html` | `drone-range/` (app), `examples/`, `scripts/`, `tests/`, configs, licence | `docs/` (captures), `node_modules`, `dist*` |
| webgl-flight-simulator | `webgl-flight-simulator/` | aucune licence déclarée | **oui** → `hangar/webgl-flight-simulator.html` | tout (`index.html`, `js/`, `style.css`, favicons) | — |
| vfpv | `vfpv/` | aucune licence déclarée | non | `project.godot`, `scenes/`, `scripts/`, `shaders/`, `music/`, configs | `docs/` |
| khymera-engine | `khymera-engine/` | MIT (`LICENSE`, `LICENSES/`) | non | `engine/`, `games/`, `external/`, `shaders/`, `tests/`, `tools/`, … | `assets/` (50 Mo binaires), `docs/`, `website/` |
| valleyflight | `valleyflight/` | aucune licence déclarée | non | tout (binaire ELF MIPS SGI + `digits/`, `*.ppm`, `*.jpg`) | — (pas de code source) |

`node_modules`, `dist`, `dist-single` et `.git` ne sont jamais copiés. Les éléments écartés
restent dans l'archive d'origine (release `jeux-de-vol` de `depot-temporaire`).

## Comment les fichiers `hangar/*.html` ont été produits

- **skytail** (`hangar/skytail.html`, 10 749 645 octets) :
  `cd skytail/web && npm ci && npx vite build --config vite.single.config.ts`
  (`vite.single.config.ts` = config d'origine + `base: './'`, `assetsInlineLimit: 100000000`,
  `cssCodeSplit: false` → three 0.185 + troika-three-text + mp3/woff en data URIs, JS 10,7 Mo),
  puis le JS de `dist-single/assets/index-*.js` est inliné dans `index.html` (`<script type="module">`).
- **drone-range** (`hangar/drone-range.html`, 2 210 421 octets) :
  `cd drone-range/drone-range && npm ci && npm run build:single` (vite-plugin-singlefile, sortie
  `dist-single/index.html`, copiée telle quelle).
- **webgl-flight-simulator** (`hangar/webgl-flight-simulator.html`, 490 887 octets) :
  `npm i three@0.160.0 esbuild && esbuild js/main.js --bundle --format=iife --minify`
  (three.js 0.160 inclus, l'import CDN unpkg est remplacé par le paquet local), puis CSS + bundle
  inlinés dans le HTML (l'importmap CDN disparaît).

## Licences — à savoir

- `game.html` v6.0 embarque le code compilé de **drone-range (AGPL-3.0)**. Une œuvre combinée qui
  inclut de l'AGPL doit être distribuée sous AGPL-3.0 : c'est le cas de `game.html` dans son
  ensemble. Le code source correspondant est ce dépôt (`game/src`, `hangar/drone-range.html`,
  `depot-temporaire/drone-range`). ALIZÉS seul (sans le hangar), skytail et khymera-engine restent
  sous MIT.
- `webgl-flight-simulator`, `vfpv` et `valleyflight` ne déclarent aucune licence dans leur archive.
- Le fichier `game/index.html` (ALIZÉS modulaire) ne contient aucun code tiers.