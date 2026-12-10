// tournament-app.js — découpé : partie 3/7 (suggestions, toasts, dialogues, sélection aléatoire (UI)) — ordre de chargement à respecter, voir README_DECOUPAGE.md
function showSuggestions(input) {
  const inputValue = input.value.trim().toLowerCase()
  const suggestionsContainer = document.getElementById("suggestionsList")

  // Vider le conteneur de suggestions
  suggestionsContainer.innerHTML = ""

  // Si l'entrée est vide, cacher les suggestions
  if (inputValue.length < 2) {
    suggestionsContainer.style.display = "none"
    return
  }

  // Rechercher des correspondances dans toutes les catégories dynamiquement
  const allMatches = [];
  
  for (const categoryName in machinesData) {
    const categoryMachines = getCategoryPlayers(categoryName);
    const matches = categoryMachines
      .filter(machine => 
        machine.name.toLowerCase().includes(inputValue) && 
        !TournamentApp.players.some(player => player.name === machine.name)
      )
      .map(machine => ({
        name: machine.name,
        category: categoryName
      }));
    
    allMatches.push(...matches);
  }
  
  // Limiter à 10 suggestions
  const limitedMatches = allMatches.slice(0, 10);

  // Si aucune correspondance, afficher un message
  if (limitedMatches.length === 0) {
    const noSuggestions = document.createElement("div")
    noSuggestions.className = "no-suggestions"
    noSuggestions.textContent = "Aucune machine correspondante trouvée"
    suggestionsContainer.appendChild(noSuggestions)
  } else {
    // Créer un élément pour chaque suggestion
    limitedMatches.forEach((match) => {
      const item = document.createElement("div")
      item.className = "suggestion-item"

      const nameSpan = document.createElement("span")
      nameSpan.className = "suggestion-name"
      nameSpan.textContent = match.name

      // Get category metadata
      const categoryData = machinesData[match.category] || {};
      const categoryColor = categoryData.color || '#4b5563';
      const categoryImage = categoryData.imagePath || '';
      
      // Create category pill with branding
      const categoryPill = document.createElement("span")
      categoryPill.className = "suggestion-category-pill"
      categoryPill.style.backgroundColor = categoryColor;
      
      // Utiliser des noms abrégés pour les catégories connues
      const categoryShortNames = {
        'Hacksaw Gaming': 'Hacksaw',
        'Nolimit City': 'Nolimit',
        'Pragmatic Play': 'Pragmatic'
      };
      
      const categoryLabel = categoryShortNames[match.category] || match.category;
      
      // Add logo or initials
      if (categoryImage) {
        const img = document.createElement("img");
        img.src = categoryImage;
        img.alt = match.category;
        img.className = "suggestion-category-logo";
        categoryPill.appendChild(img);
      } else {
        const initialsSpan = document.createElement("span");
        initialsSpan.className = "suggestion-category-initials";
        initialsSpan.textContent = getCategoryInitials(match.category);
        categoryPill.appendChild(initialsSpan);
      }
      
      const labelSpan = document.createElement("span");
      labelSpan.textContent = categoryLabel;
      categoryPill.appendChild(labelSpan);

      item.appendChild(nameSpan)
      item.appendChild(categoryPill)

      // Ajouter un événement de clic pour sélectionner cette suggestion
      item.addEventListener("click", () => {
        input.value = match.name
        suggestionsContainer.style.display = "none"
        // Optionnel : ajouter automatiquement la machine après sélection
        // addPlayer();
      })

      suggestionsContainer.appendChild(item)
    })
  }

  // Afficher le conteneur de suggestions
  suggestionsContainer.style.display = "block"
}

