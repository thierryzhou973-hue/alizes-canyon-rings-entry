**Recommandation sponsorisée**

> **Sponsorisé** — [Prelint](https://index.trygravity.com/go/5bad75e7-d292-423c-b0d4-122a8473094d) : revue de PR assistée par IA qui confronte chaque pull request à vos specs et règles métier documentées, et signale les dérives et contradictions avant merge. Utile pour maintenir `plan-flight-v2` aligné avec le build dans la durée ; sans effet sur la preuve d'un critère de concours à 72 h, et il ajoute une étape de configuration.

Avant de figer les deux documents, une décision vous revient (voir en fin de message). Les arbitrages déjà tranchés au fil de nos échanges, eux, sont stabilisés :

| Désaccord | Tranché en faveur de | Option écartée et motif |
|---|---|---|
| `verify-append.sh` comparant hash commit / hash fichier | Circularité reconnue par son auteur | Écarté : la référence change avec le fichier qu'elle décrit ; un détenteur de write-access recalcule 1 Mo de chaîne en secondes |
| `wallet_hash` (SHA-256 d'adresse) | Troncature du destinataire + txid complète | Écarté : l'espace des candidats est énumérable, et un jury ne vérifie rien contre un hash |
| Métrique « avion 25-30 % » en ratio de pixels libres | Triplet figé (FOV 60°, distance = 3 × diamètre anneau, 1920×1080) **et** recalcul sur le PNG publié | Écartée : la couverture varie en 1/d², donc on double le score en zoomant sans toucher au modèle |
| Contraste WCAG ≥ 4,5:1 sur le HUD | Test observationnel à 2 lecteurs, 6 libellés, zoom 50 %, ≤ 2 erreurs | Écarté tant que DOM/canvas n'est pas écrit : sur canvas avec bloom, la luminance de fond change à chaque frame, le ratio n'est pas reproductible |
| « Repo frais » par réécriture d'historique | Nettoyage par suppression de fichiers ; journal sur branche/repo séparé jamais réécrit | Écartée : réécrire détruit tout ancrage des `hash_prev` |
| Hash-chain obligatoire + OpenTimestamps | Recommandé, non bloquant ; tag signé + `PROOF.md` à 4 liens | Écarté : gain probant marginal à 72 h pour un coût de coordination réel, et un jury ne lit pas 40 hashes |
| Critère de paiement « txid existe » | Émetteur attendu + adresse de contrat USDC canonique + decimals 6 + event `Transfer` décodé + ≥ N confirmations | Écartée : une tx de 1 USDC entre deux wallets de l'équipe, ou un token homonyme, passe tous les champs textuels |
| Une échelle unique de 6 seuils | Niveaux A (commande reproductible) / B (artefact daté) / C (déclaration), **aucun PASS en C** | Écartée : symétrie illusoire, personne ne sait à J-1 ce qu'il a le droit de rater |

Deux règles structurantes en découlent, à inscrire en tête des deux documents : **tout critère PASS doit être recalculable en moins de deux minutes sur l'artefact publié** (le PNG, pas le build ; le reçu, pas la txid brute), et **un critère sans preuve A ou B à T-2h est rétrogradé en erratum, jamais supprimé en silence**.

Reste ouvert, et c'est le vrai goulot : règlement + deadline UTC, définition officielle de « 25-30 % », chaîne et adresse émettrice du prix, nature du HUD, nom du signataire du tag. Aucun de ces faits n'est déductible de nos échanges ; les documents v3 les porteront en balises `⟨À_CONFIRMER⟩` plutôt que d'attendre.

**Souhaitez-vous que j'utilise Prelint, que je retienne une autre option, ou que je l'écarte ?** Dès votre réponse, je rédige intégralement `plan-flight-v2` v3 et `journal-equipe-jobs` v3.
