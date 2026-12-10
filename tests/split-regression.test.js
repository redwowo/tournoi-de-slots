// tests/split-regression.test.js — tests de non-régression du découpage des fichiers géants.
// Vérifie que la découpe (tournament-app.js -> tournament/*.js, admin-panel.js ->
// admin/*.js, styles.css -> styles/*.css) n'a rien cassé : le code est identique
// (concaténation vérifiée par SHA256), les pages chargent tous leurs assets,
// chaque fonction appelée en onclick existe, et aucune déclaration de premier
// niveau n'est dupliquée dans un même ensemble de scripts chargés ensemble.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execSync, spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Empreintes SHA256 des fichiers originaux (version corrigée, avant découpe).
// NOTE VÉRIFICATION 2026-12-10 : l'empreinte tournament a été mise à jour
// (b7711a54…) car la vérification a corrigé 3 bugs bloquants dans les morceaux
// tournament-firebase.js (bracket affiché en local avant Firestore, updateTournamentState
// qui ne lève plus, garde db null, création Firestore bornée à 8 s) et
// tournament-random.js (garde db null sur onSnapshot).
// Le reste de la concaténation reste identique à l'original.
// NOTE VÉRIFICATION 2026-12-10 (suite) : l'empreinte admin a été mise à jour
// (4acb0699…) car la vérification a corrigé dans admin-players.js un écart de
// persistance : ajouter/modifier/supprimer un joueur n'écrivait que dans
// Firestore + localStorage, jamais dans players.json (contrairement aux
// catégories). Les trois flux synchronisent désormais le serveur en
// « best effort » (addPlayerToServer / updatePlayerToServer /
// deletePlayerFromServer, ajoutés à admin-players-manager.js, qui n'est pas
// dans cette concaténation). Le reste de la concaténation reste identique.
// SHA mis à jour le 2026-12-10 (correctif lancement de tournoi) : initBracket()
// n'écrase plus le bracket restauré, lancerNouveauTournoi ne recharge plus
// la page (replaceState), et /tournoi/<id> se charge depuis Firestore avec
// repli localStorage (tournament-random.js, tournament-firebase.js).
const EXPECTED = {
  tournament: 'd5aec5dcc7bb26816326a2af017e7ecc2e164e596d6bff57a716e23d1145948d',
  admin: '4acb06995259f996ea8a8881339b55c1c4dc8f7e2e9a0c2412a3ce805ad464c2',
  // SHA mis à jour le 2026-12-10 : les deux cartes (Tournoi et Bonus Hunt) en plein fond, classe .mode-card--cover.
  css: '50570c0a742e31621d2f054138cba356de738722c0159edf791805ec9672ef3f',
};
const TOURNAMENT_ORDER = ['tournament-state.js', 'tournament-players.js', 'tournament-dialogs.js', 'tournament-bracket.js', 'tournament-draw.js', 'tournament-random.js', 'tournament-firebase.js'];
const ADMIN_ORDER = ['admin-init.js', 'admin-tournaments.js', 'admin-categories.js', 'admin-players.js', 'admin-purge-history.js', 'admin-bonushunts.js'];
const CSS_ORDER = ['styles-base.css', 'styles-modals.css', 'styles-random-slot.css', 'styles-random-slot-inputs.css', 'styles-tournament.css', 'styles-bonus-hunt.css', 'styles-bonus-hunt-dark.css', 'styles-bonus-hunt-fixes.css', 'styles-spectator-share.css'];

function concatWithoutHeader(relPaths) {
  const parts = relPaths.map((p) => {
    const lines = fs.readFileSync(path.join(ROOT, p), 'utf8').split('\n');
    // Première ligne = en-tête de découpe (commentaire), on l'exclut.
    assert.match(lines[0], /découpé : partie \d+\/\d+/, `${p} doit porter un en-tête de découpe`);
    return lines.slice(1).join('\n');
  });
  return parts.join('');
}

