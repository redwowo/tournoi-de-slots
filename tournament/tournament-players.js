// tournament-app.js — découpé : partie 2/7 (dates, stockage local, thème, joueurs, affichage) — ordre de chargement à respecter, voir README_DECOUPAGE.md
// ===== NORMALISATEUR DE DATES FIRESTORE =====

// Helper function to normalize dates from Firestore state
// Converts Firestore Timestamps and date strings to Date objects
function normalizeStateDates(state) {
  if (!state) return state;

  // Helper to convert a single date/timestamp value
  const convertToDate = (value) => {
    if (!value) return value;
    
    // If it's already a Date object, return as is
    if (value instanceof Date) {
      return value;
    }
    
    // If it has a toDate method (Firestore Timestamp), use it
    if (value && typeof value.toDate === 'function') {
      return value.toDate();
    }
    
    // If it's a string, parse it as a Date
    if (typeof value === 'string') {
      return new Date(value);
    }
    
    return value;
  };

  // Normalize previousWinners dates
  if (state.previousWinners && Array.isArray(state.previousWinners)) {
    state.previousWinners = state.previousWinners.map(winner => ({
      ...winner,
      date: convertToDate(winner.date)
    }));
  }

  // Normalize eliminationHistory times
  if (state.eliminationHistory && Array.isArray(state.eliminationHistory)) {
    state.eliminationHistory = state.eliminationHistory.map(elimination => ({
      ...elimination,
      time: convertToDate(elimination.time)
    }));
  }

  return state;
}

// ===== FONCTIONS UI =====

// Fonction pour sauvegarder les données dans localStorage
function saveDataToLocalStorage() {
  const tournamentData = {
    players: TournamentApp.players,
    matches: TournamentApp.matches,
    eliminated: TournamentApp.eliminated,
    winner: TournamentApp.winner,
    tournamentStarted: TournamentApp.tournamentStarted,
    eliminationHistory: TournamentApp.eliminationHistory,
    previousWinners: TournamentApp.previousWinners,
    tournamentCompleted: TournamentApp.tournamentCompleted,
  }
  localStorage.setItem("tournamentData", JSON.stringify(tournamentData))
}

// Fonction pour charger les données depuis localStorage
function loadDataFromLocalStorage() {
  // CORRECTION: Empêcher le chargement depuis localStorage si le mode spectateur est actif.
  // La logique est déjà couverte par l'initialisation du DOM, mais c'est une sécurité supplémentaire.
  if (isSpectatorMode) {
      return;
  }
  
  const savedData = localStorage.getItem("tournamentData")
  if (savedData) {
    try {
      const tournamentData = JSON.parse(savedData)
      TournamentApp.players = tournamentData.players || []
      TournamentApp.matches = tournamentData.matches || []
      TournamentApp.eliminated = tournamentData.eliminated || []
      TournamentApp.winner = tournamentData.winner || ""
      TournamentApp.tournamentStarted = tournamentData.tournamentStarted || false
      TournamentApp.tournamentCompleted = tournamentData.tournamentCompleted || false
      TournamentApp.eliminationHistory = tournamentData.eliminationHistory || []
      TournamentApp.previousWinners = tournamentData.previousWinners || []

      // Normalize dates from localStorage (handle both strings and Date objects)
      TournamentApp.eliminationHistory.forEach((item) => {
        if (typeof item.time === "string" || (item.time && typeof item.time.toDate === 'function')) {
          item.time = new Date(item.time)
        }
      })

      // Normalize dates from localStorage for previous winners
      TournamentApp.previousWinners.forEach((item) => {
        if (typeof item.date === "string" || (item.date && typeof item.date.toDate === 'function')) {
          item.date = new Date(item.date)
        }
      })

      // Mettre à jour l'affichage des gagnants précédents
      updateWinnersDisplay()

      // Mettre à jour l'interface utilisateur
      updatePlayersDisplay()
      document.getElementById("count").innerText = `Slot ajoutés : ${TournamentApp.players.length}/16`

      // Afficher/masquer les éléments appropriés
      if (TournamentApp.tournamentStarted) {
        document.getElementById("bracket").style.display = "flex"
        document.getElementById("resetButton").style.display = "block"
        document.getElementById("launchDraw").style.display = "none"
        document.getElementById("addPlayerContainer").style.display = "none"
        document.getElementById("randomSlotBtn").style.display = "none"

        if (TournamentApp.eliminationHistory.length > 0) {
          const eliminationHistoryBtn = document.getElementById("eliminationHistoryBtn")
          if (eliminationHistoryBtn) {
            eliminationHistoryBtn.style.display = "block"
          }
        }

        renderBracket()
      } else {
        if (TournamentApp.players.length === 16) {
          document.getElementById("addPlayerContainer").style.display = "none"
          document.getElementById("randomSlotBtn").style.display = "none"
          document.getElementById("launchDraw").style.display = "block"
        }
      }

      showToast("Données chargées", "Les données du tournoi précédent ont été restaurées.", "success")
    } catch (error) {
      console.error("Erreur lors du chargement des données:", error)
      // En cas d'erreur, réinitialiser les données
      clearAllData()
    }
  }
}

