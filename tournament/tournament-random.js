// tournament-app.js — découpé : partie 6/7 (slot aléatoire, mention légale, confettis, initialisation) — ordre de chargement à respecter, voir README_DECOUPAGE.md
function shufflePlayers() {
  for (let i = TournamentApp.players.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[TournamentApp.players[i], TournamentApp.players[j]] = [TournamentApp.players[j], TournamentApp.players[i]]
  }
}

// Fonction pour ajouter les machines sélectionnées aléatoirement
function addRandomSlot() {
  if (TournamentApp.selectedSlotsArray.length === 0) {
    showToast("Erreur", "Aucune machine sélectionnée.", "error")
    return
  }

  let addedCount = 0
  let skippedCount = 0

  TournamentApp.selectedSlotsArray.forEach((slot) => {
    // Vérifier si la machine n'est pas déjà dans la liste
    const playerExists = TournamentApp.players.some((player) => player.name.toLowerCase() === slot.name.toLowerCase())

    if (!playerExists && TournamentApp.players.length < 16) {
      TournamentApp.players.push({
        name: slot.name,
        category: slot.category,
      })
      addedCount++
    } else {
      skippedCount++
    }
  })

  // Mettre à jour l'interface
  updateRandomSlotInterface()

  // Fermer le dialogue
  closeRandomSlotDialog()

  // Afficher un message de confirmation
  if (addedCount > 0) {
    let message = `${addedCount} machine${addedCount > 1 ? "s" : ""} ajoutée${addedCount > 1 ? "s" : ""} au tournoi.`
    if (skippedCount > 0) {
      message += ` ${skippedCount} machine${skippedCount > 1 ? "s" : ""} ignorée${skippedCount > 1 ? "s" : ""} (déjà présente${skippedCount > 1 ? "s" : ""} ou limite atteinte).`
    }
    showToast("Machines ajoutées", message, "success")
  } else {
    showToast(
      "Aucune machine ajoutée",
      "Toutes les machines sélectionnées sont déjà présentes ou la limite est atteinte.",
      "warning",
    )
  }

  // Vérifier si on a atteint 16 joueurs
  if (TournamentApp.players.length >= 16) {
    document.getElementById("addPlayerContainer").style.display = "none";
    document.getElementById("randomSlotBtn").style.display = "none";
    document.getElementById("launchDraw").style.display = "block";
  }

  // Sauvegarder les données
  saveDataToLocalStorage();
  updateTournamentState({
    players: TournamentApp.players,
    matches: (() => { const o={}; for(let i=0;i<TournamentApp.matches.length;i++){o['round'+i]=TournamentApp.matches[i];} return o; })(),
    eliminated: TournamentApp.eliminated,
    winner: TournamentApp.winner,
    tournamentStarted: TournamentApp.tournamentStarted,
    eliminationHistory: TournamentApp.eliminationHistory,
    previousWinners: TournamentApp.previousWinners,
    tournamentCompleted: TournamentApp.tournamentCompleted
  });
}

