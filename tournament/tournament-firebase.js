// tournament-app.js — découpé : partie 7/7 (Firebase, création tournoi, mode spectateur) — ordre de chargement à respecter, voir README_DECOUPAGE.md
const firebaseConfig = (typeof window !== 'undefined' && window.FIREBASE_CONFIG) ? window.FIREBASE_CONFIG : null;
if (!firebaseConfig) { console.error('Config Firebase manquante : chargez /config/firebase-config.js avant tournament-app.js'); }
if (firebaseConfig && typeof firebase !== 'undefined' && (!firebase.apps || firebase.apps.length === 0)) { firebase.initializeApp(firebaseConfig); }
const db = (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length) ? firebase.firestore() : null;

function generateTournamentId() {
  return Math.random().toString(36).substring(2, 10);
}

async function createTournament(initialState) {
  const id = generateTournamentId();
  await db.collection("tournois").doc(id).set({ state: initialState });
  
  // S'assurer qu'on n'est PAS en mode spectateur
  isSpectatorMode = false;
  localStorage.removeItem('spectatorMode');
  
  // Rediriger vers l'URL du tournoi (mode créateur)
  window.location.href = `/tournoi/${id}`;
}

function getTournamentIdFromUrl() {
  const match = window.location.pathname.match(/tournoi\/([a-z0-9]+)/i);
  return match ? match[1] : null;
}

const tournamentId = getTournamentIdFromUrl();
if (tournamentId) {
  db.collection("tournois").doc(tournamentId)
    .onSnapshot((doc) => {
      if (doc.exists) {
        const state = doc.data().state;
        // Ici, tu dois mettre à jour ton UI avec le state reçu
        updateTournamentUI(state);
      }
    });
}

async function updateTournamentState(newState) {
  const tournamentId = getTournamentIdFromUrl();
  if (tournamentId) {
    await db.collection("tournois").doc(tournamentId).update({ state: newState });
  }
}

// 1. Initialisation Firebase (voir plus haut)
// 2. Fonctions utilitaires (voir plus haut)

// 3. Création d'un tournoi (à appeler au bon moment)
function generateTournamentName() {
  const now = new Date();
  return "Tournoi du " + now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

async function lancerNouveauTournoi() {
  // Initialiser le bracket et placer les joueurs
  TournamentApp.tournamentStarted = true;
  initBracket();
  // Mélange temporaire pour le bracket uniquement
  const shuffled = [...TournamentApp.players];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  placePlayersRandomly(shuffled);

  // Cacher le message 'Slot ajoutés'
  const count = document.getElementById('count');
  if (count) count.style.display = 'none';

  // Transforme matches en objet pour Firestore
  const matchesObject = {};
  for (let i = 0; i < TournamentApp.matches.length; i++) {
    matchesObject['round' + i] = TournamentApp.matches[i];
  }

  const initialState = {
    name: generateTournamentName(),
    players: TournamentApp.players,
    matches: matchesObject,
    eliminated: [],
    winner: "",
    tournamentStarted: true,
    eliminationHistory: [],
    previousWinners: [],
    tournamentCompleted: false,
    createdAt: new Date().toISOString()
  };
  await createTournament(initialState);
}

// 4. Écoute en temps réel (au chargement d'un tournoi) - SUPPRIMÉ POUR ÉVITER LES CONFLITS
/*
document.addEventListener('DOMContentLoaded', () => {
  const id = getTournamentIdFromUrl();
  if (id) {
    db.collection("tournois").doc(id)
      .onSnapshot((doc) => {
        if (doc.exists) {
          updateTournamentUI(doc.data().state);
        }
      });
  }
});
*/

// 5. Mise à jour (à chaque action)
async function onAction(newState) {
  await updateTournamentState(newState);
}

function updateTournamentUI(state) {
  // Normalize dates from Firestore (convert Timestamps and strings to Date objects)
  state = normalizeStateDates(state);

  // Met à jour l'état du tournoi à partir de l'objet reçu de Firestore
  TournamentApp.players = state.players || [];
  TournamentApp.eliminated = state.eliminated || [];
  TournamentApp.winner = state.winner || "";
  TournamentApp.tournamentStarted = state.tournamentStarted || false;
  TournamentApp.tournamentCompleted = state.tournamentCompleted || false;
  TournamentApp.eliminationHistory = state.eliminationHistory || [];
  TournamentApp.previousWinners = state.previousWinners || [];

  // Reconstruit le tableau imbriqué à partir de l'objet matches
  if (state.matches && typeof state.matches === 'object' && !Array.isArray(state.matches)) {
    TournamentApp.matches = [];
    for (let i = 0; i < 4; i++) {
      TournamentApp.matches[i] = state.matches['round' + i] || [];
    }
  } else {
    TournamentApp.matches = state.matches || [];
  }

  // Correction de la structure des matches si besoin
  if (!Array.isArray(TournamentApp.matches) || TournamentApp.matches.length !== 4) {
    TournamentApp.matches = [];
    for (let i = 0; i < 4; i++) {
      TournamentApp.matches[i] = [];
      for (let j = 0; j < Math.pow(2, 4 - i - 1); j++) {
        TournamentApp.matches[i][j] = { p1: "", p2: "", score1: "", score2: "" };
      }
    }
  }

  // Mets à jour l'interface utilisateur
  updatePlayersDisplay();
  updateWinnersDisplay();
  renderBracket();

  // Affichage du bracket si le tournoi est démarré
  if (TournamentApp.tournamentStarted) {
    document.getElementById("bracket").style.display = "flex";
    document.getElementById("launchDraw").style.display = "none";
    document.getElementById("resetButton").style.display = "block";
    document.getElementById("addPlayerContainer").style.display = "none";
    document.getElementById("randomSlotBtn").style.display = "none";
    // Masquer le message 'Slot ajoutés'
    const count = document.getElementById('count');
    if (count) count.style.display = 'none';
  } else {
    if (TournamentApp.players.length === 16) {
      document.getElementById("addPlayerContainer").style.display = "none";
      document.getElementById("randomSlotBtn").style.display = "none";
      document.getElementById("launchDraw").style.display = "block";
    }
    // Afficher le message 'Slot ajoutés'
    const count = document.getElementById('count');
    if (count) count.style.display = '';
  }
  
  // CORRECTION: Assurez-vous que les restrictions du mode spectateur sont toujours appliquées après une mise à jour.
  if (isSpectatorMode) {
    disableActionsIfSpectator();
  }
}

// === AJOUT : Gestion des tournois en cours et mode spectateur ===

// Variables globales pour le mode spectateur
let isSpectatorMode = false;

// Fonction pour charger les tournois actifs depuis Firestore
async function loadActiveTournaments() {
  try {
    const snapshot = await db.collection("tournois")
      .where("state.tournamentCompleted", "==", false)
      .get();
    const tournaments = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      if (data.state && !data.state.tournamentCompleted) {
        tournaments.push({
          id: doc.id,
          ...data.state
        });
      }
    });
    // Trier côté client par date de création (plus récent en premier)
    tournaments.sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
      const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
      return dateB - dateA;
    });
    return tournaments;
  } catch (error) {
    console.error("Erreur lors du chargement des tournois actifs:", error);
    showToast("Erreur", "Impossible de charger les tournois actifs", "error");
    return [];
  }
}