test('concaténation des morceaux = fichier original (tournament-app.js)', () => {
  const got = sha256(concatWithoutHeader(TOURNAMENT_ORDER.map((f) => `tournament/${f}`)));
  assert.equal(got, EXPECTED.tournament, 'le code de tournament/*.js doit être identique à tournament-app.js');
});

test('concaténation des morceaux = fichier original (admin-panel.js)', () => {
  const got = sha256(concatWithoutHeader(ADMIN_ORDER.map((f) => `admin/${f}`)));
  assert.equal(got, EXPECTED.admin, 'le code de admin/*.js doit être identique à admin-panel.js');
});

test('concaténation des morceaux = fichier original (styles.css)', () => {
  const got = sha256(concatWithoutHeader(CSS_ORDER.map((f) => `styles/${f}`)));
  assert.equal(got, EXPECTED.css, 'le CSS de styles/*.css doit être identique à styles.css');
});

test('les anciens fichiers géants ont bien disparu', () => {
  for (const f of ['tournament-app.js', 'admin-panel.js', 'styles.css']) {
    assert.equal(fs.existsSync(path.join(ROOT, f)), false, `${f} ne doit plus exister`);
  }
});

test('node --check sur tous les fichiers JS du projet', () => {
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.js')) files.push(p);
    }
  };
  walk(ROOT);
  assert.ok(files.length > 20, `assez de fichiers JS à vérifier (trouvés : ${files.length})`);
  const failures = [];
  for (const f of files) {
    try { execSync(`node --check ${JSON.stringify(f)}`, { stdio: 'pipe' }); }
    catch { failures.push(path.relative(ROOT, f)); }
  }
  assert.deepEqual(failures, [], 'tous les JS doivent passer node --check');
});

