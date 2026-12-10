// tournament-app.js — découpé : partie 4/7 (bracket, matchs, vainqueurs, scores, réinitialisation) — ordre de chargement à respecter, voir README_DECOUPAGE.md
// ===== FONCTIONS TOURNAMENT =====

// Initialiser le bracket
function initBracket() {
  TournamentApp.matches = []
  for (let i = 0; i < 4; i++) {
    TournamentApp.matches[i] = []
    for (let j = 0; j < Math.pow(2, 4 - i - 1); j++) {
      TournamentApp.matches[i][j] = { p1: "", p2: "", score1: "", score2: "" }
    }
  }
  renderBracket()
}

// Rendre le bracket
function renderBracket() {
  const bracket = document.getElementById("bracket")
  bracket.innerHTML = ""
  const rounds = ["🎯 Huitièmes", "🏅 Quarts", "🥈 Demi-finales", "🏆 Finale"]

  for (let i = 0; i < 4; i++) {
    const round = document.createElement("div")
    round.className = "round"

    const roundTitle = document.createElement("h3")
    roundTitle.textContent = rounds[i]
    round.appendChild(roundTitle)

    const matchCount = Math.pow(2, 4 - i - 1)
    for (let j = 0; j < matchCount; j++) {
      const matchWrapper = document.createElement("div")
      matchWrapper.className = "match-wrapper"
      matchWrapper.id = `match-wrapper-${i}-${j}`

      const match = document.createElement("div")
      match.className = "match"
      match.id = `match-${i}-${j}`
      match.innerHTML = renderMatchButtons(i, j)

      matchWrapper.appendChild(match)

      // Ajouter les connecteurs pour les lignes
      if (i < 3) {
        // Pas de connecteur pour la finale
        // Connecteur horizontal vers la droite
        const horizontalConnector = document.createElement("div")
        horizontalConnector.className = "connector connector-horizontal"
        horizontalConnector.style.top = "50%"
        matchWrapper.appendChild(horizontalConnector)
      }

      // Connecteur vertical pour les matchs qui ne sont pas le dernier de leur round
      if (j % 2 === 0 && j < matchCount - 1) {
        const verticalConnector = document.createElement("div")
        verticalConnector.className = "connector connector-vertical"
        verticalConnector.style.top = "100%"
        verticalConnector.style.height = "2rem"
        matchWrapper.appendChild(verticalConnector)
      }

      round.appendChild(matchWrapper)
    }
    bracket.appendChild(round)
  }

  // Ajuster les espacements pour les rounds avec moins de matchs
  adjustBracketSpacing()
}

// Ajuster les espacements pour que les lignes se connectent correctement
function adjustBracketSpacing() {
  for (let i = 1; i < 4; i++) {
    // Commencer au deuxième round (quarts)
    const prevRoundMatchCount = Math.pow(2, 4 - i)
    const currentRoundMatchCount = Math.pow(2, 4 - i - 1)

    for (let j = 0; j < currentRoundMatchCount; j++) {
      const matchWrapper = document.getElementById(`match-wrapper-${i}-${j}`)
      if (matchWrapper) {
        // Calculer la hauteur totale que devrait occuper ce match
        // Augmenté le multiplicateur de 4 à 6 pour plus d'espace
        const totalHeight = (prevRoundMatchCount / currentRoundMatchCount) * 6 + "rem"
        matchWrapper.style.height = totalHeight

        // Centrer le match dans son wrapper
        const match = matchWrapper.querySelector(".match")
        if (match) {
          match.style.position = "absolute"
          match.style.top = "50%"
          match.style.transform = "translateY(-50%)"
          match.style.width = "calc(100% - 1rem)"
        }
      }
    }
  }
}

