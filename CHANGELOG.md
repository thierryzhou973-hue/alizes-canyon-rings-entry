# ALIZÉS — changelog

## v6.0 — 2026-12-20 · la vraie fusion : le code compilé de 3 jeux dans `game.html` (HANGAR)

« quand je dis fusionne c'est vraiment mettre tout le code ensemble ». La v5.0 ne reprenait que
des idées ; la v6.0 embarque le code réel des projets navigables de `depot-temporaire`.

- **HANGAR** (`game/src/hangar.js`, 14ᵉ module) : bouton `⌂ HANGAR · 3 JEUX` + touche **H** sur
  titre/sélection, **Échap** ferme ; cartes → iframe plein écran (Blob URL) + bouton `◀ ALIZÉS`.
- **3 jeux réels embarqués** (code tiers inchangé, compilé tel quel, three.js inclus) :
  Skytail (10 749 645 o, three 0.185 + troika, assets en data URIs) · Drone Range (2 210 421 o,
  React + three, build:single) · Flight Simulator (490 887 o, esbuild + three 0.160 local).
  Total 13 450 953 o ; **`game.html` = 13 681 221 o** (v5.0 : 140 570).
- **Données inertes** : JSON dans `<script type="application/json" id="hangar-data">` (parsé
  seulement à l'ouverture). Boot mesuré headless logiciel : 2,12–2,30 s avec hangar contre
  0,40–0,47 s sans.
- **Iframe = Blob URL, `allow` seulement en http(s)** : mesuré sur `file://`, `srcdoc` ou
  `allow="gamepad"` bloquent `navigator.getGamepads()` dans la frame (Skytail mourait) ; Blob
  sans `allow` passe.
- **Sources des 6 projets copiées** dans `depot-temporaire/` (38 Mo ; écartés : docs/, assets
  50 Mo de khymera, website/, node_modules, dist). Non embarqués car non navigables :
  valleyflight (binaire MIPS 1999 sans source), khymera-engine (C++17 Vulkan), vfpv (Godot 4).
- `tools/build-hangar.mjs` (build single + injection) ; `package.json` (`npm test` =
  `node --test tests/*.test.mjs` → 24/24 ; sans le chemin, node ramassait les tests des projets).
- Vérifié `file://` : hangar 3 cartes, Skytail 3D (`60 FPS`, gamepads ok), Drone Range, Flight
  Simulator (« Start Flying! » → HUD), retour `◀ ALIZÉS`, partie ALIZÉS jouable derrière, zéro
  `pageerror`. Dossier make.fun : texte 146 318 B / 163 840 ✓, 4 captures ✓.
- **Licences** : drone-range est AGPL-3.0 → `game.html` combiné sous AGPL-3.0 (source = ce dépôt) ;
  ALIZÉS seul reste MIT ; skytail et khymera MIT ; valleyflight, vfpv, webgl sans licence déclarée.

## v5.0 — 2026-12-20 · fusion avec les 6 jeux de vol de `depot-temporaire`

« prend les fichiers dans le dépôt temporaire puis fusionne avec notre jeu ». Archive
`Jeux-de-vol-6-projets.zip` (release `jeux-de-vol`, 82 352 945 octets) : `valleyflight`,
`khymera-engine`, `skytail`, `drone-range`, `vfpv`, `webgl-flight-simulator`. **Aucun code tiers
copié** — idées ré-implémentées dans notre moteur, crédits dans `docs/FUSION.md`.

- **Niveau 4 — Mega City** (`levels.js`, `world.js`) : `theme: 'city'`, 100 s, croisière 54,
  graine 4404, crépuscule néon, `noRiver`, sans rivière ; `drawSkyline` + `drawCityWalls` (tours
  sur grille de 15 unités, fenêtres et enseignes selon `Q.tier`, balises en palier haut).
- **Bonus de précision** (idée Valley Flight 2000) : `precisionBonus(base, ratio) =
  round(base × 0,5 × clamp(1 − ratio/0,9, 0, 1))`, `ratio = d / (r × 0,90)`. Centre = **+50 %**
  du score de base de l'anneau. `state.precision` cumulé ; événement `thread` enrichi
  `{ points, precision, total, perfect }` (`perfect` si `ratio < 0,22`) ; popups `+total`,
  « PLEIN AXE » ; ligne « Bonus de précision » dans les résultats.
- **3 caméras — touche V** : 0 poursuite · 1 plan large (focale ×0,8) · 2 cockpit (focale ×1,22,
  sans avion ni traînée, verrière + tableau de bord + réticule sur l'axe). En vol et en pause ;
  `?view=1|2` pour les captures.
- **Écran de sélection à 4 cartes** : `selectLayout(w)` exporté, partagé avec le clic ; touches
  `1`–`4` ; campagne sur 4 descentes ; titre « Quatre descentes, une seule ligne de vol. »,
  pastille `V caméra`, pied de page v5.0.
- **Par recalibrés** : `PAR = [37000, 62000, 95000, 124000]`.
- **Calibrage autopilote** : canyon 68 915 (61 anneaux) · salt 114 715 (85) · night 176 527 (128)
  · city 230 303 (162), zéro frôle/raté/roche.
- **Mesures Mega City** (`game.html`, `file://`, Chromium headless logiciel 1280×720, palier bas
  auto) : ×1 60,3 fps · ×4 48,8 fps · ×6 33,0 fps.
- **Tests** : 24/24 (`node --test`) ; `game.html` reconstruit (13 modules, 140 570 octets) et
  vérifié sur `file://` : titre → sélection → Mega City → V ×3 → pause → résultats, zéro erreur.
- Captures 3 et 4 refaites sur Mega City ; dossier make.fun OK (texte 137 881 B ≤ 163 840, 4 captures ≤ 140 168 B).

## v4.2 — 2026-12-19 · performances CPU faible (N4020)

« sa lag beaucoup sur n4020 » → profilé puis optimisé le raster canvas (le coût JS n'était que 3 ms).

- **3 paliers de qualité + résolution dynamique** (`gfx/quality.js`, `main.js`) : haut 1280×720,
  moyen 1024×576 (0,78×), bas **640×360** (0,5×), le canvas CSS étirant le tampon interne.
- **Contrôleur auto** sur temps de frame mesuré (EMA, 12 frames de chauffe) : < ~42 fps → −1 palier
  (−2 si < ~18 fps), remontée après 9 contrôles propres ; palier mémorisé (`alizes.v4.settings`).
- **Coupes palier bas** : pas de bloom (composite plein écran), pas de grain 'overlay', pas de
  streaks, vignette pré-cuite en tuile 160×90, pas de halo/rayons de soleil, pas de nuages, pas
  d'aurore, tranches de profondeur ×2,1, bandes de strates ×2, nervures espacées, pas d'ombre
  portée ni fissures, 2 couches de mesas, 3 colonnes de plaques, 8 contours, 10 affleurements,
  anneaux lointains à 6 feux, overscan de roulis 1,08 (inclinaison 0,055).
- **Palier moyen** : tranches ×1,4, 3 mesas, bloom 1 passe, pas de grain, moins de feux lointains.
- **Diagnostics** : `?perf=1` (`window.__perf`), `?quality=low|medium|high`, `?res=0.6`.
- **Mesures** (Chromium headless logiciel, 1280×720, bridage CPU) : ×1 haut 33,1 → bas 60,2 fps ;
  ×4 7,9 → 55,5 fps ; ×6 5,2 → 38,9 fps (41,8 en jeu auto). Fichier unique `file://` : bridé ×6
  → 44,8 fps en palier bas.
- Tests 22/22 ; diff visuelle haute qualité ≈ 1,3/255 ; dossier make.fun texte 129 319 B ≤ 163 840.

## v4.1 — 2026-12-19

« Encore meilleur » + « je veux sa marche dans un fichier game.html ».

- **Fichier unique `game.html`** (122 465 octets) : `tools/build-single.mjs` assemble les
  12 modules ES en un registre maison (`__defs` / `__require`, portée par module), script
  classique inliné dans le HTML. S'ouvre en double-clic (`file://`), sans serveur ni CORS.
  Vérifié en Chromium headless sur `file://` : titre → sélection → vol → pilotage → résultats,
  zéro erreur console, zéro `pageerror`.
- **Horizon qui roule** : le monde (ciel, sol, parois, brume, bloom, traînées) pivote contre le
  roulis (`-roll × 0,13`) avec léger zoom (1,16) ; fonds dessinés en overscan pour ne jamais
  découvrir de bord noir. Capture gelée `?shot=bank`.
- **Coup de FOV au boost** : la focale s'allonge (`+11,5 %` en boost, `+5,5 %` au-delà de la
  vitesse de croisière), lissée — la vitesse se sent.
- **Manette** : stick gauche pour piloter, RT/A boost, LT/X frein, Start pause
  (`navigator.getGamepads()`, mapping standard).
- **Retour haptique** : vibration 14 ms sur anneau d'or, 60 ms sur impact roche.
- **Réglages persistants** : `localStorage` `alizes.v4.settings` (sourdine ; M enregistre).
- **Carte de résultats** : ligne « Anneaux d'or » ajoutée.
- Tests : 22/22 (`node --test`). Dossier make.fun : texte 123 666 B ≤ 163 840, 4 captures
  régénérées (97,6 / 99,9 / 113,2 / 54,5 Ko).

## v4.0 — 2026-12-19

Refonte complète (« refonte complète, jeu AAA ») : le jeu quitte le canvas 2D plat pour une
projection perspective maison, en modules ES. Toujours zéro dépendance, zéro requête réseau,
zéro fichier d'asset.

### Moteur & architecture

- **12 modules ES** sous `game/src/` : `core/` pur et testé (`mathx`, `levels`, `scoring`,
  `physics`), `gfx/` (`draw`, `world`, `plane`, `fx`, `hud`), `ui/screens`, `audio`, `main`.
- **Projection perspective** (`FOCAL 900`) : parois de canyon construites en quads monde
  (strates, nervures d'érosion, ombre portée sous la crête, fissures), brume par segment,
  sol en plaques + courbes de niveau qui défilent, rivière en tronçons avec fondu avant/arrière
  et reflets plats, reliefs lointains en 4 couches parallaxe.
- **`step()` pur** : fonction pure état + entrée + dt → `{ state, events }`, 120 Hz max, sous-pas
  jusqu'à 5 par frame ; terrain d'anneaux déterministe en `(niveau, graine, z)`.

### Jeu

- **3 niveaux** : Canyon of Rings (90 s), Salt Mirror (85 s), Night Descent (95 s, aurores,
  rivière bioluminescente, ciel constellé).
- **Parcours borné** : chaque niveau a une distance d'arrivée (`goal = timeLimit × cruise × 0,92`) ;
  la descente se termine à la ligne ou à l'expiration du chrono. Les anneaux rendent 1,45 s
  (or : 2,5 s) — mesuré : le pilote automatique termine avec 98 s / 146 s / 212 s restantes.
- **Score** : anneau 100, or 220, frôlement 30, multiplicateur de chaîne ×1 → ×8 (1 palier par
  3 anneaux), bonus de fin (anneaux propres, meilleure chaîne, pénalité roche), rang D→S contre
  un par par niveau (26 000 / 43 000 / 66 000), records en `localStorage`, campagne sur 3 niveaux.
- **Roche** : pics rocheux hors de la trajectoire juste (jamais à moins de 2,6 unités du couloir),
  impact = −3,2 s, chaîne perdue, secousse, marque de dommage sur l'appareil.

### Rendu

- **Avion** en 60+ primitives : postcombustion à cœur chaud, ailes en flèche, volets défléchis par
  le roulis, entrées d'air, verrière avec reflet spéculaire, dérive, pétales de tuyère, feux de bord
  (rouge/vert + flash), traînée de vapeur au-delà de la vitesse de croisière, traces de dommage.
- **Anneaux** en tore perspective : contour sombre, corps bronze, paroi interne éclairée, 14 feux
  tournants (20 pour l'or), chevrons de guidage sur le prochain anneau, variante or.
- **Post-traitement** : bloom basse résolution (0,26) recomposé en additif avec passe décalée,
  traînées de vitesse, vignette, grain, flash d'impact, flash de franchissement.
- **Éclats** : anneau de choc + étincelles au franchissement (or = 26 éclats), au frôlement et au choc.

### HUD, menus, audio

- **HUD** : score + badge de multiplicateur, chrono (pulsation sous 10 s), anneaux / frôlés / ratés,
  cadran de vitesse, bande d'altitude, jauge de poussée + chaleur, progression du parcours, réticule.
- **Écrans** : titre (vol de démonstration en direct derrière le menu, choix du niveau ← →, records),
  sélection des 3 niveaux avec aperçus de palette, pause, résultats (rang, détail, record, campagne).
- **Audio procédural** WebAudio : deux scies + filtre passe-bas pour le moteur, bruit filtré pour le
  vent, one-shots anneau / or / frôlement / choc / poussée / UI / fanfare. Aucun fichier son.
- **Entrées** : flèches, WASD, ZQSD, glisser tactile/souris, Shift/Espace poussée, Ctrl/X frein,
  M muet, F plein écran ; indication « tourne ton téléphone » en portrait.

### Tests & vérifications

- **22 tests** `node --test` (niveaux, déterminisme du terrain, physique, collisions, score, rangs).
- **Parcours navigateur** vérifié (Chromium headless 1280 × 720) : titre → sélection → vol, pilotage
  clavier, poussée, glisser souris, pause/reprise, écran de résultats, niveau suivant, retour titre,
  aucune erreur de page.
- **Framerate** mesuré en Chromium headless logiciel : **37 fps** (GPU matériel non mesuré ici).
- **Runs de référence** (pilote automatique, déterministes) : 47 875 / 79 195 / 121 880 pts.
- **Captures** : `1-start.jpg`, `2-play.jpg`, `3-ring.jpg` (Night Descent), `4-end.jpg` ;
  `shots.json` mis à jour. `node main.ts` → `dossier.json` 642 405 octets, sources 116 877 o sur
  160 Ko autorisés. Aucun appel réseau dans `game/` (seule occurrence de `http` : le namespace XML
  du favicon SVG encodé en data URI).

## v3.5 — 2026-12-19

Refonte visuelle « max qualité » guidée par `docs/plan-flight-v2.md`.

- **Avion +28 %** : échelle 1.28 (envergure 748 px sur 1280), cocardes turquoise sur les ailes,
  rivets, chevron de nez, feux de bout d'aile, tourbillons de bout d'aile au-delà de 230 kt.
- **Anneau géant lumineux** : rayon monde 0,5 et projection 160 000 / d — un anneau à 700 m fait
  ~115 px de rayon et l'anneau franchi remplit l'écran. Tore bronze (corps sombre, bande allumée,
  arc spéculaire), halo radial, 16 feux tournants, chevrons entrants, plaque de distance
  (masquée si elle toucherait le bandeau HUD).
- **HUD lisible à 25 %** : blocs ALT / SPD / HDG 300 × 112, chiffres 66 px, bandeau score à
  largeur automatique en 32 px (`SCORE 4200 · RINGS 4 · 63 s`) — plus aucun texte coupé.
  Vérifié sur une réduction 320 × 180.
- **Contraste canyon / rivière / sel** : 7 strates de canyon avec liseré lumineux, plaques de sel
  crème quasi blanches avec fissures, rivière en 3 passes (contour sombre, corps turquoise, cœur
  pâle, reflets animés, étincelles), 46 étoiles, halo solaire.
- **Jeu** : flash `+1000 RING!`, secousses à la sortie d'anneau, blips WebAudio (aucun fichier),
  pilotage tactile, plaque de distance qui ne chevauche jamais le HUD, écrans titre / fin sans HUD.
- **Captures** : 4 états gelés (`?shot=start|play|ring|end&seed=1`) dans `screenshots/`, régénérables
  depuis `shots.json`. `node main.ts` construit `dossier.json` (4 captures ≤ 256 Kio chacune).

## v3 — 2026-12-19

- Jeu de vol statique hors-ligne : vue poursuite, canyon rouge, anneaux bronze, rivière turquoise,
  HUD ALT/SPD/HDG, panneau d'instruments, 3 captures.