// Afficher une notification toast
function showToast(title, message, type = "default") {
  const toastContainer = document.getElementById("toastContainer")

  const toast = document.createElement("div")
  toast.className = `toast ${type}`

  const toastTitle = document.createElement("div")
  toastTitle.className = "toast-title"
  toastTitle.textContent = title

  const toastMessage = document.createElement("div")
  toastMessage.className = "toast-message"
  toastMessage.textContent = message

  toast.appendChild(toastTitle)
  toast.appendChild(toastMessage)

  toastContainer.appendChild(toast)

  // Supprimer le toast après 3 secondes
  setTimeout(() => {
    toast.style.animation = "slideOut 0.3s ease-out forwards"
    setTimeout(() => {
      toastContainer.removeChild(toast)
    }, 300)
  }, 3000)
}

// Afficher la boîte de dialogue de confirmation
function showConfirmDialog(title, message, confirmCallback) {
  const dialog = document.getElementById("confirmDialog")
  const titleElement = document.getElementById("confirmDialogTitle")
  const messageElement = document.getElementById("confirmDialogMessage")
  const confirmButton = document.getElementById("confirmDialogConfirmBtn")

  titleElement.textContent = title
  messageElement.textContent = message

  // Définir la fonction de rappel pour le bouton de confirmation
  confirmButton.onclick = confirmCallback

  // Afficher l'overlay et la boîte de dialogue
  document.getElementById("overlay").style.display = "block"
  dialog.style.display = "block"
}

// Fermer la boîte de dialogue de confirmation
function closeConfirmDialog() {
  document.getElementById("confirmDialog").style.display = "none"
  document.getElementById("overlay").style.display = "none"
}

// Afficher l'historique des éliminations
function showEliminationHistory() {
  const eliminationList = document.getElementById("eliminationList")
  if (!eliminationList) return
  
  eliminationList.innerHTML = ""

  if (TournamentApp.eliminationHistory.length > 0) {
    TournamentApp.eliminationHistory.forEach((elimination, index) => {
      const li = document.createElement("li")
      li.className = "elimination-item"

      const header = document.createElement("div")
      header.className = "elimination-header"

      const eliminatedPlayer = document.createElement("span")
      eliminatedPlayer.className = "eliminated-player"
      eliminatedPlayer.textContent = elimination.loser

      const round = document.createElement("span")
      round.className = "elimination-round"
      round.textContent = elimination.roundName

      header.appendChild(eliminatedPlayer)
      header.appendChild(round)

      const details = document.createElement("div")
      details.className = "elimination-details"
      details.textContent = `Éliminée par ${escapeHtml(elimination.winner)}`

      const time = document.createElement("div")
      time.className = "elimination-time"
      time.textContent = elimination.time.toLocaleString()

      li.appendChild(header)
      li.appendChild(details)
      li.appendChild(time)

      eliminationList.appendChild(li)
    })
  } else {
    const emptyMessage = document.createElement("p")
    emptyMessage.textContent = "Aucune élimination enregistrée"
    emptyMessage.style.textAlign = "center"
    emptyMessage.style.color = "var(--muted-text)"
    eliminationList.appendChild(emptyMessage)
  }

  const eliminationHistoryModal = document.getElementById("eliminationHistoryModal")
  const overlay = document.getElementById("overlay")
  if (eliminationHistoryModal) eliminationHistoryModal.style.display = "block"
  if (overlay) overlay.style.display = "block"
}

// Fermer l'historique des éliminations
function closeEliminationHistory() {
  const eliminationHistoryModal = document.getElementById("eliminationHistoryModal")
  const overlay = document.getElementById("overlay")
  if (eliminationHistoryModal) eliminationHistoryModal.style.display = "none"
  if (overlay) overlay.style.display = "none"
}

// Afficher/masquer le panneau des gagnants précédents
function toggleWinnersPanel() {
  const panel = document.getElementById("winnersPanel")
  const isVisible = panel.style.display === "block"

  if (isVisible) {
    panel.style.display = "none"
    document.getElementById("overlay").style.display = "none"
  } else {
    updateWinnersDisplay() // Mettre à jour la liste avant d'afficher
    panel.style.display = "block"
    document.getElementById("overlay").style.display = "block"
  }
}

