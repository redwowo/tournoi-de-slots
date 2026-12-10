// shared/logger.js — logger debug : console.log uniquement en dev / si DEBUG=1.
// console.error reste toujours actif pour les vraies erreurs.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  else { root.debugLog = api.debugLog; root.__DEBUG__ = api.isDebug(); }
})(typeof self !== 'undefined' ? self : this, function () {
  function isDebug() {
    try {
      if (typeof process !== 'undefined' && process.env) {
        return process.env.NODE_ENV === 'development' || process.env.DEBUG === '1' || process.env.DEBUG === 'true';
      }
    } catch (e) {}
    try { if (typeof window !== 'undefined') return Boolean(window.__DEBUG__); } catch (e) {}
    return false;
  }
  function debugLog() { if (isDebug()) { console.log.apply(console, arguments); } }
  return { debugLog, isDebug };
});
