# Tournoi de Slots — Corrections appliquées

Ce document explique, en français, ce qui a été corrigé dans cette copie du projet,
ce qui a changé, les variables à définir, et ce qu'il faut tester manuellement.
Le nom du projet, les fonctionnalités et les textes français de l'interface n'ont pas changé.

## 0. Comment utiliser cette version

1. Copiez `.env.example` vers `.env` (en local) ou définissez les variables dans Netlify
   (Site settings > Environment variables).
2. Définissez au minimum :
   - `ADMIN_PANEL_CODE` — code admin, long et aléatoire, différent de l'ancien.
   - `ADMIN_PANEL_TOKEN_SECRET` — secret de signature, long et aléatoire, différent du code.
3. `npm install` puis `npm test` puis `npm start` (port 3000).
4. Changez l'ancien code admin partout où il était connu : il ne fonctionne plus.

## 1. Sécurité critique — admin-token.js

**Avant :** si `ADMIN_PANEL_CODE` / `ADMIN_PANEL_TOKEN_SECRET` n'étaient pas définis,
le code retombait sur un code et un secret par défaut écrits en dur dans le code (valeurs supprimées — ne les réutilisez nulle part).
Quiconque lisait le code pouvait se connecter en admin.

**Après :**
- Plus aucune valeur par défaut en production. `getAdminPanelCode()` et
  `getAdminTokenSecret()` lèvent une erreur claire si les variables sont absentes.
- Un défaut de développement n'est autorisé que si `NODE_ENV=development`
  **ET** `ALLOW_DEV_DEFAULTS=1`, avec un avertissement explicite dans les logs.
  Les valeurs dev sont des chaînes `dev-only-…` distinctes, jamais les anciennes.
- `verifyAdminToken()` retourne `config_error` si la config est absente, au lieu de planter.
- Nouveaux helpers partagés : `requireAdmin` (Express), `requireAdminNetlify`
  et `extractTokenFromEvent` (Netlify), qui acceptent le cookie `admin_token`
  **ou** l'en-tête `Authorization: Bearer <token>`.
- `server.js` échoue clairement au démarrage en production si la config admin est absente ;
  hors production, il démarre avec un avertissement et les routes admin retournent 500
  tant que les variables ne sont pas définies.
- `POST /api/admin/login` (Express et Netlify) retourne 500 « Configuration admin manquante »
  au lieu de comparer avec un code par défaut.

## 2. Sécurité critique — toutes les routes d'écriture protégées

**Avant :** les écritures n'étaient pas vérifiées. Seule la page `/admin-panel.html`
était gardée côté serveur.

**Après — Express (`server.js`, middleware `requireAdmin`) :**
- `POST /api/upload-category-image` — 401 sans token
- `POST /api/delete-category-image` — 401 sans token
- `POST /api/save-categories`, `/api/save-players`
- `POST /api/add-category`, `/api/delete-category`, `/api/update-category`
- `POST /api/add-player`, `/api/delete-player`, `/api/update-player`
- `GET /api/players` reste **public en lecture** (spectateurs, tournoi).
- `GET /api/admin/verify` et `POST /api/admin/login|logout` ne sont pas des écritures de données.

**Après — Netlify Functions :**
- `netlify/functions/_players-json-api.js` : `handlePlayersJsonRequest()` vérifie
  `requireAdminNetlify(event)` avant toute action. Cela couvre d'un coup
  `add-category`, `delete-category`, `save-categories`, `add-player`,
  `delete-player`, `save-players`, `update-category`, `update-player`.
- `upload-category-image` et `delete-category-image` vérifient aussi le token
  (OPTIONS pré-vol CORS autorisé sans auth, comme avant).
- `players.js` (lecture) reste public.
- Côté navigateur, les appels d'écriture envoient désormais explicitement
  `credentials: 'include'` (`admin-players-manager.js`, `admin-panel.js`)
  pour que le cookie HttpOnly `admin_token` soit bien transmis.

**Conséquence à connaître :** après cette correction, il faut être connecté en admin
pour modifier joueurs et catégories. Si une écriture retourne 401 dans le panel admin,
reconnectez-vous ; le cookie a expiré (30 min) ou n'a pas été envoyé.