// Initialiser le thème (Note: Main theme handling is done by tournament-navigation.js)
function initTheme() {
  // Vérifier si un thème est enregistré dans localStorage
  const savedTheme = localStorage.getItem("theme")
  if (savedTheme) {
    document.documentElement.className = savedTheme
  } else {
    // Vérifier les préférences système
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      document.documentElement.className = "dark"
    } else {
      // Si aucune préférence n'est définie, utiliser le thème clair par défaut
      document.documentElement.className = "light"
    }
  }
  // Note: Theme icon update and toggle handling is done by tournament-navigation.js
}

// Theme functions moved to tournament-navigation.js

// Modifier la fonction addPlayer pour s'assurer que le bouton de tirage apparaît correctement
function addPlayer() {
  // Empêcher les actions en mode spectateur
  if (isSpectatorMode) {
    showToast("Mode spectateur", "Vous ne pouvez pas modifier le tournoi en mode spectateur", "warning");
    return;
  }
  
  const nameInput = document.getElementById("playerName")
  const name = nameInput.value.trim()

  // Vérifier si le nom est vide
  if (!name) {
    showToast("Nom invalide", "Veuillez entrer un nom de machine valide.", "error")
    return
  }

  // Vérifier si le joueur existe déjà (insensible à la casse)
  const playerExists = TournamentApp.players.some((player) => player.name.toLowerCase() === name.toLowerCase())

  if (playerExists) {
    showToast("Machine déjà inscrite", "Cette machine est déjà inscrite au tournoi !", "error")
    // Mettre en surbrillance le champ de saisie
    nameInput.focus()
    nameInput.classList.add("input-error")
    // Retirer la classe après un délai
    setTimeout(() => {
      nameInput.classList.remove("input-error")
    }, 2000)
    return
  }

  // Ajouter le joueur si la limite n'est pas atteinte
  if (TournamentApp.players.length < 16) {
    // Déterminer la catégorie dynamiquement en cherchant dans toutes les catégories
    let category = "";
    
    for (const categoryName in machinesData) {
      const categoryMachines = getCategoryPlayers(categoryName);
      if (categoryMachines.some(machine => machine.name === name)) {
        category = categoryName;
        break;
      }
    }

    // Ajouter le joueur avec sa catégorie
    TournamentApp.players.push({
      name: name,
      category: category,
    })
    nameInput.value = ""
    document.getElementById("count").innerText = `Slot ajoutés : ${TournamentApp.players.length}/16`
    updatePlayersDisplay()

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

    debugLog("Nombre de joueurs:", TournamentApp.players.length) // Débogage

    // Vérifier si on a atteint 16 joueurs
    if (TournamentApp.players.length >= 16) {
      debugLog("16 joueurs atteints, affichage du bouton de tirage") // Débogage
      // Cacher le conteneur d'ajout de joueurs
      document.getElementById("addPlayerContainer").style.display = "none"
      document.getElementById("randomSlotBtn").style.display = "none"
      // Afficher le bouton de tirage
      document.getElementById("launchDraw").style.display = "block"
    }

    showToast("Machine ajoutée", `${name} a été ajoutée au tournoi.`, "success")
  } else if (TournamentApp.players.length >= 16) {
    showToast("Limite atteinte", "Le tournoi est limité à 16 machines !", "error")
  }
}

