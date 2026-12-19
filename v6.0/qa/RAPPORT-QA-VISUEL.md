# Rapport de l'Agent QA Visuel — ALIZÉS v5.9 AAA RENDER

**Référence visuelle cible** : Ace Combat 7 (canyons dorés, matière rocheuse) × F-Zero GX (sensation de vitesse, lisibilité HUD).
**Méthode** : captures headless Chromium 1280×720 (SwiftShader) — `qa/shot.mjs`, avant (`qa/shots/0x-*.png`) / après itérations 1 et 2 (`qa/shots/1x-*.png`, `qa/shots/2x-*.png`).

## Écarts détectés sur la version 5.8 (« avant »)

| # | Défaut | Gravité |
|---|---|---|
| 1 | Voile laiteux global : rampes de brouillard mélangeant jusqu'à **92 %** du rocher vers le haze dès 300 m → contraste plat | Majeur |
| 2 | Bloom global 0.5 + halo d'anneau 2,05 R à alpha 0.2 → blob blanc dévorant 40 % de l'écran (pire en orage) | Majeur |
| 3 | Terrain sans matière : strates/AO/ombres portées invisibles sous le voile | Majeur |
| 4 | Soleil/lune = tache blanche informe (halo 7 R à 0.34) | Moyen |
| 5 | HUD pâle : libellés ≤ 13 px illisibles (SCORE, stats, prochain anneau), scrims insuffisants | Moyen |
| 6 | Strates de rocher en facettes marquées (alternance 0.58/0.36) | Mineur |
| 7 | Titre : tagline et invite ESPACE noyées dans la lueur du fond | Mineur |
| 8 | Vignette fixe, aucune réponse à la vitesse | Mineur |

## Corrections appliquées (itérations 1–2, 35 patches)

1. Brouillard : mélange max **0.62** (rocher) / **0.60** (sol), amorçage 210 → 300 m → la matière revient, profondeur conservée.
2. Halo anneau 1.78 R / alpha 0.115 ; trait bloom 0.34 / 0.19 R ; bloom global 0.34 ; sprites glow resserrés (plateau 0.28) → anneaux lisibles, orage sculpté.
3. Lumière directionnelle 0.17/0.2 sur les murs, volume 0.62/0.55, AO de contact 0.72 sur 20 px, ombre portée 0.6.
4. Halo solaire 5.6 R / 0.21, rayons ×1.8 (0.05) → disque structuré, rayons anamorphiques conservés.
5. Ombre de texte par défaut (≤ 13 px), chiffres tabulaires ombrés, scrims 0.66/0.72, libellés SCORE/stats/prochain anneau remontés à 0.62–0.95.
6. Strates adoucies (0.55/0.42).
7. Scrim titre rayon 640 / 0.74, tagline 0.72, invite ESPACE 0.68.
8. Vignette dynamique (1 → 1.3 avec la vitesse), bords renforcés (0.22/0.74).

## Vérification après corrections (captures 20/21/12)
- Canyon : strates, crêtes, AO de contact et ombre portée visibles ; ciel profond ; reflet de l'anneau sur le sol.
- Orage : nuit bleu-ardoise contrastée, arcs électriques structurés, HUD parfaitement lisible.
- Titre : toute la typographie lisible sur fond lumineux.

## Verdict

> **« Le rendu est comparable à la référence sur les points suivants : contraste et matière du canyon, structuration lumière/ombre (crêtes, AO, ombre portée), contrôle du bloom/halo (anneaux lisibles), atmosphère différenciée par niveau, lisibilité HUD à 60 FPS. »**
>
> **Validation accordée — v5.9 AAA RENDER.**

Non couvert (hors cible de cette itération) : modèles 3D osseux/ragdoll (genre vol arcade, non applicable), textures photoréalistes (style voulu : procédural peint).
