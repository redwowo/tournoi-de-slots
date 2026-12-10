// config/categories.js — SOURCE UNIQUE des catégories et des logos fournisseurs.
// Utilisé côté serveur (Node, require) et côté navigateur (window.TOURNOI_CATEGORIES).
// Ne pas dupliquer ces valeurs dans d'autres fichiers : modifier ce fichier uniquement.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  else { root.TOURNOI_CATEGORIES = api.CATEGORIES; root.PROVIDER_ARTWORKS = api.PROVIDER_ARTWORKS; root.getDefaultCategory = api.getDefaultCategory; }
})(typeof self !== 'undefined' ? self : this, function () {
  const CATEGORIES = {
    'Hacksaw Gaming': { color: '#101820', imagePath: '/hacksawlogo.png', slugPrefix: 'hacksaw-gaming-' },
    'Nolimit City': { color: '#ffd100', imagePath: '/nolimitcitylogo.png', slugPrefix: 'nolimit-city-' },
    'Pragmatic Play': { color: '#ff6f00', imagePath: '/pragmaticplaylogo.png', slugPrefix: 'pragmatic-play-' },
    'BGaming': { color: '#0ea5e9', imagePath: '/BGaminglogo.png', slugPrefix: 'bgaming-' }
  };
  // Catégories présentes dans players.json par défaut (BGaming n'y est pas une catégorie de joueurs, juste un fournisseur bonus hunt).
  const DEFAULT_PLAYER_CATEGORIES = ['Hacksaw Gaming', 'Nolimit City', 'Pragmatic Play'];
  const PROVIDER_ARTWORKS = {
    'hacksaw': '/hacksawlogo.png', 'hacksaw gaming': '/hacksawlogo.png',
    'pragmatic': '/pragmaticplaylogo.png', 'pragmatic play': '/pragmaticplaylogo.png',
    'nolimit': '/nolimitcitylogo.png', 'nolimit city': '/nolimitcitylogo.png',
    'bgaming': '/BGaminglogo.png', 'relax': '/slot.png', 'relax gaming': '/slot.png', 'push gaming': '/slot.png'
  };
  function getDefaultCategory(name) { return CATEGORIES[name] || { color: '#4b5563', imagePath: '' }; }
  function getDefaultCategories() {
    const out = {};
    DEFAULT_PLAYER_CATEGORIES.forEach(function (name) { out[name] = { color: CATEGORIES[name].color, imagePath: CATEGORIES[name].imagePath, players: [] }; });
    return out;
  }
  return { CATEGORIES, DEFAULT_PLAYER_CATEGORIES, PROVIDER_ARTWORKS, getDefaultCategory, getDefaultCategories };
});