// ---------- Helpers pour l'analyse des pages HTML ----------
function localAssets(html) {
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  const styles = [...html.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((m) => m[1]);
  return { scripts, styles };
}
function isLocal(url) { return url && !url.startsWith('http') && !url.startsWith('//') && !url.startsWith('data:'); }
function resolveLocal(url) { return path.join(ROOT, url.replace(/^\//, '')); }

function topLevelDecls(js, { allowIndented = false } = {}) {
  const ws = allowIndented ? '\\s*' : '';
  const funcs = new Set([...js.matchAll(new RegExp(`^${ws}(?:async\\s+)?function\\s+([A-Za-z_$][\\w$]*)\\s*\\(`, 'gm'))].map((m) => m[1]));
  const vars = new Set([...js.matchAll(new RegExp(`^${ws}(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)`, 'gm'))].map((m) => m[1]));
  return { funcs, vars };
}

const HTML_FILES = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));

test('tous les <script src> et <link stylesheet> locaux existent', () => {
  const missing = [];
  for (const htmlFile of HTML_FILES) {
    const html = read(htmlFile);
    const { scripts, styles } = localAssets(html);
    for (const url of [...scripts, ...styles]) {
      if (isLocal(url) && !fs.existsSync(resolveLocal(url))) missing.push(`${htmlFile} -> ${url}`);
    }
  }
  assert.deepEqual(missing, [], 'aucun asset local manquant');
});

test('aucune référence aux anciens fichiers géants dans les HTML', () => {
  for (const htmlFile of HTML_FILES) {
    const html = read(htmlFile);
    assert.doesNotMatch(html, /["']\/?(?:tournament-app\.js|admin-panel\.js|styles\.css)["']/, `${htmlFile} ne doit plus référencer les anciens fichiers`);
  }
});

test('ordre de chargement des morceaux dans tournoi.html et admin-panel.html', () => {
  const tournoi = read('tournoi.html');
  const tourScripts = [...tournoi.matchAll(/tournament\/([a-z-]+\.js)/g)].map((m) => m[1]);
  assert.deepEqual(tourScripts, TOURNAMENT_ORDER, 'ordre tournament/*.js dans tournoi.html');
  const admin = read('admin-panel.html');
  const admScripts = [...admin.matchAll(/admin\/([a-z-]+\.js)/g)].map((m) => m[1]);
  assert.deepEqual(admScripts, ADMIN_ORDER, 'ordre admin/*.js dans admin-panel.html');
  const cssLinks = [...tournoi.matchAll(/styles\/([a-z-]+\.css)/g)].map((m) => m[1]);
  assert.deepEqual(cssLinks, CSS_ORDER, 'ordre styles/*.css dans tournoi.html');
});

test('chaque fonction appelée en onclick existe dans les scripts de la page', () => {
  // Identifiants connus qui ne sont pas des fonctions globales du projet.
  const ALLOW = new Set(['document', 'window', 'location', 'console', 'event', 'this', 'localStorage']);
  const problems = [];
  for (const htmlFile of HTML_FILES) {
    const html = read(htmlFile);
    const { scripts } = localAssets(html);
    // Sources de déclarations : scripts locaux chargés + scripts inline de la page.
    let sources = '';
    for (const url of scripts) {
      if (isLocal(url) && fs.existsSync(resolveLocal(url))) sources += `\n${fs.readFileSync(resolveLocal(url), 'utf8')}`;
    }
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) sources += `\n${m[1]}`;
    // Les scripts inline des pages sont indentés : on accepte les déclarations
    // indentées ici (la vérification d'existence tolère la sur-approximation ;
    // le test navigateur vérifie ensuite le comportement réel).
    const { funcs } = topLevelDecls(sources, { allowIndented: true });
    // Méthodes d'objets connus (app.*, adminManager.*, ...) : on ne vérifie que la base.
    const oncliks = [...html.matchAll(/onclick="([^"]*)"/g)].map((m) => m[1]);
    for (const code of oncliks) {
      for (const m of code.matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)) {
        const name = m[1];
        if (ALLOW.has(name)) continue;
        // Appel de méthode : précédé de '.' ou de '?.' -> base vérifiée ailleurs, on ignore.
        const idx = code.indexOf(m[0]);
        const before = code.slice(Math.max(0, idx - 2), idx);
        if (before.endsWith('.') || before.endsWith('?.')) continue;
        if (!funcs.has(name)) problems.push(`${htmlFile}: onclick "${code}" -> fonction inconnue "${name}"`);
      }
      // Identifiants passés en argument (ex. clearAllData dans showConfirmDialog(..., clearAllData))
      for (const m of code.matchAll(/,\s*([A-Za-z_$][\w$]*)\s*\)/g)) {
        if (!ALLOW.has(m[1]) && !funcs.has(m[1])) problems.push(`${htmlFile}: onclick "${code}" -> identifiant inconnu "${m[1]}"`);
      }
    }
  }
  assert.deepEqual(problems, [], 'toutes les fonctions onclick doivent exister');
});

test('pas de déclaration de premier niveau dupliquée dans un même ensemble de scripts', () => {
  const pageScripts = {
    'tournoi.html': ['config/firebase-config.js', 'config/categories.js', 'shared/escape-html.js', ...TOURNAMENT_ORDER.map((f) => `tournament/${f}`), 'admin-auth.js'],
    'admin-panel.html': ['config/firebase-config.js', 'config/categories.js', 'shared/escape-html.js', 'admin-auth.js', 'admin-manager.js', 'admin-bonushunt-manager.js', 'admin-players-manager.js', ...ADMIN_ORDER.map((f) => `admin/${f}`)],
  };
  const problems = [];
  for (const [page, files] of Object.entries(pageScripts)) {
    const seenFuncs = new Map();
    const seenVars = new Map();
    for (const f of files) {
      const p = path.join(ROOT, f);
      if (!fs.existsSync(p)) { problems.push(`${page}: fichier manquant ${f}`); continue; }
      const { funcs, vars } = topLevelDecls(fs.readFileSync(p, 'utf8'));
      for (const fn of funcs) {
        if (seenFuncs.has(fn)) problems.push(`${page}: fonction "${fn}" déclarée dans ${seenFuncs.get(fn)} et ${f}`);
        else seenFuncs.set(fn, f);
      }
      for (const v of vars) {
        if (seenVars.has(v)) problems.push(`${page}: variable "${v}" déclarée dans ${seenVars.get(v)} et ${f}`);
        else seenVars.set(v, f);
      }
    }
  }
  assert.deepEqual(problems, [], 'aucun doublon de déclaration dans un ensemble de scripts chargés ensemble');
});

// ---------- Test serveur (fumée) ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const r = await fetch(url); if (r.status) return true; } catch { /* pas encore démarré */ }
    await sleep(250);
  }
  return false;
}