// Rendre les boutons de match
function renderMatchButtons(i, j) {
  const match = TournamentApp.matches[i][j]
  const p1HasCheckmark = match.p1 && match.p1.includes(" ✓")
  const p2HasCheckmark = match.p2 && match.p2.includes(" ✓")
  const p1Name = match.p1 ? match.p1.replace(" ✓", "") : ""
  const p2Name = match.p2 ? match.p2.replace(" ✓", "") : ""

  // Vérifier si les deux joueurs sont présents
  const bothPlayersPresent = match.p1 && match.p2
  const matchCompleted = p1HasCheckmark || p2HasCheckmark

  // Classes et attributs pour le joueur 1
  let p1Classes = "player-btn"
  let p1Disabled = "disabled"
  if (match.p1) {
    if (p1HasCheckmark) {
      p1Classes += " winner"
    } else if (!bothPlayersPresent) {
      // p1Classes += " waiting" // On retire la classe waiting pour ne pas afficher le message sur le bouton
    } else if (!matchCompleted && !TournamentApp.tournamentCompleted) {
      p1Disabled = ""
    }
  }

  // Classes et attributs pour le joueur 2
  let p2Classes = "player-btn"
  let p2Disabled = "disabled"
  if (match.p2) {
    if (p2HasCheckmark) {
      p2Classes += " winner"
    } else if (!bothPlayersPresent) {
      // p2Classes += " waiting" // On retire la classe waiting pour ne pas afficher le message sur le bouton
    } else if (!matchCompleted && !TournamentApp.tournamentCompleted) {
      p2Disabled = ""
    }
  }

  // Ajouter le checkmark pour le gagnant
  const p1Display = p1HasCheckmark ? `${escapeHtml(p1Name)} <span class="checkmark">✓</span>` : escapeHtml(match.p1)
  const p2Display = p2HasCheckmark ? `${escapeHtml(p2Name)} <span class="checkmark">✓</span>` : escapeHtml(match.p2)

  // Si c'est la finale et le tournoi est terminé, forcer l'affichage du gagnant même si le checkmark a sauté
  let finaleWinner = null;
  if (i === 3 && TournamentApp.tournamentCompleted) {
    if (p1Name === TournamentApp.winner) finaleWinner = 'p1';
    if (p2Name === TournamentApp.winner) finaleWinner = 'p2';
  }

  // Correction : les boutons ne sont désactivés que pour la finale si le tournoi est terminé
  const isFinale = (i === 3);
  const tournoiFini = TournamentApp.tournamentCompleted;

  const btn1 = match.p1
    ? `<button class="${p1Classes}${((isFinale && ((p1HasCheckmark && tournoiFini) || finaleWinner==='p1')) ? ' finale-winner' : '')}"
        ${(isFinale && tournoiFini) || !match.p1 || !match.p2 || matchCompleted ? 'disabled' : ''}
        onclick="setWinner(${i}, ${j}, '${p1Name.replace(/'/g, "\\'")}')" title="${p1Name}">${p1Display}${((isFinale && ((p1HasCheckmark && tournoiFini) || finaleWinner==='p1')) ? '<span class=\"winner-crown\">👑</span>' : '')}</button>`
    : `<button class="player-btn" disabled>---</button>`

  const btn2 = match.p2
    ? `<button class="${p2Classes}${((isFinale && ((p2HasCheckmark && tournoiFini) || finaleWinner==='p2')) ? ' finale-winner' : '')}"
        ${(isFinale && tournoiFini) || !match.p1 || !match.p2 || matchCompleted ? 'disabled' : ''}
        onclick="setWinner(${i}, ${j}, '${p2Name.replace(/'/g, "\\'")}')" title="${p2Name}">${p2Display}${((isFinale && ((p2HasCheckmark && tournoiFini) || finaleWinner==='p2')) ? '<span class=\"winner-crown\">👑</span>' : '')}</button>`
    : `<button class="player-btn" disabled>---</button>`

  let matchHtml = `${btn1}${btn2}`

  // Ajouter un message d'information si un seul joueur est présent
  if ((match.p1 && !match.p2) || (!match.p1 && match.p2)) {
    matchHtml += `<div class="match-info">En attente du second joueur</div>`
  }

  // Ajouter les champs de score si les deux joueurs sont présents
  if (bothPlayersPresent) {
    // Si le match est terminé, afficher les scores dans une boîte de score
    if (matchCompleted) {
      if (match.score1 !== "" || match.score2 !== "") {
        matchHtml += `
                <div class="score-box">
                    <div class="score-box-value">
                        <span>${match.score1 || "0"}</span>
                        <span>-</span>
                        <span>${match.score2 || "0"}</span>
                    </div>
                </div>`
      }
    } else {
      // Sinon, afficher les champs de saisie de score
      matchHtml += `
            <div class="score-inputs">
                <input type="number" min="0" class="score-input" id="score1-${i}-${j}" 
                    value="${match.score1}" placeholder="0" 
                    style="${match.score1 ? "width: " + Math.max(45, match.score1.toString().length * 10 + 25) + "px" : ""}"
                    onchange="updateScore(${i}, ${j}, 'score1', this.value)"
                    oninput="this.style.width = Math.max(45, (this.value.length * 10) + 25) + 'px'">
                <span class="score-separator">-</span>
                <input type="number" min="0" class="score-input" id="score2-${i}-${j}" 
                    value="${match.score2}" placeholder="0" 
                    style="${match.score2 ? "width: " + Math.max(45, match.score2.toString().length * 10 + 25) + "px" : ""}"
                    onchange="updateScore(${i}, ${j}, 'score2', this.value)"
                    oninput="this.style.width = Math.max(45, (this.value.length * 10) + 25) + 'px'">
            </div>`
    }
  }

  // Ajouter un bouton d'annulation si le match est terminé et que le tournoi n'est pas terminé
  if (matchCompleted && !TournamentApp.tournamentCompleted) {
    matchHtml += `<button class="undo-match-btn" onclick="showUndoConfirmDialog(${i}, ${j})">
            <span class="undo-icon">↺</span> Annuler ce match
        </button>`
  }

  // Affichage spécial pour la finale terminée : gagnant doré + perdant grisé
  if (i === 3 && TournamentApp.tournamentCompleted && TournamentApp.winner) {
    const winnerName = TournamentApp.winner;
    let loserName = '';
    if (match.p1 && match.p2) {
      const p1Name = match.p1.replace(' ✓', '');
      const p2Name = match.p2.replace(' ✓', '');
      loserName = (p1Name === winnerName) ? p2Name : p1Name;
    }
    return `
      <div style="display:flex;flex-direction:column;align-items:center;gap:0.5em;">
        <button class="player-btn finale-winner" style="width:100%;font-size:1.2em;display:flex;align-items:center;justify-content:center;gap:0.5em;" disabled>
          <span>${escapeHtml(winnerName)}</span> <span class=\"winner-crown\" style=\"font-size:1.3em;vertical-align:middle;\">👑</span>
        </button>
        ${loserName ? `<button class=\"player-btn\" style=\"width:100%;opacity:0.6;cursor:not-allowed;background:#888;color:#222;font-size:1.1em;\" disabled>${escapeHtml(loserName)}</button>` : ''}
      </div>
    `;
  }

  return matchHtml
}

// NOUVELLE FONCTION pour vérifier et propager les annulations aux tours suivants
function checkAndPropagateUndos(roundIndex, matchIndex, playerName) {
  if (roundIndex >= 3) return // Arrêter à la finale

  const nextRound = roundIndex + 1
  const nextMatchIndex = Math.floor(matchIndex / 2)

  if (nextRound < TournamentApp.matches.length) {
    const nextMatch = TournamentApp.matches[nextRound][nextMatchIndex]

    // Vérifier si le joueur est présent dans le match suivant
    if (nextMatch.p1 === playerName) {
      nextMatch.p1 = ""
      nextMatch.score1 = ""
      // Continuer la propagation
      checkAndPropagateUndos(nextRound, nextMatchIndex, playerName)
    } else if (nextMatch.p2 === playerName) {
      nextMatch.p2 = ""
      nextMatch.score2 = ""
      // Continuer la propagation
      checkAndPropagateUndos(nextRound, nextMatchIndex, playerName)
    }
  }
}

// Définir le gagnant d'un match
function setWinner(roundIndex, matchIndex, winnerName) {
  // Empêcher les actions en mode spectateur
  if (isSpectatorMode) {
    showToast("Mode spectateur", "Vous ne pouvez pas modifier le tournoi en mode spectateur", "warning");
    return;
  }

  // Vérifier si le tournoi est déjà terminé
  if (TournamentApp.tournamentCompleted) {
    showToast("Action impossible", "Le tournoi est déjà terminé avec un gagnant déclaré !", "error")
    return
  }

  const match = TournamentApp.matches[roundIndex][matchIndex]

  // Vérifier si les deux joueurs sont présents
  if (!match.p1 || !match.p2) {
    showToast(
      "Action impossible",
      "Impossible de déterminer un gagnant tant que les deux machines ne sont pas présentes !",
      "error",
    )
    return
  }

  // Nettoyer les noms des joueurs (enlever les checkmarks s'ils existent)
  const p1Name = match.p1.replace(" ✓", "")
  const p2Name = match.p2.replace(" ✓", "")

  // Déterminer le perdant
  const loserName = p1Name === winnerName ? p2Name : p1Name

  // Ajouter le perdant à la liste des éliminés s'il n'y est pas déjà
  if (!TournamentApp.eliminated.includes(loserName)) {
    TournamentApp.eliminated.push(loserName)
    const playerElement = document.querySelector(`#player-list-${toSafeId(loserName)} .player-item a`)
    if (playerElement) playerElement.classList.add("eliminated")

    // Ajouter à l'historique des éliminations
    const roundNames = ["Huitièmes", "Quarts", "Demi-finales", "Finale"]
    TournamentApp.eliminationHistory.push({
      winner: winnerName,
      loser: loserName,
      round: roundIndex,
      roundName: roundNames[roundIndex],
      time: new Date(),
    })

    // Afficher le bouton d'historique des éliminations s'il n'est déjà visible
    const eliminationHistoryBtn = document.getElementById("eliminationHistoryBtn")
    if (eliminationHistoryBtn) {
      eliminationHistoryBtn.style.display = "block"
    }

    showToast(`${loserName} éliminée !`, `${escapeHtml(winnerName)} remporte le match et avance au prochain tour.`, "success")
    updatePlayersDisplay()
  }

  // Marquer le match actuel comme terminé
  if (p1Name === winnerName) {
    TournamentApp.matches[roundIndex][matchIndex].p1 = winnerName + " ✓"
    TournamentApp.matches[roundIndex][matchIndex].p2 = loserName
  } else {
    TournamentApp.matches[roundIndex][matchIndex].p2 = winnerName + " ✓"
    TournamentApp.matches[roundIndex][matchIndex].p1 = loserName
  }

  // Conserver les scores existants (ne pas les réinitialiser)
  // Les scores sont maintenant purement informatifs

  const nextRound = roundIndex + 1
  const nextMatchIndex = Math.floor(matchIndex / 2)

  // Faire avancer le gagnant au prochain tour
  if (nextRound < 4) {
    const nextMatch = TournamentApp.matches[nextRound][nextMatchIndex]

    // Déterminer si le joueur doit être placé en position p1 ou p2
    // Si le match actuel a un index pair, le gagnant va en p1, sinon en p2
    if (matchIndex % 2 === 0) {
      nextMatch.p1 = winnerName
      // Ne pas réinitialiser le score1, juste le définir s'il n'existe pas
      if (nextMatch.score1 === undefined) nextMatch.score1 = ""
    } else {
      nextMatch.p2 = winnerName
      // Ne pas réinitialiser le score2, juste le définir s'il n'existe pas
      if (nextMatch.score2 === undefined) nextMatch.score2 = ""
    }

    renderBracket()
  } else {
    // C'est la finale, nous avons un gagnant du tournoi
    TournamentApp.winner = winnerName
    TournamentApp.tournamentCompleted = true // Marquer le tournoi comme terminé
    showVictoryMessage(winnerName)
    renderBracket() // <-- Ajouté pour forcer la mise à jour visuelle du bracket
  }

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
  });
}

