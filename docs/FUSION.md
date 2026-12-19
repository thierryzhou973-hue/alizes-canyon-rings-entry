# Fusion v5.0 — les six jeux de vol de `depot-temporaire`

Source : dépôt privé `thierryzhou973-hue/depot-temporaire`, release **`jeux-de-vol`** « Jeux de vol — 6 projets »,
archive `Jeux-de-vol-6-projets.zip` (82 352 945 octets). Le dépôt lui-même ne contient qu'un README :
« Archive des jeux de vol disponible dans les releases. »

**Règle de la fusion : aucun code tiers n'a été copié.** Chaque idée retenue a été ré-implémentée dans le
moteur d'ALIZÉS (canvas 2D, 13 modules ES, zéro dépendance) avec ses propres dessins, sa propre physique et
ses propres tests. Les projets sources ne sont donc pas embarqués, et les licences (dont AGPL-3.0) ne
s'appliquent pas à notre code — l'attribution ci-dessous est une reconnaissance d'idées.

## Ce que contenait l'archive

| projet | techno | licence | ce qu'il contient | repris dans ALIZÉS v5.0 |
|---|---|---|---|---|
| `valleyflight` | SGI, 1999, binaire + ressources, **pas de code source** | aucune licence déclarée | anneaux, **plus petit = plus de points**, 3 points de vue (poursuite / long-shot / pilote), chrono, vitesse | **oui** : bonus de précision, 3 caméras avec cockpit (V) |
| `khymera-engine` | C++17, Vulkan | MIT | moteur spatial ; `games/flying_demo/` ; patch « Flying: Canyon and Mega City maps » (gorge + ville de tours sur grille 100 m, avenues, sky bridges, pilotes CPU) | **oui** : thème `city` et niveau **Mega City** |
| `skytail` | TypeScript, three.js | MIT | monde infini en anneau, étoiles à collecter (énergie en drain continu, ±), cycle jour/nuit, barrell roll | non (idées notées : énergie, cycle jour/nuit) |
| `drone-range` | TypeScript, three.js, React | **AGPL-3.0** | drones décrits en JSON (masse, poussée, traînée, batterie), 7 missions, radar / LiDAR | non (aucun code, aucune dépendance) |
| `vfpv` | Godot 4 | non déclarée | FPV, parcours Terrain / City / Canyon / Tube / Fuji / Miyajima / Golden Gate / Tower Bridge, inclinaison Android | non |
| `webgl-flight-simulator` | JavaScript, three.js | non déclarée | anneaux, obstacles, points de vie, chrono, pointeur | non |
| `valleyflight` (rappel) | voir ci-dessus | | | |

L'archive elle-même indique : *Valley Flight 2000 sans code source (binaire SGI + ressources)* ; aucun projet
n'a été installé ni exécuté, seule la lecture des sources a servi.

## Ce qui a été implémenté

### 1. Niveau 4 — Mega City (`core/levels.js`, `gfx/world.js`)

- `id: 'city'`, `number: 4`, `seed: 4404`, `timeLimit: 100 s`, `cruise: 54`, `difficulty: 1.65`,
  `theme: 'city'`, `noRiver: true`, crépuscule néon, `stars: 1.25`, `goldChance: 0.13`, `speedSense: 1.35`,
  sous-titre « Néon sur l'avenue au crépuscule ».
- Nouveau rendu `drawSkyline` + `drawCityWalls` : tours sur deux rangées, façades en slot de 15 unités
  (`CITY_SLOT`), fenêtres allumées et enseignes selon le palier qualité (`Q.tier`), balises de sommet en
  palier haut. La rivière est supprimée (`noRiver`).
- Boucle de jeu : l'écran de sélection passe à 4 cartes (`selectLayout(w)` exporté, partagé avec le
  hit-test du clic dans `main.js`), flèches et touches `1`–`4`, campagne sur 4 descentes.

### 2. Bonus de précision (`core/scoring.js`, `core/physics.js`)

Idée Valley Flight : passer au centre paie plus que raser le bord.

```
precisionBonus(base, ratio) = Math.round(base * 0.5 * clamp(1 - ratio / 0.9, 0, 1))
ratio = distance_au_centre / (rayon * 0.90)
```

