const path = require('path');
const fs = require('fs');

const playersJsonStore = require('../../players-json-store');
const { debugLog } = require('../../shared/logger');
const { getDefaultCategories } = require('../../config/categories');
const { requireAdminNetlify } = require('../../admin-token');

// PERSISTANCE — voir README_CORRECTIONS.md §4.
// En local : players.json est la source persistante.
// Sur Netlify (Lambda) : le système de fichiers est éphémère. /tmp ne persiste PAS
// entre les invocations. La lecture se fait donc depuis le bundle (players.json inclus
// via netlify.toml). L'ÉCRITURE est refusée explicitement (501) tant que Firestore
// n'est pas branché comme source persistante — aucune perte de données silencieuse.
const isNetlify = !!(process.env.LAMBDA_TASK_ROOT || process.env.AWS_LAMBDA_FUNCTION_NAME);
const NETLIFY_WRITE_ERROR = 'Écriture non persistante sur Netlify : players.json est en lecture seule dans le bundle. Déployez la persistance Firestore (voir README_CORRECTIONS.md) ou utilisez le serveur Express local pour modifier les joueurs/catégories.';
function getBundledPlayersJsonPath() {
  const candidates = [
    process.env.LAMBDA_TASK_ROOT ? require('path').join(process.env.LAMBDA_TASK_ROOT, 'players.json') : null,
    require('path').resolve(__dirname, '../../players.json'),
    require('path').resolve(__dirname, '../players.json')
  ].filter(Boolean);
  for (const c of candidates) { if (require('fs').existsSync(c)) return c; }
  return candidates[1];
}
const playersJsonPath = isNetlify ? getBundledPlayersJsonPath() : require('path').resolve(__dirname, '../../players.json');
const defaultData = getDefaultCategories();

function ensurePlayersJsonExists() {
  // Lecture seule sur Netlify : on vérifie juste que le bundle est lisible.
  // Aucune création dans /tmp, aucune écriture déguisée en persistance.
  if (isNetlify) {
    if (!require('fs').existsSync(playersJsonPath)) throw new Error('players.json introuvable dans le bundle Netlify');
    return;
  }
  if (!require('fs').existsSync(playersJsonPath)) {
    require('fs').writeFileSync(playersJsonPath, JSON.stringify(defaultData, null, 2));
  }
}

function getCommonHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    ...extra
  };
}

function jsonResponse(statusCode, body, extraHeaders) {
  return {
    statusCode,
    headers: getCommonHeaders(extraHeaders),
    body: JSON.stringify(body)
  };
}

function parseBody(event) {
  if (!event.body) return {};
  try {
    return JSON.parse(event.body);
  } catch (error) {
    const err = new Error('Body JSON invalide');
    err.statusCode = 400;
    throw err;
  }
}

async function handlePlayersJsonRequest(event, action, { successMessage } = {}) {
  debugLog('[handlePlayersJsonRequest] Starting request handler');
  debugLog('[handlePlayersJsonRequest] HTTP Method:', event.httpMethod);
  debugLog('[handlePlayersJsonRequest] Path:', event.path);
  
  if (event.httpMethod === 'OPTIONS') {
    debugLog('[handlePlayersJsonRequest] Handling CORS preflight');
    return {
      statusCode: 200,
      headers: getCommonHeaders(),
      body: ''
    };
  }

  if (event.httpMethod !== 'POST') {
    debugLog('[handlePlayersJsonRequest] Method not allowed:', event.httpMethod);
    return jsonResponse(405, {
      success: false,
      error: 'Method not allowed'
    });
  }

  // Toutes les fonctions qui passent par ici sont des écritures : auth admin obligatoire.
  const authError = requireAdminNetlify(event);
  if (authError) return authError;
  if (isNetlify) {
    return jsonResponse(501, { success: false, error: NETLIFY_WRITE_ERROR });
  }
  try {
    debugLog('[handlePlayersJsonRequest] Ensuring players.json exists...');
    ensurePlayersJsonExists();
    
    debugLog('[handlePlayersJsonRequest] Parsing request body...');
    const payload = parseBody(event);
    debugLog('[handlePlayersJsonRequest] Parsed payload:', JSON.stringify(payload));
    
    debugLog('[handlePlayersJsonRequest] Executing action...');
    const result = await action(payload);
    debugLog('[handlePlayersJsonRequest] Action result:', JSON.stringify(result));

    debugLog('[handlePlayersJsonRequest] ✓ Success');
    return jsonResponse(200, {
      success: true,
      message: successMessage,
      ...(result || {})
    });
  } catch (error) {
    console.error('[handlePlayersJsonRequest] ❌ ERROR:', error.message);
    console.error('[handlePlayersJsonRequest] Error statusCode:', error.statusCode);
    console.error('[handlePlayersJsonRequest] Error stack:', error.stack);
    return jsonResponse(Number(error.statusCode) || 500, {
      success: false,
      error: error.message || 'Erreur serveur'
    });
  }
}

module.exports = {
  playersJsonStore,
  playersJsonPath,
  handlePlayersJsonRequest,
  ensurePlayersJsonExists,
  isNetlify,
  NETLIFY_WRITE_ERROR,
  getBundledPlayersJsonPath
};
