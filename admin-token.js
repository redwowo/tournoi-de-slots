// admin-token.js — authentification admin.
// SÉCURITÉ : aucun secret par défaut en production.
// Exige ADMIN_PANEL_CODE et ADMIN_PANEL_TOKEN_SECRET en variables d'environnement.
// Un défaut dev n'est autorisé que si NODE_ENV=development ET ALLOW_DEV_DEFAULTS=1,
// avec un avertissement explicite. En production, l'absence de ces variables
// fait échouer getAdminPanelCode()/getAdminTokenSecret() avec une erreur claire.
const crypto = require('crypto');
const DEFAULT_ADMIN_SESSION_SECONDS = 30 * 60;
function isDevDefaultsAllowed() {
  return process.env.NODE_ENV === 'development' && process.env.ALLOW_DEV_DEFAULTS === '1';
}
function getAdminPanelCode() {
  const code = process.env.ADMIN_PANEL_CODE;
  if (code) return code;
  if (isDevDefaultsAllowed()) {
    console.warn('[ADMIN] AVERTISSEMENT : utilisation du code admin de développement (ALLOW_DEV_DEFAULTS=1). Ne jamais utiliser en production.');
    return 'dev-only-change-me';
  }
  throw new Error('Configuration admin manquante : définissez ADMIN_PANEL_CODE (voir .env.example).');
}
function getAdminTokenSecret() {
  const secret = process.env.ADMIN_PANEL_TOKEN_SECRET;
  if (secret) return secret;
  if (isDevDefaultsAllowed()) {
    console.warn('[ADMIN] AVERTISSEMENT : utilisation du secret de token de développement (ALLOW_DEV_DEFAULTS=1). Ne jamais utiliser en production.');
    return 'dev-only-token-secret-change-me';
  }
  throw new Error('Configuration admin manquante : définissez ADMIN_PANEL_TOKEN_SECRET (voir .env.example).');
}
function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input));
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
function base64UrlDecode(input) {
  const normalized = String(input).replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLength), 'base64');
}
function signTokenPart(payloadB64, secret) {
  return base64UrlEncode(crypto.createHmac('sha256', secret).update(payloadB64).digest());
}
function createAdminToken({ expiresInSeconds = DEFAULT_ADMIN_SESSION_SECONDS } = {}) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresAtSeconds = nowSeconds + expiresInSeconds;
  const payload = { iat: nowSeconds, exp: expiresAtSeconds, nonce: crypto.randomBytes(16).toString('hex') };
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const signatureB64 = signTokenPart(payloadB64, getAdminTokenSecret());
  return { token: `${payloadB64}.${signatureB64}`, expiresAt: expiresAtSeconds * 1000, expiresInSeconds };
}
function verifyAdminToken(token, { now = Date.now() } = {}) {
  if (!token || typeof token !== 'string') return { valid: false, reason: 'missing_token' };
  const [payloadB64, signatureB64] = token.split('.');
  if (!payloadB64 || !signatureB64) return { valid: false, reason: 'invalid_format' };
  let expectedSig;
  try { expectedSig = signTokenPart(payloadB64, getAdminTokenSecret()); }
  catch (e) { return { valid: false, reason: 'config_error' }; }
  const sigBuf = Buffer.from(signatureB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return { valid: false, reason: 'invalid_signature' };
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return { valid: false, reason: 'invalid_signature' };
  let payload;
  try { payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')); }
  catch (error) { return { valid: false, reason: 'invalid_payload' }; }
  const nowSeconds = Math.floor(now / 1000);
  if (!payload?.exp || typeof payload.exp !== 'number') return { valid: false, reason: 'missing_exp' };
  if (payload.exp <= nowSeconds) return { valid: false, reason: 'expired' };
  return { valid: true, payload, expiresAt: payload.exp * 1000 };
}
function parseCookies(cookieHeader) {
  const header = cookieHeader || '';
  return header.split(';').map(part => part.trim()).filter(Boolean).reduce((acc, part) => {
    const index = part.indexOf('=');
    if (index === -1) return acc;
    acc[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
    return acc;
  }, {});
}
function serializeCookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  if (options.maxAge != null) parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
  if (options.expires) parts.push(`Expires=${options.expires.toUTCString()}`);
  parts.push(`Path=${options.path || '/'}`);
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
  return parts.join('; ');
}
function extractTokenFromRequest(req) {
  const auth = req?.headers?.authorization || req?.headers?.Authorization || '';
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  const cookies = parseCookies(req?.headers?.cookie);
  return cookies.admin_token || req?.body?.token || null;
}
function requireAdmin(req, res, next) {
  let result;
  try { result = verifyAdminToken(extractTokenFromRequest(req)); }
  catch (e) { result = { valid: false, reason: 'config_error' }; }
  if (!result.valid) {
    const status = result.reason === 'config_error' ? 500 : 401;
    return res.status(status).json({ success: false, valid: false, error: result.reason === 'config_error' ? 'Configuration admin manquante sur le serveur' : 'Authentification admin requise', reason: result.reason });
  }
  req.admin = result.payload;
  return next();
}
function extractTokenFromEvent(event) {
  const headers = {};
  Object.entries(event?.headers || {}).forEach(([k, v]) => { headers[String(k).toLowerCase()] = v; });
  const auth = headers.authorization || '';
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  const cookies = parseCookies(headers.cookie);
  if (cookies.admin_token) return cookies.admin_token;
  try { const body = JSON.parse(event?.body || '{}'); if (body?.token) return body.token; } catch (e) {}
  return null;
}
function verifyAdminEvent(event) { return verifyAdminToken(extractTokenFromEvent(event)); }
function requireAdminNetlify(event) {
  const result = verifyAdminEvent(event);
  if (result.valid) return null;
  return {
    statusCode: result.reason === 'config_error' ? 500 : 401,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify({ success: false, valid: false, error: result.reason === 'config_error' ? 'Configuration admin manquante sur le serveur' : 'Authentification admin requise', reason: result.reason })
  };
}
module.exports = {
  DEFAULT_ADMIN_SESSION_SECONDS, getAdminPanelCode, getAdminTokenSecret,
  createAdminToken, verifyAdminToken, parseCookies, serializeCookie,
  extractTokenFromRequest, requireAdmin, extractTokenFromEvent, verifyAdminEvent, requireAdminNetlify
};
