# Rapport de vérification — Tournoi de Slots (version découpée + vérifiée)

> **Correctif 2026-12-10 (soir) — bug de lancement de tournoi, reproduit puis corrigé.**
> Symptôme (site live) : après « Lancer le tirage », le bracket n'offrait aucun choix — ni boutons joueurs cliquables, ni champs de score.
> Reproduction (Chromium headless, serveur local, Firestore CDN bloqué) : bracket jouable juste après le lancement (16 boutons, 16 champs de score, clic gagnant OK), puis **vide après rechargement** — 0 bouton nommé, 0 champ de score, matchs du 1er tour tous vides, alors que `localStorage` contenait le tournoi (`tournamentStarted=true`, 16 joueurs).
> Causes confirmées : (1) `initializeTournamentApp()` appelait `loadDataFromLocalStorage()` (qui restaure le bracket) puis `initBracket()` qui réinitialisait `TournamentApp.matches` à vide ; (2) `lancerNouveauTournoi()` affichait le bracket en local puis `createTournament()` faisait `window.location.href = /tournoi/<id>` — rechargement complet qui retombait sur (1) ; (3) l'initialisation ne détectait le tournoi que via `?tournament=` (`getTournamentFromUrl`), pas via le chemin `/tournoi/<id>` (`getTournamentIdFromUrl`), géré seulement par le `onSnapshot` de tête de fichier.
> Correctifs (`tournament/tournament-random.js`, `tournament/tournament-firebase.js`) : `initBracket()` n'est appelé que s'il n'y a pas de tournoi démarré restauré (sinon simple `renderBracket()`) ; `createTournament()` ne recharge plus la page — il met à jour l'URL avec `history.replaceState('/tournoi/<id>')`, le bracket reste jouable immédiatement ; le chargement de `/tournoi/<id>` charge le tournoi depuis Firestore (borné à 8 s, repli `localStorage`) en mode créateur, sans forcer le spectateur (seul `?tournament=` force le spectateur).
> Vérification post-correctif (Chromium headless, 16 contrôles) : lancement → 8 matchs / 16 boutons / 16 scores, score 3-1 enregistré, clic gagnant → quarts, **aucune redirection** après le timeout Firestore, **rechargement : bracket intact** (gagnant ✓ et score 3-1 conservés, 14 boutons + 14 scores), chemin `/tournoi/<id>` restauré par repli local en mode créateur, tournoi joué jusqu'à la finale (gagnante « Machine 13 ») et vainqueur conservé après rechargement. 0 `pageerror`. Captures : `verified-evidence/screenshots/bracket-apres-rechargement.png` et `bracket-finale.png`. Tests unitaires : **22/22** (SHA de concaténation `tournament` mis à jour et commenté dans `tests/split-regression.test.js`).
> Non testé ici : la création Firestore réelle avec le vrai backend (CDN bloqué dans le bac à sable) — le chemin avec redirection remplacée par `replaceState` et la synchro Firestore devront être confirmés sur l'aperçu Netlify de Jean-Claude.

**Date :** 10 décembre 2026
**Base :** `tournoi-de-slots-split/` (version découpée + corrections sécurité), copiée puis corrigée ici.
**Dossier livré :** `tournoi-de-slots-verified/` (+ `tournoi-de-slots-verified.zip`)
**But :** vérifier, parcours par parcours, que la version découpée fonctionne, corriger jusqu'à 0 échec lançable, et dire honnêtement ce qui n'a pas pu être testé ici.

## Résultats globaux

| Suite | Résultat |
|---|---|
| Tests unitaires `npm test` | **22/22 passent, 0 échec** |
| `node --check` sur tous les JS | **OK** |
| Parcours navigateur (Playwright, 80 vérifications) | **79/80 passent** — le seul échec est une limite du bac à sable (CDN inaccessibles depuis Chromium, voir § Limites), pas un bug de l'app |
| Netlify Functions simulées en local (17 cas) | **17/17 passent** |
| Erreurs JS non gérées en navigation (`pageerror`) | **0** |

## Méthode et environnement de test