// Afficher la boîte de dialogue de réinitialisation
function showResetConfirmDialog() {
  document.getElementById("resetDialog").style.display = "block"
  document.getElementById("overlay").style.display = "block"
}

// Fermer la boîte de dialogue de réinitialisation
function closeResetDialog() {
  document.getElementById("resetDialog").style.display = "none"
  document.getElementById("overlay").style.display = "none"
}

// Fermer la boîte de dialogue d'annulation de match
function closeUndoConfirmDialog() {
  document.getElementById("undoConfirmDialog").style.display = "none"
  document.getElementById("overlay").style.display = "none"
}

// Afficher la boîte de dialogue de confirmation d'annulation de match
function showUndoConfirmDialog(roundIndex, matchIndex) {
  // Store the current match indices globally
  TournamentApp.currentRoundIndex = roundIndex
  TournamentApp.currentMatchIndex = matchIndex

  const match = TournamentApp.matches[roundIndex][matchIndex]

  // Obtenir les noms des joueurs sans les checkmarks
  const p1Name = match.p1.replace(" ✓", "")
  const p2Name = match.p2.replace(" ✓", "")

  // Déterminer le gagnant et le perdant
  const winnerName = match.p1.includes(" ✓") ? p1Name : p2Name
  const loserName = match.p1.includes(" ✓") ? p2Name : p1Name

  // Définir le message de confirmation
  document.getElementById("undoConfirmMessage").innerHTML =
    `Êtes-vous sûr de vouloir annuler le résultat de ce match entre <strong>${escapeHtml(p1Name)}</strong> et <strong>${escapeHtml(p2Name)}</strong> ?<br><br>` +
    `<strong>${escapeHtml(winnerName)}</strong> ne sera plus considéré comme le vainqueur et <strong>${escapeHtml(loserName)}</strong> sera retiré de la liste des éliminés.`

  // Afficher la boîte de dialogue
  document.getElementById("undoConfirmDialog").style.display = "block"
  document.getElementById("overlay").style.display = "block"
}

// NOUVELLE FONCTION: Afficher la boîte de dialogue de sélection aléatoire améliorée
function showRandomSlotDialog() {
  // Réinitialiser l'état
  document.getElementById("randomSlotResult").style.display = "none"
  document.getElementById("addRandomSlotBtn").style.display = "none"
  document.getElementById("slotSelecting").style.display = "none"
  document.getElementById("selectRandomBtn").disabled = false

  // Réinitialiser l'affichage des boutons
  document.getElementById("selectRandomBtn").style.display = "inline-flex"
  document.getElementById("selectAnotherBtn").style.display = "none"
  document.getElementById("acceptSlotBtn").style.display = "none"
  document.getElementById("rejectSlotBtn").style.display = "none"
  document.getElementById("addRandomSlotBtn").style.display = "none"

  // Réinitialiser les variables
  TournamentApp.selectedSlotsArray = []
  TournamentApp.currentSlotIndex = 0

  // Réinitialiser la sélection à "Toutes les machines"
  TournamentApp.selectedSlotTypes = ["all"]

  // Mettre à jour l'interface
  document.querySelectorAll(".slot-type-option").forEach((option) => {
    const checkbox = option.querySelector('input[type="checkbox"]')
    if (option.dataset.value === "all") {
      option.classList.add("selected")
      checkbox.checked = true
    } else {
      option.classList.remove("selected")
      checkbox.checked = false
    }
  })

  // Mettre à jour les options du dialogue (au cas où les catégories auraient changé)
  updateRandomSlotDialogOptions()
  updateMaxAvailableSlots()

  document.getElementById("randomSlotDialog").style.display = "flex"
  document.getElementById("overlay").style.display = "block"
}