- Un thread au centre exact ajoute **+50 %** du score de base de l'anneau ; au bord du trou, presque rien.
- `state.precision` cumule le bonus ; chaque événement `thread` porte `{ points, precision, total, perfect }`
  (`points` reste la base, `total = points + precision`, `perfect` si `ratio < 0.22`).
- Popups : `+total` au lieu de `+points`, « ANNEAU D'OR », et « PLEIN AXE » pour un thread parfait.
- Écran de résultats : ligne « Bonus de précision ».

### 3. Trois caméras — touche V (`main.js`)

| vue | focale | avion | usage |
|---|---|---|---|
| 0 poursuite | ×1 | traînée, HUD normal | défaut |
| 1 plan large | ×0,8 | plus petit, plus haut dans le cadre | contempler le décor |
| 2 cockpit | ×1,22 | pas d'avion, pas de traînée | verrière + réticule sur l'axe de vol, tableau de bord |

Le cycle se fait en vol ou en pause (`cycleView()`), un popup affiche le nom de la vue ; la pause liste la
ligne `V caméra : …`. `?view=1|2` force la vue pour les captures.

### 4. Par recalibrés (`core/scoring.js`)

`PAR = [37000, 62000, 95000, 124000]` — environ 54 % du score de l'autopilote sur chaque niveau.

## Calibrage autopilote (déterministe, 120 Hz)

| niveau | durée | anneaux | or | précision | score + bonus chaîne | total | par |
|---|---|---|---|---|---|---|---|
| Canyon of Rings | 83,0 s | 61 | 3 | 21 040 | 63 120 + 5 795 | **68 915** | 37 000 |
| Salt Mirror | 78,4 s | 85 | 15 | 35 520 | 106 640 + 8 075 | **114 715** | 62 000 |
| Night Descent | 87,6 s | 128 | 18 | 54 647 | 164 367 + 12 160 | **176 527** | 95 000 |
| Mega City | 92,2 s | 162 | 24 | 71 273 | 214 913 + 15 390 | **230 303** | 124 000 |

Aucun frôlement, aucun raté, aucune roche dans les quatre cas.

## Performances mesurées (Chromium headless logiciel, 1280 × 720, `game.html` en `file://`, Mega City, palier bas auto)

| bridage CPU | fps |
|---|---|
| ×1 | 60,3 |
| ×4 | 48,8 |
| ×6 | 33,0 |

Mega City est le niveau le plus lourd (tours + façades + fenêtres) ; Canyon tient 44,8 fps à ×6 (v4.2).

## Vérification

- `node --test` : **24/24** (dont 4 niveaux + test du bonus de précision : centre = +50, bord < centre, hors trou = 0).
- `game.html` sur `file://` : titre → sélection (3 × →) → Mega City → V (poursuite → plan large → cockpit) →
  pause (ligne V) → reprise → fin → résultats, zéro erreur console ni `pageerror`.
- Captures : `screenshots/3-ring.jpg` et `4-end.jpg` montrent Mega City.


## v6.0 — la fusion littérale : le code compilé dans `game.html`

« quand je dis fusionne c'est vraiment mettre tout le code ensemble ». La v5.0 n'avait repris que des
idées ; la v6.0 embarque **le code réel des projets navigables** et copie les 6 projets dans le dépôt.

### Ce qui est réellement fusionné (code tiers inchangé, compilé tel quel)

| jeu | source | build | embarqué | taille |
|---|---|---|---|---|
| Skytail | `depot-temporaire/skytail` (TypeScript, three.js 0.185 + troika-three-text) | `vite build --config vite.single.config.ts` (assets inlinés en data URIs) puis JS inliné | `hangar/skytail.html` | 10 749 645 o |
| Drone Range | `depot-temporaire/drone-range` (React + three.js) | `npm run build:single` (vite-plugin-singlefile) | `hangar/drone-range.html` | 2 210 421 o |
| Flight Simulator | `depot-temporaire/webgl-flight-simulator` (JS, three.js 0.160) | esbuild IIFE minifié (three local au lieu du CDN unpkg) | `hangar/webgl-flight-simulator.html` | 490 887 o |