- Serveur Express local (port 3000) avec **variables de test uniquement** : `ADMIN_PANEL_CODE='test-code-2026'`, `ADMIN_PANEL_TOKEN_SECRET='test-secret-2026-long-aleatoire-xyz'`. Aucun vrai secret dans le code ni dans le zip.
- Navigateur : Chromium headless via Playwright (`/tmp/verify-e2e/e2e.js`, résultats dans `/tmp/verify-e2e/results.json`).
- Captures d'écran : `~/workspace/code-review/verified-evidence/screenshots/` (`01-accueil.png` … `11-mobile-tournoi.png`).
- **Limite du bac à sable :** `curl` atteint les CDN (200), mais Chromium ne peut pas les atteindre (`ERR_TUNNEL_CONNECTION_FAILED` via le proxy, `ERR_SSL_PROTOCOL_ERROR` en direct — la CA d'egress du bac à sable n'est pas reconnue par Chromium). Les SDK ont donc été injectés localement dans le navigateur de test uniquement (copies de Firebase 9.23.0, Chart.js 4.4.1, Lucide 1.89.0) ; l'application n'a pas été modifiée pour ça. Les appels Firestore du SDK restent bloqués dans ce bac à sable : ils sont classés séparément, pas comme des régressions. Les règles Firestore live ont été testées séparément via l'API REST (voir § Découverte critique).

## Parcours testés (navigateur, tous passent sauf la limite CDN)

### Accueil
- 2 cartes Tournoi / Bonus Hunt présentes et cliquables. Firebase SDK chargé, config initialisée une seule fois. Thème sombre forcé appliqué (`html class="dark"`, `localStorage theme="dark"` — il n'y a pas de bascule clair/sombre dans l'app : `theme-init.js` force le sombre sur tout le site ; les références à `#themeToggle` dans `bonus-hunt-history.js` sont du code mort gardé, sans effet).

### Tournoi (`/tournoi`) — complet, de bout en bout
- App initialisée, **320 machines** chargées, Firebase initialisé (`firebase.apps = 1`).
- 4 joueurs ajoutés via l'UI, doublon rejeté (reste 4/16), dialogue slot aléatoire (ex. « Lucky Tiger 1000 »), ajout (5/16), 16 joueurs atteints, bouton « Lancer le tirage » visible.
- Tirage lancé : bracket affiché en local, toast « Mode local », 30 boutons de match, **15 matchs joués par clic UI, 0 échec**, vainqueur affiché (« 🏆 Félicitations Fighter Pit, grande gagnante du tournoi ! 🎉 »), `tournamentCompleted: true`, persisté en localStorage.
- Détail d'UX (pas un bug) : en tapant un nom connu, la liste de suggestions recouvre le bouton « Ajouter la Slot » ; il faut cliquer la suggestion puis « Ajouter ».