// Fermer la boîte de dialogue de sélection aléatoire
function closeRandomSlotDialog() {
  document.getElementById("randomSlotDialog").style.display = "none"
  document.getElementById("overlay").style.display = "none"

  // Nettoyer le résultat
  const resultElement = document.getElementById("randomSlotResult")
  // Supprimer le compteur s'il existe
  const countElement = document.querySelector("#randomSlotResult div:last-child")
  if (countElement && (countElement.textContent.includes("machine") || countElement.textContent.includes("Machine"))) {
    resultElement.removeChild(countElement)
  }

  // Réinitialiser l'affichage des boutons
  document.getElementById("selectRandomBtn").style.display = "inline-flex"
  document.getElementById("selectAnotherBtn").style.display = "none"
  document.getElementById("acceptSlotBtn").style.display = "none"
  document.getElementById("rejectSlotBtn").style.display = "none"
  document.getElementById("addRandomSlotBtn").style.display = "none"

  // Réinitialiser les variables
  TournamentApp.selectedSlotsArray = []
  TournamentApp.currentSlotIndex = 0
}

// NOUVELLE FONCTION: Fonction pour basculer la sélection d'un type de slot (sélection multiple)
function toggleSlotType(element, type) {
  const checkbox = element.querySelector('input[type="checkbox"]')

  if (type === "all") {
    // Si "Toutes les machines" est sélectionné, désélectionner les autres
    if (!TournamentApp.selectedSlotTypes.includes("all")) {
      TournamentApp.selectedSlotTypes = ["all"]
      // Décocher toutes les autres options
      document.querySelectorAll('.slot-type-option:not([data-value="all"])').forEach((option) => {
        option.classList.remove("selected")
        option.querySelector('input[type="checkbox"]').checked = false
      })
      // Cocher "Toutes les machines"
      element.classList.add("selected")
      checkbox.checked = true
    } else {
      // Si "Toutes les machines" était déjà sélectionné, on ne peut pas le désélectionner
      // (il faut au moins une option sélectionnée)
      return
    }
  } else {
    // Pour les autres options
    if (TournamentApp.selectedSlotTypes.includes(type)) {
      // Désélectionner ce type
      TournamentApp.selectedSlotTypes = TournamentApp.selectedSlotTypes.filter((t) => t !== type)
      element.classList.remove("selected")
      checkbox.checked = false

      // Si "Toutes les machines" était sélectionné, le désélectionner
      if (TournamentApp.selectedSlotTypes.includes("all")) {
        TournamentApp.selectedSlotTypes = TournamentApp.selectedSlotTypes.filter((t) => t !== "all")
        const allOption = document.querySelector('.slot-type-option[data-value="all"]')
        allOption.classList.remove("selected")
        allOption.querySelector('input[type="checkbox"]').checked = false
      }

      // Si aucune option n'est sélectionnée, sélectionner "Toutes les machines"
      if (TournamentApp.selectedSlotTypes.length === 0) {
        TournamentApp.selectedSlotTypes = ["all"]
        const allOption = document.querySelector('.slot-type-option[data-value="all"]')
        allOption.classList.add("selected")
        allOption.querySelector('input[type="checkbox"]').checked = true
      }
    } else {
      // Sélectionner ce type
      TournamentApp.selectedSlotTypes.push(type)
      element.classList.add("selected")
      checkbox.checked = true

      // Si "Toutes les machines" était sélectionné, le désélectionner
      if (TournamentApp.selectedSlotTypes.includes("all")) {
        TournamentApp.selectedSlotTypes = TournamentApp.selectedSlotTypes.filter((t) => t !== "all")
        const allOption = document.querySelector('.slot-type-option[data-value="all"]')
        allOption.classList.remove("selected")
        allOption.querySelector('input[type="checkbox"]').checked = false
      }
    }
  }

  // Mettre à jour l'affichage des providers sélectionnés
  updateSelectedProvidersDisplay()

  // Mettre à jour le nombre maximum de machines disponibles
  updateMaxAvailableSlots()
}

