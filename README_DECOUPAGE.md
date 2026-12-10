# Découpage des fichiers géants — Tournoi de Slots

Version découpée à partir de `tournoi-de-slots-fixed/` (version déjà corrigée
côté sécurité). Aucun changement de fonctionnalité, aucun changement visuel :
le code a été déplacé, pas réécrit.

## Pourquoi ce découpage est sûr

Le projet utilise des scripts classiques (`<script src="...">`), pas des modules.
Dans ce mode, les `function` déclarées et les `let`/`const` de premier niveau
sont partagés entre tous les scripts chargés, dans l'ordre de chargement.
La découpe est donc **mécanique** : chaque fichier d'origine a été coupé
uniquement à des frontières de déclarations de premier niveau, dans l'ordre
d'origine, sans modifier une seule ligne de code.

Preuve : la concaténation des morceaux (sans la ligne d'en-tête ajoutée)
est **strictement identique** à l'original, vérifiée par SHA256
(voir `tests/split-regression.test.js`).

## Nouveaux fichiers

### `tournament-app.js` (2 921 lignes) → `tournament/` (7 fichiers, 286 à 561 lignes)

| Fichier | Contenu | Lignes |
|---|---|---|
| `tournament-state.js` | Objet global `TournamentApp`, URLs des machines, chargement des données (`players.json`, Firestore, `localStorage`), catégories | 286 |
| `tournament-players.js` | Dates Firestore, sauvegarde/chargement local, thème, ajout/suppression de joueurs, affichage joueurs et gagnants | 419 |
| `tournament-dialogs.js` | Suggestions, toasts, dialogues (confirmation, éliminations, réinitialisation, annulation), interface de sélection aléatoire | 516 |
| `tournament-bracket.js` | Bracket, affichage des matchs, vainqueurs, scores, réinitialisation, effacement des données | 561 |
| `tournament-draw.js` | Annulation de match, tirage au sort, placement aléatoire des joueurs | 295 |
| `tournament-random.js` | Slot aléatoire (accepter/refuser), mention légale, confettis, initialisation de l'application | 432 |
| `tournament-firebase.js` | Config Firebase, création de tournoi, `onAction`, mode spectateur | 419 |

Chargés dans cet ordre dans `tournoi.html`, à la place de `tournament-app.js`.

### `admin-panel.js` (2 013 lignes) → `admin/` (6 fichiers, 117 à 694 lignes)

| Fichier | Contenu | Lignes |
|---|---|---|
| `admin-init.js` | Initialisation, navigation, dashboard, minuteur de session, tri/recherche des slots | 498 |
| `admin-tournaments.js` | Gestion des tournois (liste, détail, édition, suppression, export, sélection) | 231 |
| `admin-categories.js` | Gestion des catégories et de leurs images | 694 |
| `admin-players.js` | Gestion des joueurs | 333 |
| `admin-purge-history.js` | Purge, historique, pagination, `escapeHtml` | 117 |
| `admin-bonushunts.js` | Gestion des bonus hunts, initialisation au chargement de la page | 146 |

Chargés dans cet ordre dans `admin-panel.html`, à la place de `admin-panel.js`.

### `styles.css` (5 578 lignes) → `styles/` (9 fichiers, 372 à 753 lignes)

| Fichier | Contenu | Lignes |
|---|---|---|
| `styles-base.css` | Variables, base, sidebar, bracket, toasts | 658 |
| `styles-modals.css` | Modales, confirmation, réinitialisation, résultats | 753 |
| `styles-random-slot.css` | Sélection aléatoire, providers, animations | 594 |
| `styles-random-slot-inputs.css` | Champs numériques, suggestion, mentions, responsive | 372 |
| `styles-tournament.css` | Anciens tournois, menu, navigation, animations | 753 |
| `styles-bonus-hunt.css` | Mise en page bonus hunt, dashboard, formulaires | 726 |
| `styles-bonus-hunt-dark.css` | Bonus hunt, thème sombre | 514 |
| `styles-bonus-hunt-fixes.css` | Correctifs curseur/souris, formulaires, responsive | 526 |
| `styles-spectator-share.css` | Partage, spectateur, création bonus hunt | 691 |

Chargés dans cet ordre dans les 9 pages HTML (à la place de `styles.css`,
toujours avant `admin-styles.css` pour préserver la cascade).
Le nombre de `!important` est inchangé par la découpe (46, comme avant).

## HTML modifiés (uniquement les balises de chargement)

- `tournoi.html` : 1 script → 7 scripts `tournament/`.
- `admin-panel.html` : 1 script → 6 scripts `admin/`.
- 9 pages (`index.html`, `tournoi.html`, `tournois.html`, `spectate-tournoi.html`,
  `bonus-hunt.html`, `bonus-hunt-history.html`, `bonus-hunt-spectator.html`,
  `admin-login.html`, `admin-panel.html`) : 1 lien `styles.css` → 9 liens
  `styles/`, dans le même ordre. Les chemins relatifs (`styles/...`) de
  `tournois.html` et `spectate-tournoi.html` sont conservés tels quels.

## Un bug préexistant corrigé pendant la découpe

Le bouton « Exporter » de l'admin (`admin-panel.html`, `onclick="exportSelectedTournaments()"`)
appelait une fonction globale qui n'existait pas : `exportSelectedTournaments`
n'était qu'une méthode de la classe `AdminManager`. Le clic levait
`ReferenceError` et l'export ne fonctionnait pas. Correctif minimal dans
`admin-manager.js` : une fonction globale du même nom qui délègue à
l'instance `adminManager`. Détecté par `tests/split-regression.test.js`,
vérifié dans un vrai navigateur (le toast « Aucun tournoi sélectionné »
s'affiche, aucune erreur).

Non touché : la fonction `showAdminToast` est définie deux fois dans
`admin-manager.js` (contenu identique, la seconde écrase la première).
Préexistant, sans effet, laissé tel quel.

## Tests effectués (tous passés)

### 1. Tests automatisés — `npm test` : 22 tests, 22 passés, 0 échec

- 11 tests existants (admin-token, escapeHtml, config catégories).
- 11 nouveaux tests dans `tests/split-regression.test.js` :
  - concaténation des morceaux = original (SHA256) pour les 3 fichiers ;
  - les 3 anciens fichiers ont disparu ;
  - `node --check` sur tous les fichiers JS du projet ;
  - tous les `<script src>` et `<link stylesheet>` locaux existent ;
  - aucune référence aux anciens fichiers dans les HTML ;
  - ordre de chargement des morceaux dans `tournoi.html` et `admin-panel.html` ;
  - chaque fonction appelée en `onclick` existe dans les scripts de la page ;
  - aucune déclaration de premier niveau dupliquée dans un même ensemble
    de scripts chargés ensemble ;
  - serveur Express : pages et assets découpés en 200, `/admin-panel.html`
    sans token redirige (302), écritures sans token 401, login puis
    écriture avec cookie 200.

### 2. Test navigateur différentiel — Playwright + Chromium headless 159

Script : `/tmp/pwtest/browser-diff.mjs` (hors livrable).
Méthode : le serveur de la version **corrigée** (`fixed`) puis de la version
**découpée** (`split`) a été lancé, et les 8 pages ont été chargées dans
Chromium headless, avec comparaison des erreurs console, des `pageerror`,
des requêtes en échec, des fonctions globales, des éléments clés et des
styles calculés.

Résultat : **0 différence**, sauf 1 amélioration volontaire :
`exportSelectedTournaments` passe de `undefined` (fixed) à `function`
(split), et son appel affiche bien le toast.

Vérifié côté découpé : `window.TournamentApp` est un objet, `addPlayer`,
`lancerNouveauTournoi`, `setWinner`, `undoMatch`, `selectRandomSlot`,
`joinTournamentAsSpectator` sont des fonctions, 117 machines chargées
depuis `/players.json`, login admin OK, toutes les fonctions `render*`
de l'admin présentes, styles calculés identiques entre les deux versions.

### Limites du test navigateur (bac à sable, préexistantes, identiques dans les deux versions)

- Le bac à sable bloque les CDN externes (Google Fonts, `gstatic.com`
  Firebase, `cdn.jsdelivr.net` Chart.js, `unpkg.com` lucide :
  `ERR_TUNNEL_CONNECTION_FAILED`). Conséquence : `firebase is not defined`
  et `lucide is not defined` dans la console, et les chargements depuis
  Firestore échouent. **C'est identique dans la version corrigée et dans
  la version découpée** : ce n'est pas une régression, c'est l'environnement
  de test sans accès à ces CDN. Sur un poste avec internet, ces erreurs
  disparaissent.
- Le 401 sur `GET /api/admin/verify` quand on n'est pas connecté est
  normal : c'est la vérification de session de l'admin.

## Ce qui n'a pas été découpé (et pourquoi)

- `bonus-hunt-app.js` (1 580 lignes), `bonus-hunt-history.js` (772 lignes),
  `admin-players-manager.js` (866 lignes), `bonus-hunt-firebase.js` (613 lignes),
  `admin-manager.js` (627 lignes) : gros mais cohérents par fonctionnalité,
  et hors du périmètre demandé (les 3 fichiers géants).
- `admin-styles.css` (1 410 lignes) et `styles-gaming-animations.css` :
  non découpés, hors périmètre.

## Tests manuels restants pour Jean-Claude

1. Copier `.env.example` en `.env`, mettre un vrai code admin et un vrai
   secret, `npm install`, `npm test`, `npm start`.
2. Avec internet (CDN Firebase accessibles) : ouvrir l'accueil, créer un
   tournoi complet jusqu'à la victoire, tester le slot aléatoire, le bonus
   hunt, le mode spectateur et l'historique.
3. Dans l'admin : se connecter, modifier un joueur et une catégorie,
   exporter les tournois sélectionnés (bouton « Exporter »), vérifier
   que le fichier JSON se télécharge.
4. Vérifier le thème clair/sombre et l'affichage mobile.
5. Sur Netlify : définir les 2 variables d'environnement et déployer
   (les écritures Netlify retournent toujours un 501 explicite, comme
   dans la version corrigée — la migration Firestore complète n'est pas
   faite).