// NOUVELLE FONCTION: Fonction pour supprimer un joueur
function removePlayer(index) {
  if (TournamentApp.tournamentStarted) {
    showToast("Action impossible", "Impossible de retirer une machine une fois le tournoi commencé.", "error")
    return
  }

  const removedPlayer = TournamentApp.players[index]
  TournamentApp.players.splice(index, 1)

  updatePlayersDisplay()
  document.getElementById("count").innerText = `Slot ajoutés : ${TournamentApp.players.length}/16`

  // Réafficher les contrôles d'ajout si nécessaire
  if (TournamentApp.players.length < 16) {
    document.getElementById("addPlayerContainer").style.display = "block"
    document.getElementById("randomSlotBtn").style.display = "block"
    document.getElementById("launchDraw").style.display = "none"
  }

  saveDataToLocalStorage()
  showToast("Machine retirée", `${escapeHtml(removedPlayer.name)} a été retirée du tournoi.`, "success")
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

// Modifier la fonction updatePlayersDisplay pour ajouter des liens
function updatePlayersDisplay() {
  const ul = document.getElementById("playersDisplay")
  ul.innerHTML = ""

  TournamentApp.players.forEach((player, index) => {
    const li = document.createElement("li")
    li.id = `player-list-${toSafeId(player.name)}`

    const playerItem = document.createElement("div")
    playerItem.className = "player-item"

    const playerInfo = document.createElement("div")
    playerInfo.style.display = "flex"
    playerInfo.style.alignItems = "center"

    // Créer un élément lien pour chaque machine
    const playerElement = document.createElement("a")
    playerElement.href = getMachineURL(player.name, player.category)
    playerElement.target = "_blank" // Ouvrir dans un nouvel onglet
    playerElement.rel = "noopener noreferrer" // Sécurité pour les liens externes
    playerElement.style.textDecoration = "none" // Enlever le soulignement par défaut
    playerElement.style.color = "inherit" // Garder la couleur du texte
    playerElement.style.cursor = "pointer" // Montrer que c'est cliquable
    playerElement.textContent = player.name

    // Ajouter la classe eliminated si nécessaire
    if (TournamentApp.eliminated.includes(player.name)) {
      playerElement.classList.add("eliminated")
    }

    playerInfo.appendChild(playerElement)

    // Ajouter le badge de catégorie seulement si la machine a une catégorie
    if (player.category) {
      // Get category metadata
      const categoryData = machinesData[player.category] || {};
      const categoryColor = categoryData.color || '#4b5563';
      const categoryImage = categoryData.imagePath || '';
      
      const categoryBadge = document.createElement("span")
      categoryBadge.className = "category-badge-branded"
      categoryBadge.style.backgroundColor = categoryColor;
      
      // Add logo or initials
      if (categoryImage) {
        const img = document.createElement("img");
        img.src = categoryImage;
        img.alt = player.category;
        img.className = "category-badge-logo";
        categoryBadge.appendChild(img);
      } else {
        const initialsSpan = document.createElement("span");
        initialsSpan.className = "category-badge-initials";
        initialsSpan.textContent = getCategoryInitials(player.category);
        categoryBadge.appendChild(initialsSpan);
      }
      
      // Add category short name
      const categoryShortNames = {
        'Hacksaw Gaming': 'Hacksaw',
        'Nolimit City': 'Nolimit',
        'Pragmatic Play': 'Pragmatic'
      };
      const shortName = categoryShortNames[player.category] || player.category;
      const labelSpan = document.createElement("span");
      labelSpan.textContent = shortName;
      categoryBadge.appendChild(labelSpan);
      
      playerInfo.appendChild(categoryBadge)
    }

    const removeButton = document.createElement("button")
    removeButton.innerHTML = '<img src="/croix.png" alt="Supprimer" width="16" height="16">'
    removeButton.className = "remove-btn"
    removeButton.title = "Retirer cette machine"
    removeButton.onclick = () => {
      removePlayer(index)
    }

    // Désactiver le bouton de suppression si le tournoi a commencé
    if (TournamentApp.tournamentStarted) {
      removeButton.disabled = true
      removeButton.style.opacity = "0.5"
      removeButton.style.cursor = "not-allowed"
    }

    playerItem.appendChild(playerInfo)
    playerItem.appendChild(removeButton)

    li.appendChild(playerItem)
    ul.appendChild(li)
  })
}

// Mettre à jour l'affichage des gagnants précédents
function updateWinnersDisplay() {
  const winnersList = document.getElementById("winnersList")
  winnersList.innerHTML = ""

  if (TournamentApp.previousWinners.length > 0) {
    TournamentApp.previousWinners.sort((a, b) => b.date - a.date) // Trier par date décroissante

    TournamentApp.previousWinners.forEach((winner) => {
      const li = document.createElement("li")
      li.className = "winner-item"

      const trophy = document.createElement("div")
      trophy.className = "winner-trophy"
      trophy.textContent = "🏆"

      const info = document.createElement("div")
      info.className = "winner-info"

      const name = document.createElement("div")
      name.className = "winner-name"
      name.textContent = winner.name

      const date = document.createElement("div")
      date.className = "winner-date"
      date.textContent = winner.date.toLocaleDateString()

      info.appendChild(name)
      info.appendChild(date)

      li.appendChild(trophy)
      li.appendChild(info)

      winnersList.appendChild(li)
    })
  } else {
    const noWinners = document.createElement("li")
    noWinners.className = "no-winners"
    noWinners.textContent = "Aucun gagnant enregistré"
    winnersList.appendChild(noWinners)
  }
}

// Fonction pour afficher les suggestions de machines (dynamique pour toutes catégories)