// NOUVELLE FONCTION: Mettre à jour l'affichage des providers sélectionnés
function updateSelectedProvidersDisplay() {
  const displayElement = document.getElementById("selectedProvidersList");
  if (!displayElement) return;
  let html = ""
  TournamentApp.selectedSlotTypes.forEach((type) => {
    if (type === "hacksaw") {
      html += '<span class="provider-tag hacksaw">Hacksaw Gaming</span> '
    } else if (type === "nolimit") {
      html += '<span class="provider-tag nolimit">Nolimit City</span> '
    } else if (type === "pragmatic") {
      html += '<span class="provider-tag pragmatic">Pragmatic Play</span> '
    }
  })
  displayElement.innerHTML = html || '<span style="color: var(--muted-text);">Aucun provider sélectionné</span>'
}

// MODIFICATION: Fonction pour mettre à jour le nombre maximum de machines disponibles
function updateMaxAvailableSlots() {
  // Mettre à jour le compteur global de machines disponibles
  const totalMachines = Object.values(machinesData).reduce((sum, category) => {
    const count = Array.isArray(category.players) ? category.players.length : 0;
    return sum + count;
  }, 0);
  const countElement = document.getElementById('count');
  if (countElement) {
    countElement.textContent = `Slot ajoutés : ${TournamentApp.players.length}/16 (${totalMachines} machines disponibles)`;
  }

  let availableSlots = []

  if (TournamentApp.selectedSlotTypes.includes("all")) {
    // Collecter toutes les machines de toutes les catégories dynamiquement
    for (const category in machinesData) {
      const categoryMachines = getCategoryPlayers(category).map(m => m.name);
      availableSlots = availableSlots.concat(categoryMachines);
    }
    availableSlots = availableSlots.filter((slot) => !TournamentApp.players.some((player) => player.name === slot))
  } else {
    // Combiner les machines des providers sélectionnés dynamiquement
    TournamentApp.selectedSlotTypes.forEach(typeKey => {
      // Trouver la catégorie correspondante
      const categoryOption = document.querySelector(`.slot-type-option[data-value="${typeKey}"]`);
      if (categoryOption) {
        const categoryName = categoryOption.getAttribute('data-category');
        if (machinesData[categoryName]) {
          const categorySlots = getCategoryPlayers(categoryName)
            .map(m => m.name)
            .filter(slot => !TournamentApp.players.some(player => player.name === slot));
          availableSlots = availableSlots.concat(categorySlots);
        }
      }
    });
  }

  // Mettre à jour l'affichage du nombre total de machines disponibles
  const maxAvailableElement = document.getElementById("maxAvailable");
  if (maxAvailableElement) {
    maxAvailableElement.textContent = availableSlots.length;
  }

  // Limiter le nombre maximum dans l'input
  const slotCountInput = document.getElementById("slotCount")
  if (slotCountInput) {
    const maxSelectable = Math.min(16, 16 - TournamentApp.players.length)
    slotCountInput.max = Math.min(availableSlots.length, maxSelectable)

    if (Number.parseInt(slotCountInput.value) > Number.parseInt(slotCountInput.max)) {
      slotCountInput.value = slotCountInput.max
    }

    if (Number.parseInt(slotCountInput.value) > 16) {
      slotCountInput.value = 16
    }
  }
}

// Fonction pour valider le nombre de machines sélectionnées
function validateSlotCount(input) {
  // S'assurer que la valeur ne dépasse jamais 16
  if (Number.parseInt(input.value) > 16) {
    input.value = 16
    showToast("Limite atteinte", "Le nombre maximum de machines sélectionnables est de 16.", "warning")
  }

  // Mettre à jour le nombre maximum disponible
  updateMaxAvailableSlots()
}

// Fonction pour mettre à jour l'interface après l'ajout d'une machine
function updateRandomSlotInterface() {
  // Mettre à jour le nombre maximum de machines disponibles
  updateMaxAvailableSlots()

  // Mettre à jour l'affichage des joueurs
  updatePlayersDisplay()

  // Mettre à jour le compteur de machines
  document.getElementById("count").innerText = `Slot ajoutés : ${TournamentApp.players.length}/16`
}