## 3. Source unique et config centralisée

- `config/categories.js` — **source unique** des catégories
  (Hacksaw Gaming, Nolimit City, Pragmatic Play, BGaming en fournisseur)
  et des logos fournisseurs (`PROVIDER_ARTWORKS`).
  Utilisé par `server.js`, `players-json-store.js`,
  `netlify/functions/_players-json-api.js` et `netlify/functions/players.js`
  (via `require`), et côté navigateur via `window.TOURNOI_CATEGORIES` /
  `window.PROVIDER_ARTWORKS`.
- `config/firebase-config.js` — **source unique** de la config Firebase web.
  La clé `apiKey` n'y figure plus qu'une seule fois. C'est un identifiant public
  côté navigateur (normal pour Firebase web) : la sécurité repose sur
  `firestore.rules`, pas sur le secret de cette clé.
- Remplacé dans : `tournament-app.js`, `admin-players-manager.js`,
  `bonus-hunt-app.js`, `bonus-hunt-spectator.js`, `bonus-hunt-firebase.js`,
  `admin-panel.html`, `tournois.html`, `spectate-tournoi.html`.
  Les pages HTML chargent désormais `/config/firebase-config.js`,
  `/config/categories.js` et `/shared/escape-html.js` avant les scripts qui en dépendent.
- Limite honnête : certains fichiers gardent un petit repli local identique
  (3 catégories) si le script partagé n'a pas été chargé. Le repli est commenté
  comme tel ; la source de vérité reste `config/categories.js`. Supprimer le repli
  casserait le site si une page oublie de charger le script partagé.

## 4. Persistance Netlify — plus de perte silencieuse

**Avant :** sur Netlify, `players.json` était copié dans `/tmp/players.json`
et les écritures y étaient faites comme si elles persistaient. En réalité,
`/tmp` est éphémère en Lambda : les modifications disparaissaient au redémarrage.

**Après :**
- `netlify/functions/_players-json-api.js` : lecture depuis le bundle
  (`players.json` inclus via `netlify.toml`), **aucune écriture dans `/tmp`**.
- Toute écriture Netlify retourne désormais **501** avec ce message explicite :
  « Écriture non persistante sur Netlify : players.json est en lecture seule dans
  le bundle. Déployez la persistance Firestore ou utilisez le serveur Express
  local pour modifier les joueurs/catégories. »
- `players.js` (lecture) fonctionne toujours sur Netlify.
- En local (Express), `players.json` reste la source persistante, comme avant.
- **Pour une vraie persistance sur Netlify**, il faut brancher Firestore comme
  source d'écriture (collections `admin-settings/categories-players` déjà lues
  par `tournament-app.js` en lecture). Ce branchement complet n'a pas été fait ici
  car il demande de choisir le modèle de données Firestore, de migrer les 320
  joueurs, et de tester les règles — c'est la prochaine étape, pas un correctif
  silencieux. Le choix actuel (refus explicite) est volontaire et documenté.

## 5. XSS — escapeHtml partagé

- `shared/escape-html.js` : helper `escapeHtml()` (navigateur + Node).
- Chargé dans les pages HTML, avec un repli local en tête des fichiers JS
  concernés si le script partagé n'est pas chargé.
- Échappement ajouté sur les interpolations de données utilisateur dans les
  `innerHTML` : noms de joueurs/machines, noms de sessions bonus hunt,
  noms de tournois, créateur de tournoi, noms de vainqueurs/perdants
  (`tournament-app.js`, `admin-panel.js`, `admin-manager.js`,
  `admin-players-manager.js`, `bonus-hunt-app.js`, `bonus-hunt-history.js`,
  `bonus-hunt-spectator.js`). `bonus-hunt-app.js` avait déjà son propre
  `escapeHtml` local, conservé.
- Les valeurs numériques et les contenus statiques n'ont pas été échappés
  (inutile). Les `innerHTML` restants sont soit statiques, soit numériques,
  soit déjà échappés — voir la limite ci-dessous.

## 6. Nettoyage — console.log et !important

- `shared/logger.js` : `debugLog()` ne logue que si `NODE_ENV=development`
  ou `DEBUG=1` (ou `window.__DEBUG__` côté navigateur).
