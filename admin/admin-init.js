// admin-panel.js — découpé : partie 1/6 (initialisation, navigation, dashboard, minuteur session) — ordre de chargement à respecter, voir README_DECOUPAGE.md
// Correctif sécurité/nettoyage : escapeHtml et debugLog partagés (shared/escape-html.js, shared/logger.js).
// Repli local si les scripts partagés n'ont pas été chargés avant ce fichier.
if (typeof escapeHtml === 'undefined') { var escapeHtml = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }; }
if (typeof debugLog === 'undefined') { var debugLog = function () { if (typeof window !== 'undefined' && window.__DEBUG__) { console.log.apply(console, arguments); } }; }

// ============ PANEL INITIALIZATION ============

function debounce(fn, delay = 150) {
  let timer;
  return (...args) => {
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => fn(...args), delay);
  };
}

function getNormalizedSearchValue(inputId) {
  return (document.getElementById(inputId)?.value || '').trim().toLowerCase();
}

function isAdminPageVisible(pageName) {
  const pageElement = document.getElementById(`${pageName}Page`);
  return !!pageElement && pageElement.style.display !== 'none';
}

function refreshSlotAdminViews() {
  if (isAdminPageVisible('players')) {
    renderPlayers(1);
  }
  if (isAdminPageVisible('categories')) {
    renderCategories();
  }
}

const ADMIN_SLOTS_SORT_STORAGE_KEY = 'adminSlotsSort';
const DEFAULT_ADMIN_SLOTS_SORT = 'name_asc';
const slotNameCollator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

let slotPopularityCache = {
  key: null,
  map: new Map()
};

function normalizeSlotName(value) {
  return (value || '').trim().toLowerCase();
}

function getAdminSlotsSortOrder() {
  const stored = localStorage.getItem(ADMIN_SLOTS_SORT_STORAGE_KEY);
  if (stored) return stored;

  const selectValue = document.getElementById('playersSort')?.value
    || document.getElementById('categoriesSort')?.value;

  return selectValue || DEFAULT_ADMIN_SLOTS_SORT;
}

function setAdminSlotsSortOrder(sortOrder) {
  const nextValue = sortOrder || DEFAULT_ADMIN_SLOTS_SORT;
  localStorage.setItem(ADMIN_SLOTS_SORT_STORAGE_KEY, nextValue);

  ['playersSort', 'categoriesSort'].forEach(selectId => {
    const select = document.getElementById(selectId);
    if (select && select.value !== nextValue) {
      select.value = nextValue;
    }
  });
}

function getSlotPopularityMap() {
  const tournaments = adminManager?.tournaments || [];
  const cacheKey = Array.isArray(tournaments) ? tournaments.length : 0;

  if (slotPopularityCache.key === cacheKey) {
    return slotPopularityCache.map;
  }

  const map = new Map();

  tournaments.forEach(tournament => {
    const players = tournament?.state?.players;
    if (!Array.isArray(players)) return;

    players.forEach(entry => {
      const name = typeof entry === 'string' ? entry : entry?.name;
      const key = normalizeSlotName(name);
      if (!key) return;
      map.set(key, (map.get(key) || 0) + 1);
    });
  });

  slotPopularityCache = { key: cacheKey, map };
  return map;
}

function compareSlotEntries(a, b, sortOrder, popularityMap) {
  const nameA = normalizeSlotName(a?.name);
  const nameB = normalizeSlotName(b?.name);
  const idA = Number.isFinite(Number(a?.id)) ? Number(a.id) : 0;
  const idB = Number.isFinite(Number(b?.id)) ? Number(b.id) : 0;

  const nameCompare = slotNameCollator.compare(nameA, nameB);

  switch (sortOrder) {
    case 'name_desc':
      return -nameCompare;
    case 'id_asc': {
      const diff = idA - idB;
      return diff !== 0 ? diff : nameCompare;
    }
    case 'id_desc': {
      const diff = idB - idA;
      return diff !== 0 ? diff : nameCompare;
    }
    case 'popularity_desc': {
      const countA = popularityMap?.get(nameA) || 0;
      const countB = popularityMap?.get(nameB) || 0;
      if (countA !== countB) {
        return countB - countA;
      }
      if (idA !== idB) {
        return idA - idB;
      }
      return nameCompare;
    }
    case 'name_asc':
    default:
      return nameCompare;
  }
}

function sortSlotPlayers(players, sortOrder) {
  const list = Array.isArray(players) ? [...players] : [];
  if (list.length <= 1) return list;

  const order = sortOrder || DEFAULT_ADMIN_SLOTS_SORT;
  const popularityMap = order === 'popularity_desc' ? getSlotPopularityMap() : null;

  return list.sort((a, b) => compareSlotEntries(a, b, order, popularityMap));
}

let slotSearchControlsInitialized = false;

