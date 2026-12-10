// shared/escape-html.js — helper XSS partagé (navigateur + Node).
(function (root, factory) {
  const fn = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = fn; module.exports.escapeHtml = fn; }
  else { root.escapeHtml = fn; }
})(typeof self !== 'undefined' ? self : this, function () {
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  return escapeHtml;
});
