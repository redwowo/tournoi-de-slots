// Tests minimaux : admin-token (create/verify, expiré, signature invalide) et requireAdmin.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.ADMIN_PANEL_CODE = 'code-test-123';
process.env.ADMIN_PANEL_TOKEN_SECRET = 'secret-test-123-au-moins-16';
const {
  createAdminToken, verifyAdminToken, getAdminPanelCode, requireAdmin, requireAdminNetlify
} = require('../admin-token');

test('getAdminPanelCode retourne la variable d environnement', () => {
  assert.equal(getAdminPanelCode(), 'code-test-123');
});
test('create/verify : un token valide est accepté', () => {
  const { token, expiresAt } = createAdminToken();
  const r = verifyAdminToken(token);
  assert.equal(r.valid, true);
  assert.equal(r.expiresAt, expiresAt);
});
test('token expiré refusé', () => {
  const { token } = createAdminToken({ expiresInSeconds: 1 });
  const r = verifyAdminToken(token, { now: Date.now() + 60_000 });
  assert.equal(r.valid, false);
  assert.equal(r.reason, 'expired');
});
test('signature invalide refusée', () => {
  const { token } = createAdminToken();
  const [payload] = token.split('.');
  const r = verifyAdminToken(payload + '.signature-invalide');
  assert.equal(r.valid, false);
  assert.equal(r.reason, 'invalid_signature');
});
test('token manquant refusé', () => {
  assert.deepEqual(verifyAdminToken(null), { valid: false, reason: 'missing_token' });
  assert.deepEqual(verifyAdminToken(''), { valid: false, reason: 'missing_token' });
});
test('sans variables d environnement, getAdminPanelCode échoue clairement (production)', () => {
  delete process.env.ADMIN_PANEL_CODE;
  delete process.env.ADMIN_PANEL_TOKEN_SECRET;
  delete process.env.NODE_ENV;
  delete require.cache[require.resolve('../admin-token')];
  const fresh = require('../admin-token');
  assert.throws(() => fresh.getAdminPanelCode(), /ADMIN_PANEL_CODE/);
  assert.throws(() => fresh.getAdminTokenSecret(), /ADMIN_PANEL_TOKEN_SECRET/);
  // Restaurer pour les tests suivants
  process.env.ADMIN_PANEL_CODE = 'code-test-123';
  process.env.ADMIN_PANEL_TOKEN_SECRET = 'secret-test-123-au-moins-16';
});
function mockRes() {
  return { statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
}
test('requireAdmin : 401 sans token, 200 avec Bearer valide', () => {
  const res1 = mockRes();
  let nextCalled = false;
  requireAdmin({ headers: {}, body: {} }, res1, () => { nextCalled = true; });
  assert.equal(res1.statusCode, 401);
  assert.equal(nextCalled, false);
  const { token } = createAdminToken();
  const res2 = mockRes();
  requireAdmin({ headers: { authorization: 'Bearer ' + token }, body: {} }, res2, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});
test('requireAdmin : cookie admin_token accepté', () => {
  const { token } = createAdminToken();
  let nextCalled = false;
  requireAdmin({ headers: { cookie: 'admin_token=' + encodeURIComponent(token) }, body: {} }, mockRes(), () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});
test('requireAdminNetlify : 401 sans token, null avec token valide', () => {
  const r1 = requireAdminNetlify({ httpMethod: 'POST', headers: {}, body: '{}' });
  assert.equal(r1.statusCode, 401);
  const { token } = createAdminToken();
  const r2 = requireAdminNetlify({ httpMethod: 'POST', headers: { cookie: 'admin_token=' + token }, body: '{}' });
  assert.equal(r2, null);
});
