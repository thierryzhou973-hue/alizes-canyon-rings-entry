# ALIZÉS — changelog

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