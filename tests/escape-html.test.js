const test = require('node:test');
const assert = require('node:assert/strict');
const escapeHtml = require('../shared/escape-html');
test('escapeHtml échappe < > & " \'', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  assert.equal(escapeHtml("a'b"), 'a&#39;b');
  assert.equal(escapeHtml('a&b'), 'a&amp;b');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(42), '42');
});
test('config catégories centralisée : 3 catégories joueurs', () => {
  const { CATEGORIES, getDefaultCategories } = require('../config/categories');
  assert.ok(CATEGORIES['Hacksaw Gaming']);
  assert.ok(CATEGORIES['Nolimit City']);
  assert.ok(CATEGORIES['Pragmatic Play']);
  assert.deepEqual(Object.keys(getDefaultCategories()), ['Hacksaw Gaming', 'Nolimit City', 'Pragmatic Play']);
});
