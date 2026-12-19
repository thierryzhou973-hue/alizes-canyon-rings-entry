FAIL — clôture et exécution *live* on-chain refusées tant que les preuves factuelles ci-dessous ne sont pas produites ; plan de remédiation et d'exécution **immédiate à 0 € (zéro carte)** validé ci-dessous.

---

## 1. Conditions et preuves exigées avant de lever le FAIL

Aucune optimisation produit lourde ni aucun virement USDC automatisé ne doit démarrer sans les six preuves vérifiables suivantes :

1. **Réconciliation *read-only* USDC** : solde on-chain réel du wallet comparé à l'historique des événements *LogicPot / Taskmarket / battle / promotedby* (écart attendu = `0 µUSDC`, ou écart documenté et gelé).
2. **Test d'injection de doublon et de crash-après-RPC** : zéro second appel RPC après interruption simulée (`kill -9` entre envoi et `fsync`), et blocage avec alerte `AMOUNT_MISMATCH` si une même clé reçoit deux montants différents.
3. **Test *single-flight* avec TTL sur *Token Monitor*** : deux instances lancées simultanément sur horloge identique/figée produisent exactement **1 exécution effective**, **1 alerte**, et reprennent proprement après `kill -9` suivi d'expiration du TTL.
4. **Inventaire brut des 64 concours make.fun** : fichier CSV/JSON listant ID, titre, lien, frais d'entrée (`= 0 ?`), deadline, statut (*non commencé / brouillon / soumis / clos*), gain potentiel et **rôle exact** (*candidat/soumetteur* vs *opérateur*).
5. **Preuves d'état produit réelles** : preuve/capture d'acceptation de la soumission *ALIZÉS flight game* sur make.fun (poids bundle, erreurs connues), logs/taux d'erreur actuels de *Token Monitor*, défauts observés sur *Gilded Observatory v3*.
6. **Clarification des contraintes d'exécution** : signification exacte de « Econo 19.9 team 3.4 qualité max », environnement d'exécution réel (local, VPS existant, GitHub Actions, cron gratuit) et quotas restants, chaîne blockchain exacte et mode de signature des payouts (custodial vs clé locale, disponibilité en gaz).

---

## 2. Arbitrages tranchés et options écartées

### Ce qui est écarté (et pourquoi)