// Afficher le message de victoire
function showVictoryMessage(winnerName) {
  document.getElementById("winnerText").innerHTML =
    `🏆 Félicitations <strong>${escapeHtml(winnerName)}</strong>, grande gagnante du tournoi ! 🎉`
  document.getElementById("victoryMessage").style.display = "block"
  document.getElementById("overlay").style.display = "block"
  launchConfetti();
}

// Fermer le message de victoire
function closeVictoryMessage() {
  // Ajouter le gagnant à la liste des gagnants précédents
  if (TournamentApp.winner) {
    TournamentApp.previousWinners.push({
      name: TournamentApp.winner,
      date: new Date(),
    })

    // Mettre à jour l'affichage des gagnants
    updateWinnersDisplay()

    // Afficher un message indiquant que le tournoi est terminé
    if (TournamentApp.tournamentCompleted) {
      showToast(
        "Tournoi terminé",
        `${escapeHtml(TournamentApp.winner)} est la grande gagnante ! Pour commencer un nouveau tournoi, utilisez le bouton "Réinitialiser le tournoi".`,
        "success",
      )
    }

    // Sauvegarder les données
    saveDataToLocalStorage()
  }

  document.getElementById("victoryMessage").style.display = "none"
  document.getElementById("overlay").style.display = "none"
  stopConfetti();
}