// Fonction pour rejoindre un tournoi en mode spectateur
function joinTournamentAsSpectator(tournamentId) {
  isSpectatorMode = true;
  localStorage.setItem('spectatorMode', 'true');
  // Rediriger vers la page de tournoi avec le paramètre du tournoi
  window.location.href = `/tournoi?tournament=${tournamentId}`;
}

// Désactive les actions si spectateur
function disableActionsIfSpectator() {
  if (!isSpectatorMode) return;
  
  // Masquer tous les boutons d'action
  const ids = [
    'addPlayerContainer','randomSlotBtn','launchDraw','resetButton','clearDataBtn','showPreviousWinnersBtn'
  ];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el && el.style) el.style.display = 'none';
  });
  
  // Désactiver tous les clics sur les matches
  const matches = document.querySelectorAll('.match');
  matches.forEach(match => {
    match.style.pointerEvents = 'none';
    match.style.opacity = '0.7';
  });
  
  // Désactiver tous les boutons de score
  const scoreButtons = document.querySelectorAll('.score-btn');
  scoreButtons.forEach(btn => {
    btn.style.pointerEvents = 'none';
    btn.style.opacity = '0.5';
  });
  
  // Désactiver tous les boutons d'action dans le bracket
  const bracketButtons = document.querySelectorAll('.bracket button');
  bracketButtons.forEach(btn => {
    btn.style.pointerEvents = 'none';
    btn.style.opacity = '0.5';
  });
  
  // Indicateur visuel très visible
  const sidebar = document.querySelector('.sidebar');
  if (sidebar && !document.getElementById('spectator-indicator')) {
    const div = document.createElement('div');
    div.id = 'spectator-indicator';
    div.innerHTML = `
      <div style="background: #ff6b6b; color: white; padding: 15px; margin: 10px 0; border-radius: 8px; text-align: center;">
        <div style="font-weight: bold; margin-bottom: 10px;">👁️ MODE SPECTATEUR - Lecture seule</div>
        <button onclick="exitSpectatorMode()" style="background: white; color: #ff6b6b; border: none; padding: 8px 16px; border-radius: 5px; font-weight: bold; cursor: pointer; transition: all 0.3s; margin-bottom: 8px;">
          🚪 Sortir du mode spectateur
        </button>
        <div style="font-size: 12px; opacity: 0.9;">💡 Appuyez sur Échap pour sortir rapidement</div>
      </div>
    `;
    sidebar.prepend(div);
  }
  
  // Ajouter un overlay semi-transparent sur tout le bracket
  const bracket = document.getElementById('bracket');
  if (bracket && !document.getElementById('spectator-overlay')) {
    const overlay = document.createElement('div');
    overlay.id = 'spectator-overlay';
    overlay.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0,0,0,0.1);
      pointer-events: none;
      z-index: 1000;
    `;
    bracket.style.position = 'relative';
    bracket.appendChild(overlay);
  }
}

// Fonction pour charger un tournoi spécifique depuis Firestore
async function loadSpecificTournament(tournamentId) {
  try {
    const doc = await db.collection("tournois").doc(tournamentId).get();
    if (doc.exists) {
      const state = doc.data().state;
      updateTournamentUI(state);
      disableActionsIfSpectator();
      showToast("Mode spectateur", "Vous regardez ce tournoi en mode spectateur", "info");
    } else {
      showToast("Erreur", "Tournoi non trouvé", "error");
    }
  } catch (error) {
    console.error("Erreur lors du chargement du tournoi:", error);
    showToast("Erreur", "Impossible de charger le tournoi", "error");
  }
}

// Fonction pour obtenir le paramètre tournament de l'URL
function getTournamentFromUrl() {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('tournament');
}

// Réactive les actions si pas spectateur
function enableActionsIfNotSpectator() {
  if (isSpectatorMode) return;
  
  // Afficher tous les boutons d'action
  const ids = [
    'addPlayerContainer','randomSlotBtn','launchDraw','resetButton','clearDataBtn','showPreviousWinnersBtn'
  ];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = ''; // Ne pas utiliser style.display = '' car cela peut être surchargé par d'autres classes
  });
  
  // Réactiver tous les clics sur les matches
  const matches = document.querySelectorAll('.match');
  matches.forEach(match => {
    match.style.pointerEvents = '';
    match.style.opacity = '';
  });
  
  // Réactiver tous les boutons de score
  const scoreButtons = document.querySelectorAll('.score-btn');
  scoreButtons.forEach(btn => {
    btn.style.pointerEvents = '';
    btn.style.opacity = '';
  });
  
  // Réactiver tous les boutons d'action dans le bracket
  const bracketButtons = document.querySelectorAll('.bracket button');
  bracketButtons.forEach(btn => {
    btn.style.pointerEvents = '';
    btn.style.opacity = '';
  });
  
  // Supprimer l'indicateur spectateur
  const indicator = document.getElementById('spectator-indicator');
  if (indicator) indicator.remove();
  
  // Supprimer l'overlay spectateur
  const overlay = document.getElementById('spectator-overlay');
  if (overlay) overlay.remove();
}

// ... existing code ...

// Met à jour le bouton retour en fonction du mode spectateur
function updateBackButtonForSpectatorMode() {
  const backButton = document.getElementById('backButton');
  if (backButton) {
    if (isSpectatorMode) {
      // En mode spectateur, le bouton retour mène à /tournoi
      backButton.href = '/tournoi';
      backButton.title = 'Retour à la page des tournois';
    } else {
      // En mode normal, le bouton retour mène à / (menu principal)
      backButton.href = '/';
      backButton.title = 'Retour au menu principal';
    }
  }
}

// Bascule le mode spectateur
function toggleSpectatorMode() {
  isSpectatorMode = !isSpectatorMode;
  localStorage.setItem('spectatorMode', isSpectatorMode);
  
  if (isSpectatorMode) {
    disableActionsIfSpectator();
  } else {
    enableActionsIfNotSpectator();
  }
  
  // Mettre à jour le bouton retour
  updateBackButtonForSpectatorMode();
}

// Initialise le mode spectateur (détecte seulement, n'applique pas les restrictions)
function initializeSpectatorMode() {
  const savedMode = localStorage.getItem('spectatorMode');
  isSpectatorMode = savedMode === 'true';
  // Note: Les restrictions seront appliquées plus tard dans le flux d'initialisation
}

// Fonction pour sortir du mode spectateur
function exitSpectatorMode() {
  // Demander confirmation
  if (confirm("Voulez-vous vraiment sortir du mode spectateur ? Vous perdrez la vue en temps réel de ce tournoi.")) {
    // Réinitialiser le mode spectateur
    isSpectatorMode = false;
    localStorage.removeItem('spectatorMode');
    
    // Nettoyer l'URL des paramètres
    const url = new URL(window.location);
    url.searchParams.delete('tournament');
    window.history.replaceState({}, '', url);
    
    // Réactiver toutes les actions
    enableActionsIfNotSpectator();
    
    // Recharger la page pour repartir de zéro
    window.location.reload();
  }
}
