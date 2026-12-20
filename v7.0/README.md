# ALIZÉS v7.0 — Campagne Ray-Traced

Jeu de vol 3D original, écrit from scratch en JavaScript moderne : une campagne
de quatre secteurs jouable hors-ligne dans un navigateur de bureau, rendu
**hybride** — WebGL2 haut de gamme (ombres PCF, MRT, reflets SSR ray-marchés,
bloom, ACES, ciel LUT) + passe **WebGPU ray tracing** (BVH + anneaux
analytiques) quand le navigateur le supporte, avec repli automatique.

## Livrable

- **`alizes.html`** (build unique, ~190 Ko, 100 % hors-ligne) — le jeu.
- **`src/`** — projet modulaire ES (aucune dépendance, aucun asset externe).

## Commandes

```bash
npm test          # 46 tests unitaires (core/ + bvh) — node --test
npm run build     # bundler maison → alizes.html
npm run serve     # http://localhost:8720 (prévisualisation)
```

## Contrôles

| Action | Touches |
| --- | --- |
| Voler | ← → ↑ ↓ / ZQSD / WASD, souris (maintenir), manette |
| Boost / Frein | Maj ou Espace / Ctrl ou X |
| Tonneau (bonus) | B |
| Vue (poursuite / large / cockpit) | V |
| Pause | Échap |
| Son / Plein écran | M / F |
| Lancer la campagne | Espace (titre) ; practice : touches 1–4 |

## Hooks URL (QA & debug)

- `?shot=title|play|bank|ring|end|transition|finale` — fige une scène datée
  (QA : `node ../v6.0/qa/shot.mjs <html> '?shot=…' out.png 3500` ).
- `?rt=off` — force le repli SSR ; sinon tentative WebGPU (statut :
  `window.__alizesRT()`).
- `?quality=low|medium|high` — tier forcé (sinon auto-adaptatif ~60/30/20 ms).
- `?res=0.5` — facteur de résolution interne.
- État live : `window.__alizes` (écran, niveau, campagne, scores).

## Architecture

```
src/core/   mathx · scoring · levels · physics · campaign   ← pur, testé (46)
src/gfx/    glutil · mesh · shaders · renderer · rt · bvh   ← WebGL2 + WebGPU
src/        audio · ui · main                              ← boucle, HUD, écrans
tools/      build.mjs (bundler) · serve.mjs
tests/      *.test.mjs (node --test)
qa/         diag.mjs (état par shot) + captures
```

- **Campagne unique** : 4 secteurs enchaînés (Canyon 15 anneaux → Salt Mirror
  8 énergies → Night Descent 6 portes → Mega City 10 plein axe), objectif de
  secteur (+6 000), transition avec coque +1, classement final sur PAR 318 000.
- **BVH** : reconstruit par fenêtre glissante sur la scène statique (murs, sol,
  rivière) ; anneaux/étoiles/portes en sphères analytiques côté RT.
- **Boucle** : pas fixe 1/120 s, caméra 3 vues, quality auto, audio synthétisé
  (WebAudio, aucun asset externe).
- **HUD** : score, chrono, combo, anneaux/énergies/portes, coque, objectif,
  jauge de vitesse, **ALT** (altitude) et **HDG** (cap), radar, barre de
  parcours.
