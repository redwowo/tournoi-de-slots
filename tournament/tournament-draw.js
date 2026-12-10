// tournament-app.js — découpé : partie 5/7 (annulation de match, tirage, placement aléatoire) — ordre de chargement à respecter, voir README_DECOUPAGE.md
function undoMatch() {
  // Empêcher les actions en mode spectateur
  if (isSpectatorMode) {
    showToast("Mode spectateur", "Vous ne pouvez pas modifier le tournoi en mode spectateur", "warning");
    return;
  }
  
  const roundIndex = TournamentApp.currentRoundIndex
  const matchIndex = TournamentApp.currentMatchIndex

  const match = TournamentApp.matches[roundIndex][matchIndex]

  // Obtenir les noms des joueurs sans les checkmarks
  const p1Name = match.p1.replace(" ✓", "")
  const p2Name = match.p2.replace(" ✓", "")

  // Déterminer le gagnant et le perdant
  const winnerName = match.p1.includes(" ✓") ? p1Name : p2Name
  const loserName = match.p1.includes(" ✓") ? p2Name : p1Name

  // Retirer le checkmark du gagnant
  match.p1 = p1Name
  match.p2 = p2Name

  // Retirer le perdant de la liste des éliminés
  const eliminatedIndex = TournamentApp.eliminated.indexOf(loserName)
  if (eliminatedIndex !== -1) {
    TournamentApp.eliminated.splice(eliminatedIndex, 1)
  }

  // Retirer de l'historique des éliminations
  TournamentApp.eliminationHistory = TournamentApp.eliminationHistory.filter(
    (item) => !(item.winner === winnerName && item.loser === loserName && item.round === roundIndex),
  )

  // Mettre à jour l'affichage des joueurs pour retirer la classe eliminated
  const playerElement = document.querySelector(`#player-list-${toSafeId(loserName)} .player-item a`)
  if (playerElement) playerElement.classList.remove("eliminated")
  updatePlayersDisplay()

  // NOUVEAU : Retirer le joueur de TOUS les matchs des tours suivants
  for (let r = roundIndex + 1; r < TournamentApp.matches.length; r++) {
    for (let m = 0; m < TournamentApp.matches[r].length; m++) {
      const nextMatch = TournamentApp.matches[r][m];
      if (nextMatch.p1 === winnerName) {
        nextMatch.p1 = "";
        nextMatch.score1 = "";
      }
      if (nextMatch.p2 === winnerName) {
        nextMatch.p2 = "";
        nextMatch.score2 = "";
      }
    }
  }

  // Si c'était la finale, réinitialiser le gagnant et le drapeau tournamentCompleted
  if (roundIndex === 3 && TournamentApp.winner === winnerName) {
    TournamentApp.winner = ""
    TournamentApp.tournamentCompleted = false
  }

  // Mettre à jour l'affichage du bracket
  renderBracket()

  // Sauvegarder les données
  saveDataToLocalStorage()
  updateTournamentState({
    players: TournamentApp.players,
    matches: (() => { const o={}; for(let i=0;i<TournamentApp.matches.length;i++){o['round'+i]=TournamentApp.matches[i];} return o; })(),
    eliminated: TournamentApp.eliminated,
    winner: TournamentApp.winner,
    tournamentStarted: TournamentApp.tournamentStarted,
    eliminationHistory: TournamentApp.eliminationHistory,
    previousWinners: TournamentApp.previousWinners,
    tournamentCompleted: TournamentApp.tournamentCompleted
  })

  // Fermer la boîte de dialogue
  closeUndoConfirmDialog()

  // Afficher un message de succès
  showToast("Match annulé", `Le résultat du match entre ${p1Name} et ${p2Name} a été annulé.`, "success")
}

// MODIFICATION: Fonction selectRandomSlot pour gérer la sélection multiple (dynamique)
function selectRandomSlot() {
  const slotCount = Number.parseInt(document.getElementById("slotCount").value) || 1;
  let availableSlots = [];

  if (TournamentApp.selectedSlotTypes.includes("all")) {
    // Collecter toutes les machines de toutes les catégories dynamiquement
    for (const category in machinesData) {
      const categoryMachines = getCategoryPlayers(category)
        .map(m => ({ name: m.name, category }))
        .filter(slot => !TournamentApp.players.some(player => player.name === slot.name));
      availableSlots = availableSlots.concat(categoryMachines);
    }
  } else {
    // Combiner les machines des providers sélectionnés dynamiquement
    TournamentApp.selectedSlotTypes.forEach(typeKey => {
      // Trouver la catégorie correspondante
      const categoryOption = document.querySelector(`.slot-type-option[data-value="${typeKey}"]`);
      if (categoryOption) {
        const categoryName = categoryOption.getAttribute('data-category');
        if (machinesData[categoryName]) {
          const categorySlots = getCategoryPlayers(categoryName)
            .map(m => ({ name: m.name, category: categoryName }))
            .filter(slot => !TournamentApp.players.some(player => player.name === slot.name));
          availableSlots = availableSlots.concat(categorySlots);
        }
      }
    });
  }

  if (availableSlots.length === 0) {
    showToast(
      "Aucune machine disponible",
      "Toutes les machines des providers sélectionnés sont déjà ajoutées au tournoi.",
      "error",
    );
    document.getElementById("selectRandomBtn").disabled = false;
    return;
  }

  const maxSelectable = Math.min(16, 16 - TournamentApp.players.length);
  const actualCount = Math.min(slotCount, availableSlots.length, maxSelectable);

  if (actualCount < slotCount) {
    document.getElementById("slotCount").value = actualCount;
  }

  if (actualCount < slotCount) {
    if (availableSlots.length < slotCount) {
      showToast(
        "Nombre limité",
        `Seulement ${availableSlots.length} machines disponibles pour les providers sélectionnés.`,
        "warning",
      );
    } else if (maxSelectable < slotCount) {
      showToast(
        "Nombre limité",
        `Vous ne pouvez ajouter que ${maxSelectable} machines supplémentaires au tournoi.`,
        "warning",
      );
    }
  }

  shuffleArray(availableSlots);

  // Si la liste existe déjà (refus), on passe à la suivante
  if (TournamentApp.selectedSlotsArray && TournamentApp.selectedSlotsArray.length > 1) {
    TournamentApp.selectedSlotsArray.shift();
    afficherMachineCourante();
    return;
  }

  // Sinon, on crée la liste aléatoire complète (déjà avec catégorie)
  const selectedSlots = availableSlots.slice(0, actualCount);
  TournamentApp.selectedSlotsArray = selectedSlots;
  afficherMachineCourante();
}

