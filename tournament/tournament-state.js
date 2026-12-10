// tournament-app.js — découpé : partie 1/7 (état global, URLs machines, données catégories) — ordre de chargement à respecter, voir README_DECOUPAGE.md
// Correctif sécurité/nettoyage : escapeHtml et debugLog partagés (shared/escape-html.js, shared/logger.js).
// Repli local si les scripts partagés n'ont pas été chargés avant ce fichier.
if (typeof escapeHtml === 'undefined') { var escapeHtml = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }; }
if (typeof debugLog === 'undefined') { var debugLog = function () { if (typeof window !== 'undefined' && window.__DEBUG__) { console.log.apply(console, arguments); } }; }
// Création de l'objet global TournamentApp
window.TournamentApp = {
  // Données des machines à sous - chargées depuis players.json
  slotMachines: [], // Sera rempli depuis players.json
  nolimitCityMachines: [], // Sera rempli depuis players.json  
  pragmaticPlayMachines: [], // Sera rempli depuis players.json

  // Variables d'état - MODIFICATION: selectedSlotType devient selectedSlotTypes (tableau)
  players: [],
  matches: [],
  eliminated: [],
  winner: "",
  tournamentStarted: false,
  eliminationHistory: [],
  previousWinners: [],
  tournamentCompleted: false,
  randomSlotSelected: "",
  randomSlotCategory: "",
  selectedSlotTypes: ["all"], // CHANGEMENT: maintenant un tableau au lieu d'une chaîne
  currentRoundIndex: -1,
  currentMatchIndex: -1,
  selectedSlotsArray: [],
  currentSlotIndex: 0,
}

// Ajouter cette fonction après la déclaration de TournamentApp
// Mapping des machines vers leurs URLs
function getMachineURL(machineName, category) {
  // Format de base pour les URLs
  const baseURL = "https://howl.gg/slots/"

  // Déterminer le préfixe en fonction de la catégorie
  let prefix = ""
  if (category === "Hacksaw Gaming") {
    prefix = "hacksaw-gaming-"
  } else if (category === "Nolimit City") {
    prefix = "nolimit-city-"
  } else if (category === "Pragmatic Play") {
    prefix = "pragmatic-play-"
  }

  // Formater le nom de la machine pour l'URL
  // Supprimer le symbole ® et convertir en minuscules avec tirets
  const formattedName = machineName.replace(/®/g, "").toLowerCase().replace(/\s+/g, "-")

  // Cas spéciaux pour certaines machines qui pourraient avoir une URL différente
  const specialCases = {
    "le-bandit": "hacksaw-gaming-le-bandit",
    "le-viking": "hacksaw-gaming-le-viking",
    "le-pharaoh": "hacksaw-gaming-le-pharaoh",
    // Ajoutez d'autres cas spéciaux ici si nécessaire
  }

  if (specialCases[formattedName]) {
    return baseURL + specialCases[formattedName]
  }

  // URL standard
  return baseURL + prefix + formattedName
}

// ===== FONCTIONS DE CHARGEMENT DES MACHINES =====

// Variable pour stocker les données complètes des machines par catégorie (maintenant dynamique)
let machinesData = {};

// Catégories centralisées : config/categories.js (chargé avant ce fichier dans tournoi.html).
// Le repli ci-dessous ne sert que si le script partagé n'a pas été chargé.
const categoryMetadataDefaults = (typeof window !== 'undefined' && window.TOURNOI_CATEGORIES) ? window.TOURNOI_CATEGORIES : {
  'Hacksaw Gaming': { color: '#101820', imagePath: '/hacksawlogo.png' },
  'Nolimit City': { color: '#ffd100', imagePath: '/nolimitcitylogo.png' },
  'Pragmatic Play': { color: '#ff6f00', imagePath: '/pragmaticplaylogo.png' }
};

function getDefaultMachineColor(categoryName) {
  return (categoryMetadataDefaults[categoryName]?.color) || '#4b5563';
}

function getDefaultMachineImagePath(categoryName) {
  return (categoryMetadataDefaults[categoryName]?.imagePath) || '';
}

function normalizeCategoryEntry(categoryName, value) {
  if (Array.isArray(value)) {
    return {
      color: getDefaultMachineColor(categoryName),
      imagePath: getDefaultMachineImagePath(categoryName),
      players: value
    };
  }

  if (value && typeof value === 'object') {
    const players = Array.isArray(value.players) ? value.players : [];
    return {
      color: value.color || getDefaultMachineColor(categoryName),
      imagePath: value.imagePath || getDefaultMachineImagePath(categoryName),
      players: players
    };
  }

  return {
    color: getDefaultMachineColor(categoryName),
    imagePath: getDefaultMachineImagePath(categoryName),
    players: []
  };
}

function normalizeMachinesDataset(rawData) {
  const normalized = {};
  if (!rawData || typeof rawData !== 'object') {
    return normalized;
  }

  Object.entries(rawData).forEach(([name, value]) => {
    normalized[name] = normalizeCategoryEntry(name, value);
  });

  return normalized;
}

function getCategoryPlayers(categoryName) {
  const category = machinesData[categoryName];
  return category && Array.isArray(category.players) ? category.players : [];
}