// Réinitialiser le tournoi avec option
function resetTournamentWithOption(keepPlayers) {
  // Empêcher les actions en mode spectateur
  if (isSpectatorMode) {
    showToast("Mode spectateur", "Vous ne pouvez pas modifier le tournoi en mode spectateur", "warning");
    return;
  }
  
  // Sauvegarder la liste des joueurs si demandé
  const savedPlayers = keepPlayers ? [...TournamentApp.players] : []

  // Réinitialiser les variables
  TournamentApp.players = keepPlayers ? savedPlayers : []
  TournamentApp.matches = []
  TournamentApp.eliminated = []
  TournamentApp.eliminationHistory = []
  TournamentApp.winner = ""
  TournamentApp.tournamentStarted = false
  TournamentApp.tournamentCompleted = false // Réinitialiser l'état de complétion du tournoi

  // Réinitialiser l'interface
  const bracket = document.getElementById("bracket");
  if (bracket) bracket.style.display = "none";
  const resetButton = document.getElementById("resetButton");
  if (resetButton) resetButton.style.display = "none";
  const launchDraw = document.getElementById("launchDraw");
  if (launchDraw) launchDraw.style.display = keepPlayers && TournamentApp.players.length === 16 ? "block" : "none";
  const eliminationHistoryBtn = document.getElementById("eliminationHistoryBtn");
  if (eliminationHistoryBtn) eliminationHistoryBtn.style.display = TournamentApp.eliminationHistory && TournamentApp.eliminationHistory.length > 0 ? "block" : "none";
  const count = document.getElementById("count");
  if (count) count.innerText = `Slot ajoutés : ${TournamentApp.players.length}/16`;

  // Mettre à jour l'affichage des joueurs
  updatePlayersDisplay()

  // Réafficher le conteneur d'ajout de joueurs si nécessaire
  const addPlayerContainer = document.getElementById("addPlayerContainer");
  if (addPlayerContainer) addPlayerContainer.style.display = keepPlayers && TournamentApp.players.length === 16 ? "none" : "block";
  const randomSlotBtn = document.getElementById("randomSlotBtn");
  if (randomSlotBtn) randomSlotBtn.style.display = keepPlayers && TournamentApp.players.length === 16 ? "none" : "block";

  // Initialiser un nouveau bracket
  initBracket()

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

  showToast(
    "Tournoi réinitialisé",
    keepPlayers
      ? "Le tournoi a été réinitialisé en conservant la liste des machines."
      : "Toutes les données du tournoi ont été effacées.",
    "success",
  )

  // Fermer la boîte de dialogue
  closeResetDialog()

  // Juste avant d'accéder à loadingOverlay.style.display = "none" dans resetTournamentWithOption
  const loadingOverlay = document.getElementById("loadingOverlay");
  if (loadingOverlay) loadingOverlay.style.display = "none";

  // Keep the user on the current tournament page - no redirect needed
}