- Tous les `console.log` de production ont été remplacés par `debugLog`
  (115 au départ, 0 restant hors du logger lui-même).
  `console.error` et `console.warn` sont conservés pour les vraies erreurs.
  Les logs inline de débogage dans `admin-panel.html` ont été supprimés.
- `styles.css` : `!important` passés de 66 à 46. Les 20 retirés concernaient
  `.remove-btn` et `button.player-btn`, remplacés par une spécificité plus
  forte (`button.remove-btn`, `button.player-btn`) sans changer le rendu attendu.
  Les 46 restants concernent surtout des surcharges d'états (vainqueur,
  bonus hunt, thèmes) où retirer `!important` sans refonte CSS risquerait
  de casser le design — ils sont listés ici comme dette connue, à traiter
  dans une refonte CSS dédiée, pas en aveugle.

## 7. Qualité — tests, .env.example, firestore.rules

- `tests/admin-token.test.js` : création/vérification de token, token expiré,
  signature invalide, token manquant, échec clair sans variables d'environnement,
  `requireAdmin` (401 sans token, OK avec Bearer, OK avec cookie),
  `requireAdminNetlify` (401 / null).
- `tests/escape-html.test.js` : échappement `< > & " '` et config catégories.
- `package.json` : `"test": "node --test tests/admin-token.test.js tests/escape-html.test.js"` (Node 24, `node:test`, aucune dépendance ; `node --test tests/` ne résout pas le dossier sous Node 24.22, d’où la liste explicite).
- `.env.example` : `ADMIN_PANEL_CODE`, `ADMIN_PANEL_TOKEN_SECRET`,
  `NODE_ENV`, `ALLOW_DEV_DEFAULTS`, vars Firebase (optionnelles).
- `firestore.rules` : lecture publique, **écriture refusée** (`allow write: if false`)
  tant que Firebase Auth + claim admin ne sont pas branchés. Les écritures
  doivent passer par le serveur / les Functions protégées. Un exemple commenté
  montre la règle à activer avec Auth.
- **Non fait, et pourquoi :**
  - Pas de refonte complète des fichiers géants (`tournament-app.js` 2 922 lignes,
    `admin-panel.js` 2 007 lignes, `styles.css` 5 578 lignes) : découper ces fichiers
    sans tests d'interface risquerait de casser le tournoi en cours. C'est un
    chantier à part, après les tests manuels ci-dessous.
  - Pas de migration Firestore complète pour Netlify (voir §4).
  - Pas de lint / build : le projet est en vanilla sans bundler ; ajouter ESLint
    serait utile, mais sort du périmètre « corriger sans casser ».

## Vérifications effectuées (2026-12-10, avant livraison)

- `node --check` sur tous les fichiers JS modifiés : OK (voir rapport de livraison).
- `npm test` : OK (voir rapport de livraison pour le nombre de tests).
- Serveur démarré avec des variables de test, `GET /api/players` OK,
  `POST /api/save-players` sans token = 401, avec token valide = pas 401
  (voir rapport de livraison pour les commandes exactes et les codes obtenus).

## Ce qu'il faut tester manuellement (Jean-Claude)

1. Copier `.env.example` en `.env`, mettre un vrai code et un vrai secret,
   `npm start`, ouvrir http://localhost:3000.
2. Page d'accueil, tournoi, bonus hunt, spectateur : tout s'affiche comme avant.
3. Admin : se connecter avec le nouveau code, modifier un joueur et une catégorie,
   vérifier que la modification est bien enregistrée dans `players.json`.
4. Sans être connecté, essayer `POST /api/save-players` (curl ou navigateur) :
   doit retourner 401.
5. Sur Netlify (si déployé) : vérifier que la lecture fonctionne, et qu'une
   tentative d'écriture retourne 501 avec le message explicite, sans perte silencieuse.
6. Déployer `firestore.rules` dans la console Firebase
   (Firestore > Règles > Publier) et vérifier que l'écriture directe depuis
   le navigateur est bien refusée.
7. Tester le thème clair/sombre et le responsive mobile, surtout les boutons
   `.remove-btn` / `.player-btn` dont le CSS a été retouché.