test('serveur : pages, assets découpés et protection admin', { timeout: 60000 }, async () => {
  const env = { ...process.env, ADMIN_PANEL_CODE: 'test-code-2026', ADMIN_PANEL_TOKEN_SECRET: 'test-secret-2026-long-aleatoire', NODE_ENV: 'test' };
  const server = spawn('node', ['server.js'], { cwd: ROOT, env, stdio: 'pipe' });
  try {
    assert.ok(await waitForServer('http://localhost:3000/api/players'), 'le serveur doit démarrer');
    const get = async (p) => fetch(`http://localhost:3000${p}`).then((r) => r.status);
    assert.equal(await get('/api/players'), 200, 'GET /api/players');
    assert.equal(await get('/'), 200, 'GET /');
    assert.equal(await get('/tournoi.html'), 200, 'GET /tournoi.html');
    assert.equal(await get('/tournoi/test123'), 200, 'GET /tournoi/:id');
    assert.equal(await get('/bonus-hunt.html'), 200, 'GET /bonus-hunt.html');
    assert.equal(await get('/admin-login.html'), 200, 'GET /admin-login.html');
    for (const f of TOURNAMENT_ORDER) assert.equal(await get(`/tournament/${f}`), 200, `GET /tournament/${f}`);
    for (const f of ADMIN_ORDER) assert.equal(await get(`/admin/${f}`), 200, `GET /admin/${f}`);
    for (const f of CSS_ORDER) assert.equal(await get(`/styles/${f}`), 200, `GET /styles/${f}`);
    // Admin : redirection sans token (fetch suit la redirection -> 200 sur login ; on vérifie sans suivi)
    const noFollow = await fetch('http://localhost:3000/admin-panel.html', { redirect: 'manual' });
    assert.equal(noFollow.status, 302, 'GET /admin-panel.html sans token -> redirection');
    // Écritures sans token -> 401
    for (const [path_, body] of [['/api/save-players', { players: {} }], ['/api/save-categories', { categories: {} }], ['/api/add-player', { category: 'Hacksaw Gaming', name: 'Test' }]]) {
      const r = await fetch(`http://localhost:3000${path_}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      assert.equal(r.status, 401, `POST ${path_} sans token -> 401`);
    }
    // Login puis écriture avec cookie -> 200 (on restaure players.json ensuite via le test lui-même)
    const before = fs.readFileSync(path.join(ROOT, 'players.json'), 'utf8');
    const login = await fetch('http://localhost:3000/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: 'test-code-2026' }) });
    assert.equal(login.status, 200, 'login admin avec le bon code');
    const cookie = login.headers.get('set-cookie');
    assert.ok(cookie && cookie.includes('admin_token='), 'cookie admin_token reçu');
    const ok = await fetch('http://localhost:3000/api/save-players', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie.split(';')[0] }, body: JSON.stringify({ players: JSON.parse(before) }) });
    assert.equal(ok.status, 200, 'POST /api/save-players avec cookie valide -> 200');
    fs.writeFileSync(path.join(ROOT, 'players.json'), before);
  } finally {
    server.kill('SIGTERM');
  }
});