// Fonction pour charger les machines depuis players.json ou localStorage admin
async function loadMachinesFromPlayersJson() {
  try {
    let data;

    // 1) Essayer Firestore (source partagée entre appareils)
    if (typeof db !== 'undefined' && db?.collection) {
      try {
        const doc = await db.collection('admin-settings').doc('categories-players').get();
        if (doc.exists) {
          const firestoreData = doc.data();
          if (firestoreData && typeof firestoreData === 'object' && firestoreData.categories) {
            data = firestoreData.categories;
            debugLog('Chargement des machines depuis Firestore');
          }
        }
      } catch (error) {
        console.warn('Impossible de charger les machines depuis Firestore:', error);
      }
    }

    // 2) Fallback localStorage admin
    if (!data) {
      const stored = localStorage.getItem('adminPlayers');
      const hasModifications = localStorage.getItem('adminPlayersModified') === 'true';

      if (stored && hasModifications) {
        data = JSON.parse(stored);
        debugLog('Utilisation des données modifiées depuis localStorage admin');
      }
    }

    // 3) Fallback players.json
    if (!data) {
      const response = await fetch('/players.json');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      data = await response.json();
      debugLog('Chargement des machines depuis players.json');
    }

    // Réinitialiser machinesData avec la nouvelle structure (metadata + joueurs)
    machinesData = normalizeMachinesDataset(data);
    
    // Extraire les noms pour les trois catégories par défaut (backward compatibility)
    const hacksawPlayers = getCategoryPlayers("Hacksaw Gaming");
    const nolimitPlayers = getCategoryPlayers("Nolimit City");
    const pragmaticPlayers = getCategoryPlayers("Pragmatic Play");
    TournamentApp.slotMachines = hacksawPlayers.map(m => m.name);
    TournamentApp.nolimitCityMachines = nolimitPlayers.map(m => m.name);
    TournamentApp.pragmaticPlayMachines = pragmaticPlayers.map(m => m.name);
    
    debugLog('Machines chargées:', Object.keys(machinesData).reduce((acc, cat) => {
      acc[cat] = machinesData[cat]?.players ? machinesData[cat].players.length : 0;
      return acc;
    }, {}));
  } catch (error) {
    console.error('Erreur lors du chargement des machines:', error);
    showToast('Erreur', 'Impossible de charger les machines', 'error');
    
    // En cas d'erreur, utiliser des tableaux vides pour éviter les erreurs
    machinesData = {};
    TournamentApp.slotMachines = [];
    TournamentApp.nolimitCityMachines = [];
    TournamentApp.pragmaticPlayMachines = [];
  }
}

// Fonction pour recharger les machines quand l'admin fait des modifications
async function reloadMachinesFromAdminChanges() {
  debugLog('Reloading machines due to admin changes...');
  
  // Recharger les machines (la fonction gère automatiquement localStorage vs players.json)
  await loadMachinesFromPlayersJson();
  
  // Mettre à jour le dialogue de sélection aléatoire si ouvert
  updateRandomSlotDialogOptions();
  updateMaxAvailableSlots();
  
  // Mettre à jour l'affichage des joueurs pour refléter les changements de couleurs/logos
  updatePlayersDisplay();
  
  // Mettre à jour les suggestions si le champ de saisie est visible
  const playerNameInput = document.getElementById('playerName');
  if (playerNameInput && playerNameInput.value) {
    showSuggestions(playerNameInput);
  }
}

// Helper function to get initials from category name
function getCategoryInitials(categoryName) {
  return categoryName
    .split(' ')
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// Fonction pour mettre à jour les options du dialogue de sélection aléatoire
function updateRandomSlotDialogOptions() {
  const slotTypeSelection = document.getElementById('slotTypeSelection');
  if (!slotTypeSelection) return;

  // Garder l'option "Toutes les machines"
  const allOption = slotTypeSelection.querySelector('[data-value="all"]');
  
  // Supprimer toutes les options de catégorie existantes (sauf "all")
  const categoryOptions = slotTypeSelection.querySelectorAll('.slot-type-option:not([data-value="all"])');
  categoryOptions.forEach(opt => opt.remove());
  
  // Ajouter dynamiquement les options pour toutes les catégories disponibles
  for (const categoryName in machinesData) {
    if (machinesData[categoryName] && Array.isArray(machinesData[categoryName].players) && machinesData[categoryName].players.length > 0) {
      const categoryData = machinesData[categoryName];
      const categoryKey = categoryName.toLowerCase().replace(/\s+/g, '-');
      const categoryColor = categoryData.color || '#4b5563';
      const categoryImage = categoryData.imagePath || '';
      
      const option = document.createElement('div');
      option.className = 'slot-type-option';
      option.setAttribute('data-value', categoryKey);
      option.setAttribute('data-category', categoryName);
      option.onclick = function() { toggleSlotType(this, categoryKey); };
      
      // Apply category color as border
      option.style.borderLeft = `4px solid ${categoryColor}`;
      
      // Create image/initials element
      let imageHtml = '';
      if (categoryImage) {
        imageHtml = `<img src="${categoryImage}" alt="${escapeHtml(categoryName)}" class="category-option-logo">`;
      } else {
        const initials = getCategoryInitials(categoryName);
        imageHtml = `<div class="category-option-avatar" style="background-color: ${categoryColor};">${initials}</div>`;
      }
      
      option.innerHTML = `
        <div class="slot-type-checkbox">
          <input type="checkbox" id="checkbox-${categoryKey}">
          <span class="checkmark">✓</span>
        </div>
        <div class="slot-type-label">
          <div class="category-option-branding">
            ${imageHtml}
            <span class="category-option-name">${escapeHtml(categoryName)}</span>
          </div>
        </div>
      `;
      
      slotTypeSelection.appendChild(option);
    }
  }
}