// Fonction pour mélanger un tableau (Fisher-Yates shuffle)
function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[array[i], array[j]] = [array[j], array[i]]
  }
}

// Nouvelle version : placer les joueurs aléatoirement à partir d'un tableau donné
function placePlayersRandomly(playersArray) {
  for (let i = 0; i < playersArray.length; i++) {
    const matchIndex = Math.floor(i / 2)
    if (i % 2 === 0) {
      TournamentApp.matches[0][matchIndex].p1 = playersArray[i].name
      TournamentApp.matches[0][matchIndex].score1 = ""
    } else {
      TournamentApp.matches[0][matchIndex].p2 = playersArray[i].name
      TournamentApp.matches[0][matchIndex].score2 = ""
    }
  }
  renderBracket()
}

// Fonction utilitaire pour générer un id CSS sûr à partir d'un nom
function toSafeId(name) {
  return name.replace(/[^a-zA-Z0-9_-]/g, "-");
}

// Améliorons la fonction launchDraw pour s'assurer qu'elle fonctionne correctement
function launchDraw() {
  // Empêcher les actions en mode spectateur
  if (isSpectatorMode) {
    showToast("Mode spectateur", "Vous ne pouvez pas modifier le tournoi en mode spectateur", "warning");
    return;
  }
  
  debugLog("Lancement du tirage...") // Débogage

  // Afficher l'animation de chargement
  document.getElementById("loadingOverlay").style.display = "flex"
  updateLoadingProgress()

  try {
    // Utiliser setTimeout pour simuler un temps de chargement plus court
    setTimeout(() => {
      debugLog("Première étape du tirage") // Débogage

      // Première étape - simuler le traitement
      setTimeout(() => {
        debugLog("Deuxième étape du tirage") // Débogage

        // Deuxième étape - continuer le traitement
        setTimeout(() => {
          debugLog("Troisième étape du tirage") // Débogage

          try {
            // Troisième étape - finaliser et afficher le tournoi
            TournamentApp.tournamentStarted = true
            shufflePlayers()
            initBracket() // Initialiser le bracket avant de placer les joueurs
            placePlayersRandomly(TournamentApp.players) // Utilisez le tableau mélangé de TournamentApp.players

            // Mettre à jour l'interface
            document.getElementById("bracket").style.display = "flex"
            document.getElementById("launchDraw").style.display = "none"
            document.getElementById("resetButton").style.display = "block"
            document.getElementById("addPlayerContainer").style.display = "none"
            document.getElementById("randomSlotBtn").style.display = "none"

            // Mettre à jour l'affichage pour désactiver les boutons de suppression
            updatePlayersDisplay()

            // Sauvegarder les données
            saveDataToLocalStorage()

            // Masquer l'animation de chargement
            const loadingOverlay = document.getElementById("loadingOverlay");
            if (loadingOverlay) loadingOverlay.style.display = "none";

            showToast(
              "Tournoi lancé !",
              "Le tirage au sort a été effectué. Que la meilleure machine gagne !",
              "success",
            )

            debugLog("Tournoi lancé avec succès") // Débogage
          } catch (error) {
            console.error("Erreur lors de la finalisation du tournoi:", error)
            const loadingOverlay = document.getElementById("loadingOverlay");
            if (loadingOverlay) loadingOverlay.style.display = "none";
            showToast("Erreur", "Une erreur est survenue lors du lancement du tournoi.", "error")
          }
        }, 500) // Délai réduit à 0.5 seconde pour la troisième étape
      }, 500) // Délai réduit à 0.5 seconde pour la deuxième étape
    }, 500) // Délai réduit à 0.5 seconde pour la première étape
  } catch (error) {
    console.error("Erreur lors du lancement du tirage:", error)
    const loadingOverlay = document.getElementById("loadingOverlay");
    if (loadingOverlay) loadingOverlay.style.display = "none";
    showToast("Erreur", "Une erreur est survenue lors du lancement du tournoi.", "error")
  }
}

// Ajouter cette fonction après la fonction launchDraw()
function updateLoadingProgress() {
  const progressBar = document.getElementById("loadingProgress")
  const loadingText = document.getElementById("loadingText")

  // Démarrer l'animation de la barre de progression
  progressBar.style.width = "0%"

  // Forcer un reflow pour que la transition fonctionne
  void progressBar.offsetWidth

  // Animer jusqu'à 100%
  progressBar.style.width = "100%"

  // Mettre à jour le texte pendant le chargement
  setTimeout(() => {
    loadingText.textContent = "Mélange des machines..."
  }, 500)

  setTimeout(() => {
    loadingText.textContent = "Création des matchs..."
  }, 1000)

  setTimeout(() => {
    loadingText.textContent = "Finalisation du tournoi..."
  }, 1500)
}

// Mélanger les joueurs