function ensureSlotSearchControlsInitialized() {
  if (slotSearchControlsInitialized) return;
  slotSearchControlsInitialized = true;

  const playersSearch = document.getElementById('playersSearch');
  if (playersSearch) {
    playersSearch.addEventListener('input', debounce(() => renderPlayers(1), 120));
  }

  const sortSelectIds = ['playersSort', 'categoriesSort'];
  const storedSort = localStorage.getItem(ADMIN_SLOTS_SORT_STORAGE_KEY) || '';

  const referenceSelect = document.getElementById('playersSort') || document.getElementById('categoriesSort');
  let initialSort = storedSort || referenceSelect?.value || DEFAULT_ADMIN_SLOTS_SORT;

  if (referenceSelect && !Array.from(referenceSelect.options).some(option => option.value === initialSort)) {
    initialSort = DEFAULT_ADMIN_SLOTS_SORT;
  }

  setAdminSlotsSortOrder(initialSort);

  sortSelectIds.forEach(selectId => {
    const select = document.getElementById(selectId);
    if (!select) return;

    if (select.value !== initialSort) {
      select.value = initialSort;
    }

    select.addEventListener('change', () => {
      setAdminSlotsSortOrder(select.value);
      refreshSlotAdminViews();
    });
  });

  const categoriesSearch = document.getElementById('categoriesSearch');
  if (categoriesSearch) {
    categoriesSearch.addEventListener('input', debounce(() => renderCategories(), 120));
  }

  window.addEventListener('storage', (event) => {
    if (event.key === 'adminPlayersLastUpdate') {
      if (isAdminPageVisible('players')) {
        renderPlayers(1);
      }
      return;
    }

    if (event.key === ADMIN_SLOTS_SORT_STORAGE_KEY) {
      setAdminSlotsSortOrder(event.newValue);
      refreshSlotAdminViews();
    }
  });

  window.addEventListener('adminPlayersUpdated', () => {
    if (isAdminPageVisible('players')) {
      renderPlayers(1);
    }
  });
}

function createSlotAccordionElement({ categoryName, categoryColor, player, showCategoryInSummary = false } = {}) {
  const slotDetails = document.createElement('details');
  slotDetails.className = 'admin-accordion admin-slot-accordion';

  const summary = document.createElement('summary');

  const left = document.createElement('div');
  left.className = 'admin-accordion-title-group';

  const title = document.createElement('div');
  title.className = 'admin-accordion-title';
  title.textContent = player?.name || '';
  left.appendChild(title);

  if (showCategoryInSummary) {
    const categoryBadge = document.createElement('span');
    categoryBadge.className = 'admin-accordion-badge';
    categoryBadge.textContent = categoryName;
    if (categoryColor) {
      categoryBadge.style.backgroundColor = `${categoryColor}20`;
      categoryBadge.style.color = categoryColor;
    }
    left.appendChild(categoryBadge);
  }

  const chevron = document.createElement('span');
  chevron.className = 'admin-accordion-chevron';
  chevron.textContent = '▸';

  summary.appendChild(left);
  summary.appendChild(chevron);
  slotDetails.appendChild(summary);

  const content = document.createElement('div');
  content.className = 'admin-accordion-content';

  const layout = document.createElement('div');
  layout.style.display = 'flex';
  layout.style.justifyContent = 'space-between';
  layout.style.alignItems = 'flex-start';
  layout.style.gap = '12px';
  layout.style.flexWrap = 'wrap';

  const info = document.createElement('div');
  info.style.display = 'flex';
  info.style.flexDirection = 'column';
  info.style.gap = '6px';

  const categoryLine = document.createElement('div');
  const categoryLabel = document.createElement('span');
  categoryLabel.style.color = 'var(--text-secondary)';
  categoryLabel.textContent = 'Catégorie: ';
  const categoryValue = document.createElement('strong');
  categoryValue.textContent = categoryName;
  categoryLine.appendChild(categoryLabel);
  categoryLine.appendChild(categoryValue);

  const idLine = document.createElement('div');
  const idLabel = document.createElement('span');
  idLabel.style.color = 'var(--text-secondary)';
  idLabel.textContent = 'ID: ';
  const idValue = document.createElement('code');
  idValue.textContent = String(player?.id ?? '');
  idValue.style.fontFamily = 'monospace';
  idValue.style.padding = '2px 6px';
  idValue.style.background = 'var(--hover-bg)';
  idValue.style.borderRadius = '4px';
  idLine.appendChild(idLabel);
  idLine.appendChild(idValue);

  info.appendChild(categoryLine);
  info.appendChild(idLine);

  const actions = document.createElement('div');
  actions.className = 'admin-btn-group';

  const editBtn = document.createElement('button');
  editBtn.className = 'admin-btn admin-btn-secondary admin-btn-sm';
  editBtn.textContent = '✏️ Éditer';
  editBtn.addEventListener('click', () => showEditPlayerModal(categoryName, player));

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'admin-btn admin-btn-danger admin-btn-sm';
  deleteBtn.textContent = '🗑️ Supprimer';
  deleteBtn.addEventListener('click', () => confirmDeletePlayer(categoryName, player.firestoreId || player.id, player.name));

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);

  layout.appendChild(info);
  layout.appendChild(actions);

  content.appendChild(layout);
  slotDetails.appendChild(content);

  return slotDetails;
}