// Fonction d'initialisation du tournoi (appelée par tournament-navigation.js)
window.initializeTournamentApp = async () => {
  // 0. Charger les machines depuis players.json avant tout
  await loadMachinesFromPlayersJson();

  // 1. Détecter le mode spectateur AVANT tout chargement de données
  initializeSpectatorMode();
  
  // 2. Vérifier les paramètres URL pour déterminer le mode.
  // ?tournament=<id> (liens « spectateur » de tournois.html /
  // spectate-tournoi.html) force le mode spectateur.
  // /tournoi/<id> (création / lien partagé) reste en mode CRÉATEUR : on ne
  // force jamais le créateur en spectateur, même si un ancien passage en
  // spectateur a laissé le flag dans localStorage.
  const paramTournamentId = getTournamentFromUrl();
  const pathTournamentId = (typeof getTournamentIdFromUrl === 'function') ? getTournamentIdFromUrl() : null;
  const tournamentId = paramTournamentId || pathTournamentId;

  if (paramTournamentId) {
    isSpectatorMode = true;
    localStorage.setItem('spectatorMode', 'true');
  } else {
    isSpectatorMode = false;
    localStorage.removeItem('spectatorMode');
  }

  // Mettre à jour le bouton retour en fonction du mode spectateur
  updateBackButtonForSpectatorMode();

  // 4. Charger le tournoi demandé depuis Firestore (borné à 8 s, repli
  // localStorage si Firestore est indisponible), ou les données locales
  // s'il n'y a pas de tournoi dans l'URL.
  if (tournamentId) {
    const fromFirestore = await loadTournamentFromFirestore(tournamentId, paramTournamentId ? 'spectator' : 'creator');
    if (!fromFirestore && !paramTournamentId) {
      loadDataFromLocalStorage();
    }
    if (!fromFirestore && paramTournamentId) {
      showToast("Erreur", "Impossible de charger le tournoi", "error");
    }
  } else {
    loadDataFromLocalStorage();
  }
  updateWinnersDisplay();

  // 5. Initialiser le bracket SEULEMENT s'il n'y a pas de tournoi démarré
  // restauré (localStorage ou Firestore). CORRECTION 2026-12-10 : avant,
  // initBracket() écrasait systématiquement les matchs restaurés par
  // loadDataFromLocalStorage() / updateTournamentUI(), donc le bracket
  // réapparaissait vide après chaque rechargement de page — aucun bouton
  // cliquable, aucun champ de score.
  const restoredStarted = TournamentApp.tournamentStarted
    && Array.isArray(TournamentApp.matches)
    && TournamentApp.matches.some((round) => Array.isArray(round) && round.some((m) => m && (m.p1 || m.p2)));
  if (restoredStarted) {
    renderBracket();
  } else {
    initBracket();
  }

  // 6. S'assurer que la fenêtre de sélection aléatoire est fermée au démarrage
  const randomSlotDialog = document.getElementById("randomSlotDialog")
  const overlay = document.getElementById("overlay")
  if (randomSlotDialog) {
    randomSlotDialog.style.display = "none"
  }
  if (overlay) {
    overlay.style.display = "none"
  }

  // 7. Note: Theme toggle is handled by tournament-navigation.js

  // Ajouter l'événement pour les suggestions
  const playerNameInput = document.getElementById("playerName")
  playerNameInput.addEventListener("input", function () {
    showSuggestions(this)
  })

  // Cacher les suggestions quand on clique ailleurs
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#addPlayerContainer")) {
      document.getElementById("suggestionsList").style.display = "none"
    }
  })

  // Fermer la fenêtre de sélection aléatoire quand on clique sur l'overlay
  document.getElementById("overlay").addEventListener("click", (event) => {
    if (event.target === document.getElementById("overlay")) {
      closeRandomSlotDialog()
    }
  })

  // Permettre d'ajouter un joueur en appuyant sur Entrée
  playerNameInput.addEventListener("keypress", (event) => {
    if (event.key === "Enter") {
      addPlayer()
    }
  })

  // Fermer la fenêtre de sélection aléatoire avec la touche Échap
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const randomSlotDialog = document.getElementById("randomSlotDialog")
      if (randomSlotDialog && randomSlotDialog.style.display === "flex") {
        closeRandomSlotDialog()
      }
    }
  })

  // Mettre à jour le nombre maximum de machines disponibles au chargement
  updateMaxAvailableSlots()

  // Redirection vers l'accueil si on clique sur le titre ou les images du titre
  const h1 = document.querySelector("h1");
  if (h1) {
    h1.style.cursor = "pointer";
    h1.addEventListener("click", () => {
      window.location.href = isSpectatorMode ? "/tournoi" : "/";
    });
    const imgs = h1.querySelectorAll("img");
    imgs.forEach(img => {
      img.style.cursor = "pointer";
      img.addEventListener("click", (e) => {
        e.stopPropagation();
        window.location.href = isSpectatorMode ? "/tournoi" : "/";
      });
    });
  }

  // 8. Mettre en place l'écoute Firestore en temps réel pour les mises à jour
  // CORRECTION VÉRIFICATION 2026-12-10 : garde db null (SDK bloqué) sinon TypeError au chargement.
  // Pour ?tournament=<id> uniquement : /tournoi/<id> est déjà couvert par
  // le onSnapshot de tête de tournament-firebase.js (sinon double écoute).
  if (paramTournamentId && typeof db !== 'undefined' && db) {
    db.collection("tournois").doc(paramTournamentId)
      .onSnapshot((doc) => {
        if (doc.exists) {
          updateTournamentUI(doc.data().state);
        }
      });
  }

  // 9. Appliquer les restrictions spectateur si nécessaire
  if (isSpectatorMode) {
    disableActionsIfSpectator();
  }

  // 10. Configurer le bouton de retour en fonction du mode spectateur
  const backButton = document.querySelector('.back-button-standalone');
  if (backButton) {
    if (isSpectatorMode) {
      backButton.setAttribute('href', '/tournoi');
      backButton.setAttribute('title', 'Retour à la liste des tournois');
    } else {
      backButton.setAttribute('href', '/');
      backButton.setAttribute('title', 'Retour au menu principal');
    }
  }

  // 11. Raccourci clavier pour sortir du mode spectateur (Échap)
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isSpectatorMode) {
      exitSpectatorMode();
    }
  });

  // 12. Écouter les changements de données de joueurs/machines depuis l'admin
  window.addEventListener('adminPlayersUpdated', async (event) => {
    debugLog('Admin players data updated, reloading machines...');
    await reloadMachinesFromAdminChanges();
  });

  // Aussi écouter les changements localStorage depuis d'autres onglets
  window.addEventListener('storage', (event) => {
    if (event.key === 'adminPlayersLastUpdate') {
      debugLog('Admin players data changed in another tab, reloading...');
      reloadMachinesFromAdminChanges();
    }
  });
};