// Effacer toutes les données
function clearAllData() {
  // Empêcher les actions en mode spectateur
  if (isSpectatorMode) {
    showToast("Mode spectateur", "Vous ne pouvez pas modifier le tournoi en mode spectateur", "warning");
    return;
  }
  
  localStorage.removeItem("tournamentData")
  
  // Réinitialiser l'état du tournoi à son état initial
  TournamentApp.players = []
  TournamentApp.matches = []
  TournamentApp.eliminated = []
  TournamentApp.eliminationHistory = []
  TournamentApp.winner = ""
  TournamentApp.tournamentStarted = false
  TournamentApp.tournamentCompleted = false
  
  // Réinitialiser l'interface utilisateur
  const bracket = document.getElementById("bracket");
  if (bracket) bracket.style.display = "none";
  const resetButton = document.getElementById("resetButton");
  if (resetButton) resetButton.style.display = "none";
  const launchDraw = document.getElementById("launchDraw");
  if (launchDraw) launchDraw.style.display = "none";
  const eliminationHistoryBtn = document.getElementById("eliminationHistoryBtn");
  if (eliminationHistoryBtn) eliminationHistoryBtn.style.display = "none";
  const addPlayerContainer = document.getElementById("addPlayerContainer");
  if (addPlayerContainer) addPlayerContainer.style.display = "block";
  const randomSlotBtn = document.getElementById("randomSlotBtn");
  if (randomSlotBtn) randomSlotBtn.style.display = "block";
  const count = document.getElementById("count");
  if (count) count.innerText = `Slot ajoutés : 0/16`;
  
  // Mettre à jour l'affichage des joueurs
  updatePlayersDisplay()
  
  // Initialiser un nouveau bracket vide
  initBracket()
  
  showToast("Données effacées", "Toutes les données du tournoi ont été effacées.", "success")
}

// Mettre à jour le score d'un match
function updateScore(roundIndex, matchIndex, scoreType, scoreValue) {
  // Empêcher les actions en mode spectateur
  if (isSpectatorMode) {
    showToast("Mode spectateur", "Vous ne pouvez pas modifier le tournoi en mode spectateur", "warning");
    return;
  }
  
  TournamentApp.matches[roundIndex][matchIndex][scoreType] = scoreValue

  // Conserver la largeur du champ après la mise à jour
  const inputElement = document.getElementById(`${scoreType}-${roundIndex}-${matchIndex}`)
  if (inputElement && scoreValue) {
    inputElement.style.width = Math.max(45, scoreValue.toString().length * 10 + 25) + "px"
  }

  saveDataToLocalStorage()
  renderBracket()

  // Synchronisation en temps réel des scores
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

// Fonction pour annuler un match