function initializeAdminPanel() {
  ensureSlotSearchControlsInitialized();

  // Attach event listeners to navigation items
  const navItems = document.querySelectorAll('.admin-nav-item');
  
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const page = item.getAttribute('data-page');
      navigateToPage(page);
    });
  });

  // Initialize first page (dashboard)
  navigateToPage('dashboard');
  
  // Initialize managers
  if (adminManager && adminManager.init) {
    adminManager.init()
      .then(() => {
        slotPopularityCache.key = null;

        updateDashboard();

        if (getAdminSlotsSortOrder() === 'popularity_desc') {
          refreshSlotAdminViews();
        }
      })
      .catch(err => console.error('Error initializing admin manager:', err));
  }
  if (adminBonusHuntManager && adminBonusHuntManager.init) {
    adminBonusHuntManager.init().catch(err => console.error('Error initializing bonus hunt manager:', err));
  }
  if (adminPlayersManager && adminPlayersManager.init) {
    adminPlayersManager.init().catch(err => console.error('Error initializing players manager:', err));
  }
  
  // Update dashboard on initialization
  updateDashboard();
  
  // Setup session timer
  setupSessionTimer();
}

function navigateToPage(pageName) {
  // Hide all pages
  const pages = document.querySelectorAll('.admin-page');
  pages.forEach(page => {
    page.style.display = 'none';
  });
  
  // Remove active class from all nav items
  const navItems = document.querySelectorAll('.admin-nav-item');
  navItems.forEach(item => {
    item.classList.remove('active');
  });
  
  // Show selected page
  const pageElement = document.getElementById(pageName + 'Page');
  if (pageElement) {
    pageElement.style.display = 'block';
  }
  
  // Add active class to clicked nav item
  const activeNavItem = document.querySelector(`[data-page="${pageName}"]`);
  if (activeNavItem) {
    activeNavItem.classList.add('active');
  }
  
  // Update page title
  const titles = {
    'dashboard': 'Dashboard',
    'tournaments': 'Tous les Tournois',
    'bonusHunts': 'Bonus Hunts',
    'categories': 'Catégories',
    'players': 'Joueurs',
    'purge': 'Purge',
    'history': 'Historique'
  };
  
  const pageTitle = document.getElementById('pageTitle');
  if (pageTitle) {
    pageTitle.textContent = titles[pageName] || 'Dashboard';
  }
  
  // Call page-specific initialization
  switch(pageName) {
    case 'tournaments':
      showTournaments();
      break;
    case 'bonusHunts':
      showBonusHunts();
      break;
    case 'categories':
      showCategories();
      break;
    case 'players':
      showPlayers();
      break;
    case 'purge':
      showPurge();
      break;
    case 'history':
      showHistory();
      break;
    case 'dashboard':
    default:
      showDashboard();
      break;
  }
}

function updateDashboard() {
  // Update stats
  const totalTournaments = adminManager.tournaments.length;
  document.getElementById('statTotalTournaments').textContent = totalTournaments;
  
  const totalPlayers = adminManager.tournaments.reduce((sum, t) => sum + t.playersCount, 0);
  document.getElementById('statTotalPlayers').textContent = totalPlayers;
  
  const totalMatches = adminManager.tournaments.reduce((sum, t) => sum + t.matchesCount, 0);
  document.getElementById('statTotalMatches').textContent = totalMatches;
  
  const completedTournaments = adminManager.tournaments.filter(t => t.status === 'Terminé').length;
  document.getElementById('statCompletedTournaments').textContent = completedTournaments;
  
  const activeTournaments = adminManager.tournaments.filter(t => t.status === 'En cours').length;
  document.getElementById('statActiveTournaments').textContent = activeTournaments;
  
  const pendingTournaments = adminManager.tournaments.filter(t => t.status === 'En attente').length;
  document.getElementById('statPendingTournaments').textContent = pendingTournaments;
}

function setupSessionTimer() {
  const timerElement = document.getElementById('sessionTimer');
  
  setInterval(() => {
    const remaining = adminAuthManager.getSessionRemainingTime();
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    
    if (timerElement) {
      if (remaining > 0) {
        timerElement.textContent = `Session: ${minutes}m ${seconds}s`;
        timerElement.style.color = 'var(--text-primary)';
      } else {
        timerElement.textContent = 'Session expirée';
        timerElement.style.color = 'var(--error-color)';
      }
    }
  }, 1000);
}

// ============ PAGE DISPLAY FUNCTIONS ============

function showDashboard() {
  updateDashboard();
}

function showTournaments() {
  // This will be implemented by admin-manager.js
  if (window.renderTournaments) {
    renderTournaments(1);
  }
}

function showCategories() {
  // This will be implemented by admin-manager.js
  if (window.renderCategories) {
    renderCategories();
  }
}

function showPlayers() {
  // This will be implemented by admin-players-manager.js
  if (window.renderPlayers) {
    renderPlayers(1);
  }
}

function showPurge() {
  // This will be implemented by admin-manager.js
  if (window.renderPurgeInfo) {
    renderPurgeInfo();
  }
}

function showHistory() {
  // This will be implemented by admin-manager.js
  if (window.renderHistory) {
    renderHistory(1);
  }
}