// Initialisation unifiée au chargement de la page
document.addEventListener('DOMContentLoaded', async () => {
  // S'exécute automatiquement sur la page de tournoi
  await window.initializeTournamentApp();
});

// Accepter la machine affichée et l'ajouter au tournoi
function acceptCurrentSlot() {
  if (!TournamentApp.selectedSlotsArray || TournamentApp.selectedSlotsArray.length === 0) return;
  const slot = TournamentApp.selectedSlotsArray[0];
  // Vérifier si la machine n'est pas déjà dans la liste
  const playerExists = TournamentApp.players.some((player) => player.name.toLowerCase() === slot.name.toLowerCase());
  if (!playerExists && TournamentApp.players.length < 16) {
    TournamentApp.players.push({
      name: slot.name,
      category: slot.category,
    });
    updateRandomSlotInterface();
    showToast("Machine ajoutée", `${escapeHtml(slot.name)} a été ajoutée au tournoi.`, "success");
  } else {
    showToast("Déjà présente", "Cette machine est déjà dans le tournoi ou la limite est atteinte.", "warning");
  }
  // Vérifier si on a atteint 16 joueurs
  if (TournamentApp.players.length >= 16) {
    document.getElementById("addPlayerContainer").style.display = "none";
    document.getElementById("randomSlotBtn").style.display = "none";
    document.getElementById("launchDraw").style.display = "block";
  }
  // Retirer la machine acceptée de la liste
  TournamentApp.selectedSlotsArray.shift();
  // S'il reste des machines, afficher la suivante, sinon fermer la fenêtre
  if (TournamentApp.selectedSlotsArray.length > 0) {
    afficherMachineCourante();
  } else {
    closeRandomSlotDialog();
  }
  updateTournamentState({
    players: TournamentApp.players,
    matches: (() => { const o={}; for(let i=0;i<TournamentApp.matches.length;i++){o['round'+i]=TournamentApp.matches[i];} return o; })(),
    eliminated: TournamentApp.eliminated,
    winner: TournamentApp.winner,
    tournamentStarted: TournamentApp.tournamentStarted,
    eliminationHistory: TournamentApp.eliminationHistory,
    previousWinners: TournamentApp.previousWinners,
    tournamentCompleted: TournamentApp.tournamentCompleted
  });
}

// Nouvelle fonction pour afficher la machine courante de la liste aléatoire
function afficherMachineCourante() {
  if (!TournamentApp.selectedSlotsArray || TournamentApp.selectedSlotsArray.length === 0) {
    closeRandomSlotDialog();
    return;
  }
  const slot = TournamentApp.selectedSlotsArray[0];
  TournamentApp.randomSlotSelected = slot.name;
  TournamentApp.randomSlotCategory = slot.category;
  document.getElementById("randomSlotName").textContent = TournamentApp.randomSlotSelected;
  
  const categoryElement = document.getElementById("randomSlotCategory");
  if (TournamentApp.randomSlotCategory) {
    // Get category metadata
    const categoryData = machinesData[TournamentApp.randomSlotCategory] || {};
    const categoryColor = categoryData.color || '#4b5563';
    const categoryImage = categoryData.imagePath || '';
    
    // Clear previous content and classes
    categoryElement.className = "random-slot-category-branded";
    categoryElement.innerHTML = '';
    
    // Apply dynamic background color
    categoryElement.style.backgroundColor = categoryColor;
    
    // Add logo or initials
    if (categoryImage) {
      const img = document.createElement("img");
      img.src = categoryImage;
      img.alt = TournamentApp.randomSlotCategory;
      img.className = "random-slot-category-logo";
      categoryElement.appendChild(img);
    } else {
      const initialsSpan = document.createElement("span");
      initialsSpan.className = "random-slot-category-initials";
      initialsSpan.textContent = getCategoryInitials(TournamentApp.randomSlotCategory);
      categoryElement.appendChild(initialsSpan);
    }
    
    // Add category name
    const nameSpan = document.createElement("span");
    nameSpan.textContent = TournamentApp.randomSlotCategory;
    categoryElement.appendChild(nameSpan);
  } else {
    categoryElement.textContent = "";
  }
  document.getElementById("randomSlotResult").style.display = "block";
  document.getElementById("acceptSlotBtn").style.display = "inline-flex";
  document.getElementById("rejectSlotBtn").style.display = "inline-flex";
  document.getElementById("selectRandomBtn").style.display = "none";
  document.getElementById("selectAnotherBtn").style.display = "inline-flex";
}

