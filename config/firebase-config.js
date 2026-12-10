// config/firebase-config.js — SOURCE UNIQUE de la config Firebase web.
// Cette clé apiKey est un identifiant public côté navigateur (normale pour Firebase web) :
// la sécurité repose sur firestore.rules, pas sur le secret de cette clé.
// Ne pas dupliquer cette config dans d'autres fichiers.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  else { root.FIREBASE_CONFIG = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  return {
    apiKey: "AIzaSyD5Q8v9v0H3p6yS3k5l3N1d0Z4H9rF3pQ",
    authDomain: "tournoi-de-slots.firebaseapp.com",
    projectId: "tournoi-de-slots",
    storageBucket: "tournoi-de-slots.appspot.com",
    messagingSenderId: "834358073654",
    appId: "1:834358073654:web:6d935be1322c9450e37b97",
    measurementId: "G-MZKD5K781T"
  };
});