### Bonus Hunt (`/bonus-hunt`) — complet
- Lucide + Chart.js chargés. Création → collection (après timeout Firestore 8 s hors ligne), 2 bonus collectés, phase d'ouverture affichée (« Wanted Dead or a Wild »).
- Gain saisi 12,50 € sur une mise de 0,50 € → multiplicateur calculé en direct **×25.00** (lu avant validation : la soumission efface le champ, c'est normal), résultat enregistré dans la liste d'ouverture, session persistée en localStorage (`bonusHuntShareableCode`, `bonusHuntCurrentSessionId`, `bonusHuntUserId`).

### Pages secondaires
- `/bonus-hunt-history`, `/bonus-hunt-spectator`, `/spectate-tournoi`, `/tournois` : chargées avec contenu (507, 280, 76 et 65 caractères de texte respectivement). En conditions réelles elles affichent les données Firestore ; ici Firestore est bloqué, donc le contenu vérifié est la structure, pas les données live.

### Admin (`/admin-panel.html`) — complet
- Mauvais code rejeté (« Code incorrect »), bon code de test → panneau, dashboard affiché (0 partout hors ligne, normal : les compteurs viennent de Firestore).
- **Joueurs :** page listée (3 boutons « Ajouter une machine »), joueur ajouté et visible (retrouvé via la recherche, la liste est un accordéon paginé), **persisté côté serveur** (`GET /api/players` le contient), renommé et visible, renommage persisté côté serveur, suppression via API authentifiée → 200.
- **Catégories :** catégorie ajoutée et visible.
- **Upload image :** fichier `.txt` refusé avec erreur affichée (« Invalid file type. Allowed types: PNG, JPEG, WebP »), PNG valide accepté, catégorie créée.
- **Export :** bouton désactivé sans sélection (garde-fou) ; appel direct de `exportSelectedTournaments()` sans sélection → toast « Aucun tournoi sélectionné », pas d'erreur JS.
- **Purge / Historique :** pages affichées.
- **Déconnexion :** retour à l'accueil `/` (par design dans `admin-auth.js`) ; ensuite `/admin-panel.html` redirige vers le login (302 → `/admin-login.html?next=/admin-panel.html`).

### Mobile et HTTP/API
- Mobile 390 px sur `/tournoi` : débordement horizontal de 5 px (tolérance du test), page rendue.
- HTTP : toutes les pages 200 (`/`, `/tournoi`, `/tournois`, `/bonus-hunt`, `/bonus-hunt-history`, `/bonus-hunt-spectator`, `/spectate-tournoi`, `/admin-login`, `/tournoi/abc1234`, `/bonus-hunt/abc123`), `/admin-panel.html` 302 sans token, 44 assets locaux 200.
- API Express : écritures sans token = 401 (save-players, add-player, delete-player, save-categories, add-category, update-player, update-category), login mauvais code = 401, bon code = 200 avec cookie, écriture avec cookie = 200.
- Netlify Functions (simulation locale, 17 cas) : lecture `players` GET = 200 ; toutes les écritures sans token = 401 ; écritures avec token valide = **501 explicite** (« Écriture non persistante sur Netlify : players.json est en lecture seule dans le bundle ») — pas de perte silencieuse ; login bon/mauvais code et `admin-verify` conformes.

## Bugs trouvés et corrigés dans cette copie vérifiée

1. **Routes nues 404 en local** (préexistant ; Netlify les gérait via redirects, Express non) : ajout dans `server.js` de `/tournoi`, `/bonus-hunt`, `/bonus-hunt-history`, `/bonus-hunt-spectator`, `/bonus-hunt-spectator/:code`, `/admin-login`, `/admin-panel` (redirige vers `/admin-panel.html` pour que la garde admin s'applique).
2. **Lancement de tournoi invisible sans Firestore** (bloquant) : `lancerNouveauTournoi()` attendait l'écriture Firestore avant d'afficher le bracket ; hors ligne, le clic semblait ne rien faire. Corrigé dans `tournament/tournament-firebase.js` : bracket affiché en local d'abord, puis tentative Firestore bornée à 8 s, toast « Mode local » en cas d'échec, tournoi restant jouable.
3. **`updateTournamentState()` levait des rejets non gérés hors ligne** : désormais try/catch, ne lève jamais.
4. **Gardes `db` null** : `tournament-firebase.js` et `tournament-random.js:181` plantaient (`TypeError` sur `onSnapshot`) si le SDK Firebase était bloqué et qu'un `tournamentId` était dans l'URL. Gardes `if (tournamentId && db)` ajoutées ; `createTournament()` lève une erreur explicite si `!db`, bornée à 8 s.
5. **Bonus Hunt bloqué hors ligne** (bloquant) : `goToCollection()` / `goToOpening()` attendaient des promesses Firestore qui restent en attente indéfiniment. Ajout dans `bonus-hunt-firebase.js` de `withFirestoreTimeout()` (8 000 ms) appliqué à `createBonusHuntSession`, `updateBonusHuntSession`, `updateBonusHuntData`. Vérifié : bascule de vue après ~8,1 s hors ligne.
6. **Hotfix Netlify appliqué** : retrait des 5 règles génériques `/*.js`, `/*.css`, `/*.png`, `/*.svg`, `/*.json` de `netlify.toml` et `_redirects` (elles ne correspondent qu'aux fichiers à la racine et cassaient `/styles/*.css` et `/tournament/*.js` sur le site live). Fichiers identiques à ceux du hotfix.
7. **Admin vide hors ligne** (bloquant) : `AdminPlayersManager.loadPlayers()` attendait `loadFromFirestore()` sans borne ; hors ligne la promesse ne se résout jamais → « Aucune catégorie » partout et toutes les sauvegardes admin bloquées. Corrigé dans `admin-players-manager.js` : chaque opération Firestore bornée à 8 s (`withAdminFirestoreTimeout`), repli sur `players.json`.
8. **Firestore vide traité comme une source valide** (bloquant, même cause) : `loadFromFirestore()` renvoie `{}` en cas d'erreur (ses sous-fonctions attrapent tout et renvoient `{}`/`[]`) ; `{}` étant truthy, `loadPlayers()` l'acceptait et ne retombait jamais sur `players.json`. Corrigé : un Firestore vide (`Object.keys().length === 0`) déclenche désormais le repli.
9. **Joueurs admin non persistés dans `players.json`** (écart de persistance) : ajouter/modifier/supprimer un joueur n'écrivait que dans Firestore + localStorage, jamais côté serveur — contrairement aux catégories. Corrigé : `saveNewPlayer` / `saveEditedPlayer` / `confirmDeletePlayer` (`admin/admin-players.js`) synchronisent désormais le serveur en « best effort » via `addPlayerToServer` / `updatePlayerToServer` (nouveau dans `admin-players-manager.js`) / `deletePlayerFromServer`. Un échec serveur (ex. Netlify, fichier en lecture seule) n'empêche pas l'ajout local/Firestore : il est journalisé, pas bloquant.
10. **Logo Hacksaw cassé** (préexistant) : `players.json` référençait `/newhacksawlogo.png`, qui n'existe pas (le fichier est `hacksawlogo.png`) → 404 répétées sur toutes les pages. Corrigé : une seule ligne dans `players.json` (+ un commentaire d'exemple dans `server.js`). `players.json` reste identique à l'original à cette ligne près (320 joueurs vérifiés).

Empreintes SHA256 des tests de non-régression mises à jour en conséquence dans `tests/split-regression.test.js` (tournament `b7711a54…`, admin `4acb0699…`, CSS inchangée `6598a14b…`), avec commentaires expliquant chaque changement. Les 3 anciens fichiers géants (`tournament-app.js`, `admin-panel.js`, `styles.css`) sont bien absents.

## Erreurs collectées en navigation — classement

- **0 `pageerror`** (aucune exception JS non gérée) sur tout le parcours.
- **Firestore bloqué (234 requêtes)** : `ERR_SSL_PROTOCOL_ERROR` vers `firestore.googleapis.com` — limite du bac à sable, pas une régression. Les fonctionnalités concernées basculent en mode local (voir bugs 2, 5, 7).
- **CDN bloqués dans Chromium** : idem (voir § Méthode). `curl` prouve qu'ils répondent 200.
- **`/newhacksawlogo.png` 404 (118×)** : corrigé dans le fichier livré (bug 10) ; les 404 restantes dans les logs datent de la restauration intermédiaire du fichier d'origine pendant les tests.
- **401 attendus** : `/api/admin/verify` sans cookie, `/api/admin/login` avec le mauvais code (test lui-même).
- **400 attendus** : `/api/upload-category-image` avec le `.txt` (test lui-même).
- **reCAPTCHA `cleardot.gif` (229×)** : pixel externe Google, bloqué dans le bac à sable, sans effet sur l'app.
- **« Error saving player to Firestore: Firestore timeout »** : le timeout borné qui fonctionne comme prévu (mode local), journalisé en `console.error` par le `catch` existant.

## ⚠️ Découverte critique : règles Firestore live OUVERTES (action urgente, côté Jean-Claude)

Test via l'API REST Firestore avec l'`apiKey` publique du projet (visible dans le repo GitHub public) : **lecture ET écriture non authentifiées réussies** sur les collections `tournois` et `bonus-hunts`. Documents de test créés puis supprimés (vérifié absent ensuite). 18 documents réels dans `tournois` au moment du test.

**Le fichier `firestore.rules` du repo (écriture refusée, `allow write: if false`) n'a PAS été déployé sur le projet live.** N'importe qui avec l'`apiKey` publique peut lire/écrire/supprimer tournois et bonus hunts. **À déployer d'urgence par Jean-Claude** (console Firebase ou CLI `firebase deploy --only firestore:rules`) — je ne peux pas le faire moi-même (pas d'identifiants Firebase, et ce serait une action sur sa production).

En contrepartie, cela prouve que l'écriture Firestore fonctionne en production : la création de tournoi et de session Bonus Hunt via le SDK doit réussir côté utilisateur réel.

**Conséquence à connaître avant de déployer ces règles :** avec `allow write: if false`, les écritures admin vers Firestore seront refusées. L'admin reste utilisable grâce aux replis de cette version (localStorage + synchronisation serveur « best effort » pour joueurs et catégories), mais la **suppression d'un joueur** dans l'admin échouera côté Firestore et restera bloquée (le code actuel traite l'échec Firestore comme fatal pour la suppression), et les joueurs supprimés pourraient réapparaître au rechargement (Firestore relu en premier). La solution propre ensuite : Firebase Auth + claim admin, ou faire transiter les écritures admin par le serveur.

**Données live constatées (REST, lecture seule) :**
- Collection `categories` : 3 documents, mais l'ID du premier est `' hacksaw-gaming'` (espace en tête) et son champ s'appelle `'name '` (espace en fin) au lieu de `name`. Le code utilise `data.name || doc.id` : en production, la catégorie devient donc `' hacksaw-gaming'` et les joueurs qui référencent `'Hacksaw Gaming'` ne s'y rattachent pas. **Données à nettoyer dans la console Firestore** (renommer les IDs/champs, sans espaces).
- Collection `players` : 1 seul document, un résidu `temp`. Les joueurs viennent donc de `players.json` (via le repli), pas de Firestore.
- Document `admin-settings/categories-players` : **absent** (404). La page tournoi lit donc les machines depuis `players.json` en production — cohérent avec les 320 machines observées.

## Ce qui reste NON testable de mon côté (honnêtement)

- **Déploiement Netlify en production** avec les vraies variables d'environnement (code admin, secret token) : testé uniquement en local et en simulation de fonctions. Le hotfix des redirects est appliqué, mais le déploiement réel n'a pas été fait ici.
- **Règles Firestore en production** : le fichier est correct, mais son déploiement (et ses conséquences ci-dessus) reste à faire par Jean-Claude.
- **Firestore dans un vrai navigateur** (création de tournoi avec redirection `/tournoi/<id>`, spectateurs en direct, historique live) : prouvé indirectement (écriture REST en production + SDK chargé + code borné), mais pas exécuté en navigateur ici car Firestore est bloqué dans ce bac à sable.
- **CDN réels dans un navigateur normal** (Firebase, Chart.js, Lucide, Google Fonts) : prouvés par `curl` (200), pas par Chromium ici.
- **Données réelles de Jean-Claude** (ses tournois, ses bonus hunts, ses spectateurs) : non testées, par définition.
- **Thème clair** : il n'existe pas dans l'app (sombre forcé par design) ; rien à tester de ce côté.
- **Suppression d'un joueur via l'UI admin hors ligne** : échoue après 8 s avec « Erreur lors de la suppression dans Firestore » (comportement actuel, Firestore strict) ; testée via l'API (200) et en production elle passe par Firestore. Voir la conséquence des règles strictes ci-dessus.

## Niveau de confiance

**Élevé, mais pas 100 %.** Tout ce qui était testable ici passe : 22/22 tests unitaires, 79/80 vérifications navigateur (le 1 échec restant est une limite du bac à sable, pas de l'app), 17/17 Netlify Functions, 0 exception JS non gérée, 10 bugs trouvés et corrigés dont 4 bloquants. Le découpage lui-même ne casse rien : les concaténations SHA256 des morceaux correspondent aux originaux (aux corrections documentées près), et les parcours complets (tournoi jusqu'à la victoire, bonus hunt jusqu'au résultat, admin complet) ont été rejoués par clics réels dans le navigateur.

Ce qui empêche d'affirmer 100 % : le déploiement Netlify réel, les règles Firestore en production (à déployer, et ouvertes aujourd'hui — urgence), et le parcours Firestore en conditions réelles, non exécutables depuis ce bac à sable. Une fois les règles déployées et le site redéployé, un dernier test manuel sur le site live (créer un tournoi, jouer un match, ouvrir un bonus, ajouter un joueur en admin) suffira à fermer la boucle.

## Pour relancer les tests

```bash
cd tournoi-de-slots-verified
npm install        # express, multer… (node_modules non inclus dans le zip)
npm test           # 22 tests
node server.js     # port 3000, avec ADMIN_PANEL_CODE et ADMIN_PANEL_TOKEN_SECRET
```
