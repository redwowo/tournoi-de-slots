const path = require('path');
const fs = require('fs');
const { playersJsonStore, playersJsonPath, ensurePlayersJsonExists } = require('./_players-json-api');
const { debugLog } = require('../../shared/logger');
const { getDefaultCategories } = require('../../config/categories');

function getCommonHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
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

exports.handler = async (event) => {
  debugLog('[GET /api/players] Starting request handler');
  debugLog('[GET /api/players] HTTP Method:', event.httpMethod);
  debugLog('[GET /api/players] Path:', event.path);
  
  if (event.httpMethod === 'OPTIONS') {
    debugLog('[GET /api/players] Handling CORS preflight');
    return {
      statusCode: 200,
      headers: getCommonHeaders(),
      body: ''
    };
  }

  if (event.httpMethod !== 'GET') {
    debugLog('[GET /api/players] Method not allowed:', event.httpMethod);
    return jsonResponse(405, {
      success: false,
      error: 'Method not allowed. Use GET.'
    });
  }

  try {
    debugLog('[GET /api/players] Reading players.json...');
    
    // Lecture seule : ne jamais créer/écrire players.json sur Netlify.
    ensurePlayersJsonExists();
    
    const categories = playersJsonStore.readPlayersJson(playersJsonPath);
    
    // Transform to match expected format
    const response = {
      categories,
      players: {}
    };
    
    // Build players object with just the names
    Object.entries(categories).forEach(([categoryName, category]) => {
      response.players[categoryName] = category.players.map(player => player.name);
    });
    
    debugLog('[GET /api/players] ✓ Success');
    return jsonResponse(200, response);
  } catch (error) {
    console.error('[GET /api/players] ❌ ERROR:', error.message);
    return jsonResponse(500, {
      success: false,
      error: 'Impossible de récupérer les données des joueurs'
    });
  }
};