- **Chiffres de performance non étayés et cibles arbitraires** : le bench-test `k6` annoncé (5 000 VU, 1,2 M d'appels API en 30 s, 0,018 $/min) est **rejeté** faute d'environnement, de commande reproductible ou d'artefact vérifiable. De même, les cibles chiffrées (« latence −30 % / −20 %, coût −25 % en 14 jours ») sont abandonnées tant qu'aucune *baseline* mesurée n'existe.
- **Hypothèses d'infrastructure non prouvées sous contrainte « zéro carte »** : Prometheus, Grafana, Redis, Redlock, environnement pré-prod dédié et pipeline CI/CD GitHub Actions ne sont **pas** retenus comme prérequis. Rien n'atteste qu'ils existent, et un verrou distribué Redlock est inutile tant que le runtime n'est pas confirmé multi-hôte.
- **Priorisation par « ROI estimé » plaçant *ALIZÉS* avant les flux financiers** : consacrer 4 jours à refactoriser un jeu (réduction API par cache) avant de sécuriser des paiements USDC irréversibles inverse la hiérarchie du risque. Un jeu perfectible se corrige ; un double payout USDC est définitivement perdu.
- **Clé d'idempotence incluant le montant ou concaténée par `\u0000`** : deux failles critiques ont été identifiées et corrigées.
  - *Contre-exemple montant* : si le run 1 diffuse `5.00 USDC` puis plante avant d'écrire son checkpoint, et qu'un arrondi (6 décimales) ou bonus porte le calcul à `5.50` ou `5.000001` au run 2, inclure le montant dans la clé crée un hash différent → **second virement irréversible** (`10.50` sortis).
  - *Contre-exemple sérialisation* : joindre des champs libres par `\u0000` expose à une collision si un champ contient un octet NUL, et appeler `String()` sur un objet produit `[object Object]`.
- **Architecture comptable lourde (service REST / double-entrée bancaire)** : écartée pour l'instant au profit d'un **journal JSONL append-only** + script de réconciliation local en lecture seule, sans dépendance payante ni serveur à maintenir.
- **Automatisation de clôture / modération des 64 concours make.fun** : écartée jusqu'à confirmation du rôle. L'association « *ALIZÉS flight game soumis make.fun* » et « *concours make.fun gratuits 64 ouverts* » rend tout aussi plausible (sinon plus) que l'équipe soit **candidate/soumetteuse**, et non opératrice de la plateforme.

### Ce qui est conservé

- La **séquence disciplinée** : mesurer l'existant → valider un correctif minimal isolé → rejeter toute optimisation sous un seuil de gain pertinent → généraliser.
- Le **diagnostic structurel** : passer de scripts fragiles à des jobs sûrs reposant sur 4 invariants en bibliothèque standard Node.js (idempotence sans montant, *single-flight* avec TTL, plafond budgétaire + mode `dryRun` par défaut, checkpoint unique).
- L'**arithmétique entière strictement exacte** pour l'USDC (`µUSDC`, `10⁻⁶`), sans jamais manipuler de flottants.
- Le **critère d'ordonnancement par étapes autonomes** : chaque étape doit livrer une valeur vérifiable même si le travail s'interrompt au bout d'une heure.

---

## 3. Plan priorisé par job : améliorations concrètes

### P0 — Jobs USDC (*LogicPot*, *Taskmarket*, *battle*, *promotedby*)
*Risque dominant : perte financière irréversible et litiges non auditables.*

- **Faisable aujourd'hui (0 €)** :
  - **Réconciliation *read-only*** avant toute modification d'écriture : comparer l'historique des payouts et le solde on-chain pour détecter tout doublon ou écart déjà existant.
  - **Journal append-only JSONL** (jamais d'`UPDATE balance` destructif) enregistrant chaque événement (`credit`, `payout`, `promotedby`, `refund`) avec une **machine à états explicite** : `INTENT → SENT → CONFIRMED` (plus `FAILED` et `VOID`).
  - **Attribution `promotedby` dans le même journal** (clé distincte via `role = "promotedby"`) pour rendre les parrainages auditables sans risque de collision avec le payout gagnant.
  - **Clé d'idempotence corrigée** basée uniquement sur l'intention : `(job, chainId, taskId, dest, role)` — **sans** `amount` ni `attempt`. Le montant attendu (`amountMicro`) est stocké comme assertion d'intégrité ; tout écart déclenche `AMOUNT_MISMATCH` et bloque l'envoi.
  - **Plafonds durs + mode `--dry` par défaut** : compteur maximal d'appels RPC et plafond USDC par exécution ; en mode `--live`, exiger un drapeau explicite.
  - **Fenêtre de contestation de 24 h avant payout** (si compatible avec les règles métier) : coût nul, absorbe les litiges et erreurs de calcul *battle* avant irréversibilité.
  - **Hygiène des secrets** : jamais de clé privée ni de seed phrase dans les logs ou le repo.

### P0/P1 — *Token Monitor auto*
*Risque dominant : épuisement des quotas RPC/exécutions gratuits, bruit d'alertes, exécutions concurrentes.*

- **Faisable aujourd'hui (0 €)** :
  - **Verrou *single-flight* avec TTL** empêchant deux instances de chevaucher et permettant la reprise après crash.
  - **État persistant local** (dernier timestamp, dernière valeur, dernier état d'alerte, compteur d'erreurs).
  - **Polling adaptatif** : espacer l'intervalle quand la volatilité/activité est faible ; le resserrer uniquement en cas de variation significative.
  - **Anti-spam** : hystérésis (seuil d'entrée ≠ seuil de sortie), *cooldown* minimal entre deux alertes identiques, déduplication et plage *quiet hours* optionnelle.
  - **Budget d'appels explicite** et arrêt propre avec backoff exponentiel sur erreur `429` ou timeout RPC (pas de boucle serrée).

### P0 (inventaire) / P1 (exécution) — Concours *make.fun* gratuits (64 ouverts)
*Risque dominant : travailler sur la mauvaise architecture (opérateur vs candidat) ou brûler du temps/quota sur des concours sans valeur ou déjà clos.*

- **Faisable aujourd'hui (0 €)** :
  - **Produire uniquement l'inventaire brut** des 64 concours (CSV/JSON) : ID, lien, gratuité vérifiée (`frais = 0`), deadline, statut, gain potentiel, effort estimé, rôle exact.
  - **Brancher la suite selon le résultat factuel** :
    - *Si candidat/soumetteur* : trier par deadline × gain potentiel × effort de réutilisation ; template de checklist de soumission et dédoublonnage pour éviter deux soumissions accidentelles.
    - *Si opérateur* : template paramétré unique + **un seul scheduler** qui dispatche les clôtures (afin d'éviter 64 crons séparés épuisant les quotas gratuits), verrou par concours et garde-fous anti-abus (1 wallet/identité, plafond de soumissions).

### P1 — *ALIZÉS flight game* (soumis make.fun)
*Risque dominant : rejeter une optimisation inutile sans baseline, ou casser une soumission déjà acceptée.*

- **À faire après inventaire make.fun et relevé de baseline (coût 0 €)** :
  - **Vérifier d'abord le statut de soumission** : capture d'écran/ID, conformité au formulaire, règles de modification autorisées après dépôt.
  - **Relever la baseline réelle** avant tout refactor : poids du bundle, erreurs console, temps de chargement mobile, fluidité observée.
  - **Améliorations concrètes ciblées** (uniquement si un défaut est observé) : budget performance raisonnable (allègement des assets, chargement différé), contrôles tactiles mobile, boucle de rejeu fluide (restart rapide sans rechargement), cache HTTP/en-mémoire **local** uniquement si des appels externes répétés sont réellement mesurés, checklist de vitrine (vignette, description claire, tags, build stable).

### P1/P2 — *Gilded Observatory v3*
*Risque dominant : empiler des fonctionnalités sur un socle non observé.*

- **À faire après P0 et baseline (coût 0 €)** :
  - **Instrumentation minimale locale** : journalisation structurée des erreurs et des temps d'exécution par opération (sans pile d'observabilité payante).
  - **Indicateurs de stabilité (budget d'erreur simple)** et **feature flags** en fichier de config local permettant un rollback immédiat en cas de régression.
  - **Gel des nouvelles features** tant que les défauts observés de la v3 ne sont pas listés et reproduits.

---

## 4. Socle minimal commun (Node.js ≥ 20, zéro dépendance)

Le snippet ci-dessous corrige les trois défauts identifiés dans les ébauches précédentes : suppression du montant dans la clé d'idempotence, sérialisation canonique immunisée contre `\u0000` et `[object Object]`, calcul `µUSDC` exact en `BigInt`, verrou atomique avec récupération *safe* des verrous expirés, et réconciliation *read-only* pure.

```js
// job-core.mjs — Socle minimal auditable. Node >= 20, stdlib uniquement.
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import path from 'node:path';

const ALLOWED_ROLES = new Set(['winner', 'promotedby', 'refund']);

/** Conversion exacte USDC (string ou nombre decimal valide) -> BigInt µUSDC. */
export function toMicro(usdc) {
  const s = String(usdc).trim();
  if (!/^\d+(\.\d{1,6})?$/.test(s)) {
    throw new Error(`AMOUNT_INVALID: ${s}`);
  }
  const [intPart, fracPart = ''] = s.split('.');
  return BigInt(intPart) * 1_000_000n + BigInt(fracPart.padEnd(6, '0'));
}

export function fromMicro(micro) {
  const v = BigInt(micro);
  if (v < 0n) throw new Error(`NEGATIVE_AMOUNT: ${v}`);
  const i = v / 1_000_000n;
  const f = String(v % 1_000_000n).padStart(6, '0');
  return `${i}.${f}`;
}

function assertCleanString(name, val) {
  if (typeof val !== 'string' || val.trim() === '') {
    throw new Error(`FIELD_INVALID: ${name}`);
  }
  if (val.includes('\u0000')) {
    throw new Error(`FIELD_CONTAINS_NUL: ${name}`);
  }
  return val.trim();
}

/**
 * Clé d'idempotence canonique sur l'INTENTION de paiement.
 * Exclut volontairement `amount` et `attempt` pour éviter tout double payout.
 * Note : normaliser la casse de `dest` en amont selon les règles de la chaîne
 * (ex. lowercase pour EVM, sensible à la casse pour Solana/base58).
 */
export function idemKey({ job, chainId, taskId, dest, role }) {
  const cleanRole = assertCleanString('role', role);
  if (!ALLOWED_ROLES.has(cleanRole)) {
    throw new Error(`ROLE_INVALID: ${cleanRole}`);
  }
  const canonical = {
    chainId: assertCleanString('chainId', String(chainId)),
    dest: assertCleanString('dest', dest),
    job: assertCleanString('job', job),
    role: cleanRole,
    taskId: assertCleanString('taskId', taskId),
  };
  const payload = JSON.stringify(canonical, Object.keys(canonical).sort());
  return createHash('sha256').update(payload).digest('hex').slice(0, 32);
}

/** Verrou local single-flight atomique (POSIX mkdir) avec TTL et purge sans course. */
export async function withFileLock(lockDir, ttlMs, fn) {
  const metaPath = path.join(lockDir, 'owner.json');

  async function tryAcquire() {
    await mkdir(lockDir); // atomique : échoue avec EEXIST si déjà pris
    await writeFile(
      metaPath,
      JSON.stringify({ pid: process.pid, host: hostname(), createdAt: Date.now(), ttlMs }),
      'utf8'
    );
  }

  try {
    await tryAcquire();
  } catch (err) {
    if (err?.code !== 'EEXIST') throw err;
    let stale = false;
    try {
      const meta = JSON.parse(await readFile(metaPath, 'utf8'));
      stale = Date.now() - meta.createdAt > (meta.ttlMs ?? ttlMs);
    } catch {
      // Métadonnée illisible ou absente après crash partiel : on attend ttlMs par prudence
      stale = false;
    }
    if (!stale) throw new Error(`LOCK_HELD: ${lockDir}`);
    // Déplacement atomique vers un nom unique pour éviter qu'un autre process supprime un verrou frais
    const tombstone = `${lockDir}.stale.${randomUUID()}`;
    await rename(lockDir, tombstone);
    await rm(tombstone, { recursive: true, force: true });
    await tryAcquire();
  }

  try {
    return await fn();
  } finally {
    await rm(lockDir, { recursive: true, force: true });
  }
}

/**
 * Réconciliateur READ-ONLY pour journal JSONL append-only.
 * Format attendu par ligne : { key, amountMicro, state, txHash?, ts }
 * Ne modifie aucun fichier et n'appelle aucun RPC.
 */
export async function reconcileLedgerReadOnly(jsonlPath) {
  const raw = await readFile(jsonlPath, 'utf8');
  const byKey = new Map();
  const anomalies = [];
  let confirmedMicro = 0n;

  const lines = raw.split('\n').filter((l) => l.trim() !== '');
  for (let idx = 0; idx < lines.length; idx++) {
    const entry = JSON.parse(lines[idx]);
    const amt = BigInt(entry.amountMicro);
    const prev = byKey.get(entry.key);

    if (prev && prev.amountMicro !== amt) {
      anomalies.push({
        type: 'AMOUNT_MISMATCH',
        line: idx + 1,
        key: entry.key,
        expected: fromMicro(prev.amountMicro),
        found: fromMicro(amt),
      });
      continue;
    }
    if (prev?.state === 'CONFIRMED' && entry.state === 'SENT') {
      anomalies.push({ type: 'INVALID_REGRESSION', line: idx + 1, key: entry.key });
      continue;
    }
    if (!prev && entry.state === 'CONFIRMED') {
      confirmedMicro += amt;
    } else if (prev && prev.state !== 'CONFIRMED' && entry.state === 'CONFIRMED') {
      confirmedMicro += amt;
    }
    byKey.set(entry.key, { ...entry, amountMicro: amt });
  }

  return { entries: lines.length, uniqueKeys: byKey.size, confirmedMicro, anomalies };
}
```

> **Note de sécurité importante** : `withFileLock` suppose un système de fichiers local unique. Si les jobs tournent sur plusieurs machines ou conteneurs éphémères sans volume partagé, un verrou fichier local ne suffit pas : il faudra un verrou fourni par l'environnement déjà existant (ex. concurrence GitHub Actions ou ligne de verrou en base existante). De plus, pour l'envoi RPC en production, le flux doit obligatoirement écrire `INTENT` avec `fsync` *avant* de diffuser la transaction, puis mettre à jour vers `SENT` avec le `txHash` dès réception — en cas de crash entre `INTENT` et `SENT`, le run suivant doit **vérifier l'état sur la chaîne** ou bloquer en alerte humaine, jamais retenter à l'aveugle.

---

## 5. Séquence exécutable aujourd'hui (bloc autonome de 4 h, 0 €)

Chaque bloc est utile seul, même si le travail s'interrompt immédiatement après :

| Étape | Durée | Action concrète | Critère de validation (PASS) |
|---|---|---|---|
| 