Total embarqué : 13 450 953 octets (13,05 Mo). **`game.html` v6.0 : 13 681 221 octets** (contre
140 570 pour la v5.0). Le fichier ALIZÉS seul (modulaire `game/index.html`) reste à 149 000 octets
de script et ne contient aucun code tiers.

### Comment c'est câblé

- `game/src/hangar.js` (nouveau, 14ᵉ module) : bouton `⌂ HANGAR · 3 JEUX` en bas à droite sur les
  écrans titre/sélection, touche **H** pour ouvrir, **Échap** pour fermer, cartes → iframe plein
  écran + bouton `◀ ALIZÉS`.
- Les 3 HTML compilés sont stockés par `tools/build-hangar.mjs` dans
  `<script type="application/json" id="hangar-data">…</script>` (JSON inerte, `<` échappé en
  `\u003c`), **jamais exécuté au démarrage** : `JSON.parse` seulement à l'ouverture du hangar.
  En version modulaire la balise n'existe pas → aucun bouton, comportement v5.0 inchangé.
- L'iframe est alimentée par un **Blob URL** (`URL.createObjectURL(new Blob([html], {type:'text/html'}))`),
  pas `srcdoc`. Mesures : en `file://`, une iframe `srcdoc` + `allow="gamepad"` fait échouer
  `navigator.getGamepads()` dans la frame (Skytail se tuait au démarrage) ; sans attribut `allow`,
  ou en Blob URL, ou en `http://`, `getGamepads()` répond. L'attribut `allow="gamepad; fullscreen; autoplay"`
  n'est donc posé qu'en `http(s)`.
- Reconstruire : `node tools/build-hangar.mjs` (= `build-single.mjs` + injection du JSON).

### Fusible non navigable (copié, pas exécuté)

| projet | pourquoi ce n'est pas dans `game.html` |
|---|---|
| `valleyflight` | binaire ELF 32 bits MIPS (SGI IRIX, 1999), 830 576 octets, **aucun code source** dans l'archive |
| `khymera-engine` | C++17 + Vulkan (494 `.cpp`, 368 `.h`, 72 Mo) : impossible dans une page web sans réécriture complète |
| `vfpv` | projet Godot 4 (19 scripts GDScript, 3 scènes `.tscn`) : tourne dans Godot, pas dans un onglet sans un export wasm du moteur |

Leurs sources sont dans `depot-temporaire/` (voir `depot-temporaire/README.md` pour ce qui a été
écarté : `docs/`, `assets/` 50 Mo de khymera, `website/`).

### Mesures (Chromium headless logiciel, 1280 × 720, `file://`)

| | sans hangar (`build-single`) | avec hangar (v6.0) |
|---|---|---|
| démarrage jusqu'à l'écran titre | 0,40–0,47 s | 2,12–2,30 s |

- Hangar ouvert par H : 3 cartes ; chaque jeu se charge dans sa frame, bouton `◀ ALIZÉS` revient au
  hangar, Échap ferme ; ALIZÉS reste jouable derrière (titre → sélection → vol) ; zéro `pageerror`.
- Skytail : écran titre 3D + compteur `60 FPS` dans la frame ; `navigator.getGamepads()` → `ok 4`.
- Flight Simulator : modale « How to Play » → « Start Flying! » → HUD chrono 120 / HP.
- Drone Range : sélecteur de drones/terrains/missions + aperçu 3D.
- `npm test` : 24/24 (les tests des projets copiés, notamment AGPL et TypeScript, ne sont pas
  lancés : `node --test tests/*.test.mjs`).
- Dossier make.fun : texte 146 318 B / 163 840 ✓ (le hangar n'est pas dans `game/`), 4 captures ✓.

### Licences

L'archive mélange les régimes : skytail MIT, khymera MIT, **drone-range AGPL-3.0**, valleyflight /
vfpv / webgl-flight-simulator sans licence déclarée. En embarquant drone-range, `game.html` devient
une œuvre combinée soumise à l'AGPL-3.0 (source disponible dans ce dépôt). Le reste d'ALIZÉS reste MIT.