// Refuser la machine affichée et en proposer une autre
function rejectCurrentSlot() {
  // Relancer la sélection aléatoire pour proposer une nouvelle machine
  selectRandomSlot();
}

// Affichage/fermeture de la mention légale en slide
const legalNoticeIcon = document.getElementById('legalNoticeIcon');
const legalNoticeSlide = document.getElementById('legalNoticeSlide');

if (legalNoticeIcon && legalNoticeSlide) {
  legalNoticeIcon.addEventListener('click', (e) => {
    e.stopPropagation();
    legalNoticeSlide.classList.toggle('active');
  });
  // Fermer si on clique ailleurs
  document.addEventListener('click', (e) => {
    if (legalNoticeSlide.classList.contains('active')) {
      if (!legalNoticeSlide.contains(e.target) && !legalNoticeIcon.contains(e.target)) {
        legalNoticeSlide.classList.remove('active');
      }
    }
  });
}

// === Confettis de victoire ===
let confettiActive = false;
let confettiParticles = [];
let confettiCanvas, confettiCtx, confettiAnimationFrame;

function launchConfetti() {
  confettiCanvas = document.getElementById('confetti-canvas');
  if (!confettiCanvas) return;
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
  confettiCtx = confettiCanvas.getContext('2d');
  confettiParticles = [];
  confettiActive = true;
  confettiCanvas.style.display = 'block';
  // Générer 150 confettis
  for (let i = 0; i < 150; i++) {
    confettiParticles.push({
      x: Math.random() * confettiCanvas.width,
      y: Math.random() * -confettiCanvas.height,
      r: 6 + Math.random() * 8,
      d: 8 + Math.random() * 8,
      color: randomConfettiColor(),
      tilt: Math.random() * 10 - 10,
      tiltAngle: 0,
      tiltAngleIncremental: (Math.random() * 0.07) + 0.05,
      speed: 2 + Math.random() * 3
    });
  }
  confettiDraw();
}

function randomConfettiColor() {
  const colors = ['#FFD700', '#FF69B4', '#00CFFF', '#FF6347', '#32CD32', '#FFF', '#FFA500'];
  return colors[Math.floor(Math.random() * colors.length)];
}

function confettiDraw() {
  if (!confettiActive || !confettiCtx) return;
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  for (let i = 0; i < confettiParticles.length; i++) {
    let p = confettiParticles[i];
    confettiCtx.beginPath();
    confettiCtx.ellipse(p.x, p.y, p.r, p.r / 2, p.tilt, 0, 2 * Math.PI);
    confettiCtx.fillStyle = p.color;
    confettiCtx.fill();
  }
  updateConfetti();
  confettiAnimationFrame = requestAnimationFrame(confettiDraw);
}

function updateConfetti() {
  for (let i = 0; i < confettiParticles.length; i++) {
    let p = confettiParticles[i];
    p.y += p.speed;
    p.tiltAngle += p.tiltAngleIncremental;
    p.tilt = Math.sin(p.tiltAngle) * 15;
    // Remettre en haut si en bas
    if (p.y > confettiCanvas.height + 20) {
      p.x = Math.random() * confettiCanvas.width;
      p.y = -10;
      p.tilt = Math.random() * 10 - 10;
    }
  }
}

function stopConfetti() {
  confettiActive = false;
  if (confettiAnimationFrame) cancelAnimationFrame(confettiAnimationFrame);
  if (confettiCanvas) confettiCanvas.style.display = 'none';
}

window.addEventListener('resize', () => {
  if (confettiCanvas && confettiActive) {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
});

// Config Firebase centralisée : config/firebase-config.js (window.FIREBASE_CONFIG).
