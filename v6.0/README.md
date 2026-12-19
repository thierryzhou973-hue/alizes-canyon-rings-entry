# ALIZÉS · Canyon of Rings — v6.0 FLUX

Jeu d'arcade de vol dans un canyon — **un seul fichier HTML, 100 % hors-ligne**.
Double-clique sur `ALIZÉS · Canyon of Rings — Cinematic.html` pour jouer (aucune installation, aucun serveur).

## Contrôles

| Action | Clavier | Souris / Tactile |
|---|---|---|
| Piloter (direction) | Flèches ← ↑ ↓ → | Glisser / maintenir |
| Boost (poussée) | **MAJ** ou **ESPACE** | Barre de poussée (bas écran) |
| Pause | **ÉCHAP** | — |
| Choisir un niveau | ← → (écran titre) | Cartes de niveau |
| Lancer / confirmer | **ENTRÉE** ou **ESPACE** | Clic / tap |
| Basculer Descente ⇄ Marathon | **TAB** | Pilule « MODE » |
| Choisir la traînée | **T** | — |
| Caméra (3 vues) | **V** | — |
| Son on/off | **M** | — |
| Plein écran | **F** | — |
| Hangar (3 jeux) | **H** | Bouton « HANGAR » |
| Recommencer / quitter | **R** / **Q** | — |

## Modes de jeu
- **Descente** : 5 canyons (Canyon of Rings, Salt Mirror, Night Descent, Mega City, Storm Ridge), score, combos, médailles.
- **Marathon** : descente infinie par paliers de 1 000 m (+30 s par palier), records séparés.

## Progression (la boucle « encore une course »)
- **XP & rangs** : chaque course rapporte de l'XP (score, records, paliers, défis) ; le rang de pilote débloque des **traînées cosmétiques** (touche T).
- **Records en direct** : ton meilleur score s'affiche pendant la course avec ton avance en temps réel.
- **Défis du jour** : 3 défis quotidiens + **série de jours** (bonus d'XP).
- **Médailles** : 9 badges persistés, rangs S, jalons de combo ×10/×25/×50/×100.
- **Coaching** : les 3 premiers vols guident les nouveaux pilotes.

## Techniques
- Moteur canvas 2D + WebGL (ciel/post-fx/glow), shaders GLSL validés, 60 FPS cibles.
- Qualité adaptative (DRS), tiers bas pour machines modestes (`?quality=low&res=0.5`).
- Aucune requête réseau, aucune dépendance externe ; progression sauvegardée localement.

## QA
- Rapport visuel : `qa/RAPPORT-QA-VISUEL.md` (captures avant/après, verdict).
- Harnais : `qa/harness.mjs` · captures : `qa/shot.mjs` · GLSL : `qa/glsl_lint.mjs`.
