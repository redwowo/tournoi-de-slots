// admin-panel.js — découpé : partie 4/6 (gestion des joueurs) — ordre de chargement à respecter, voir README_DECOUPAGE.md
// ============ PLAYERS MANAGEMENT ============

async function renderPlayers(page = 1) {
  const playersContainer = document.getElementById('playersListContainer');
  if (!playersContainer) return;

  const searchQuery = getNormalizedSearchValue('playersSearch');
  const sortOrder = getAdminSlotsSortOrder();

  playersContainer.innerHTML = `
    <div style="text-align: center; padding: 40px; color: var(--text-secondary);">
      Chargement des joueurs...
    </div>
  `;

  try {
    if (adminPlayersManager?.init) {
      await adminPlayersManager.init();
    }

    const categoryNames = adminPlayersManager?.getCategories ? adminPlayersManager.getCategories() : [];

    if (!categoryNames || categoryNames.length === 0) {
      playersContainer.innerHTML = `
        <div style="text-align: center; padding: 40px; color: var(--text-secondary);">
          Aucune catégorie.
        </div>
      `;
      return;
    }

    const categoriesToRender = [];

    categoryNames.forEach(categoryName => {
      const metadata = adminPlayersManager.getCategoryMetadata(categoryName);
      const players = adminPlayersManager.getPlayersInCategory(categoryName);

      const filteredPlayers = searchQuery
        ? players.filter(player => (player?.name || '').toLowerCase().includes(searchQuery))
        : players;

      const sortedFilteredPlayers = sortSlotPlayers(filteredPlayers, sortOrder);

      if (searchQuery && sortedFilteredPlayers.length === 0) {
        return;
      }

      categoriesToRender.push({
        categoryName,
        players,
        filteredPlayers: sortedFilteredPlayers,
        color: metadata.color || '#4b5563'
      });
    });

    if (categoriesToRender.length === 0) {
      playersContainer.innerHTML = `
        <div style="text-align: center; padding: 40px; color: var(--text-secondary);">
          Aucune machine à sous trouvée.
        </div>
      `;
      return;
    }

    const container = document.createElement('div');
    container.className = 'admin-accordion-list';

    categoriesToRender.forEach(({ categoryName, players, filteredPlayers, color }) => {
      const categoryDetails = document.createElement('details');
      categoryDetails.className = 'admin-accordion admin-category-accordion';
      categoryDetails.open = !!searchQuery;

      const summary = document.createElement('summary');

      const left = document.createElement('div');
      left.className = 'admin-accordion-title-group';

      const colorDot = document.createElement('div');
      colorDot.style.width = '12px';
      colorDot.style.height = '12px';
      colorDot.style.borderRadius = '50%';
      colorDot.style.backgroundColor = color;

      const title = document.createElement('h3');
      title.className = 'admin-accordion-title';
      title.textContent = categoryName;

      const badge = document.createElement('span');
      badge.className = 'admin-accordion-badge';
      badge.style.backgroundColor = `${color}20`;
      badge.style.color = color;
      badge.textContent = searchQuery
        ? `${filteredPlayers.length}/${players.length} slot(s)`
        : `${players.length} slot(s)`;

      left.appendChild(colorDot);
      left.appendChild(title);
      left.appendChild(badge);

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '10px';

      const addBtn = document.createElement('button');
      addBtn.className = 'admin-btn admin-btn-primary admin-btn-sm';
      addBtn.textContent = '➕ Ajouter une machine';
      addBtn.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        showAddPlayerModal(categoryName);
      });

      const chevron = document.createElement('span');
      chevron.className = 'admin-accordion-chevron';
      chevron.textContent = '▸';

      right.appendChild(addBtn);
      right.appendChild(chevron);

      summary.appendChild(left);
      summary.appendChild(right);

      const content = document.createElement('div');
      content.className = 'admin-accordion-content';

      const populateContent = () => {
        content.innerHTML = '';

        if (filteredPlayers.length === 0) {
          const empty = document.createElement('div');
          empty.style.textAlign = 'center';
          empty.style.padding = '12px 0';
          empty.style.color = 'var(--text-secondary)';
          empty.textContent = 'Aucune machine dans cette catégorie.';
          content.appendChild(empty);
          return;
        }

        const list = document.createElement('div');
        list.className = 'admin-accordion-list';

        filteredPlayers.forEach(player => {
          list.appendChild(createSlotAccordionElement({ categoryName, player }));
        });

        content.appendChild(list);
      };

      categoryDetails.addEventListener('toggle', () => {
        if (categoryDetails.open) {
          populateContent();
        } else if (!searchQuery) {
          content.innerHTML = '';
        }
      });

      if (categoryDetails.open) {
        populateContent();
      } else {
        content.innerHTML = '';
      }

      categoryDetails.appendChild(summary);
      categoryDetails.appendChild(content);
      container.appendChild(categoryDetails);
    });

    playersContainer.innerHTML = '';
    playersContainer.appendChild(container);
  } catch (error) {
    console.error('Error rendering players:', error);
    playersContainer.innerHTML = `
      <div style="text-align: center; padding: 40px; color: var(--error-color, #ef4444);">
        Impossible de charger les joueurs.
      </div>
    `;
  }
}

let currentAddPlayerCategory = null;
let currentEditingPlayer = null;
let currentEditPlayerCategory = null;

function showAddPlayerModal(categoryName) {
  currentAddPlayerCategory = categoryName;
  
  const modal = document.getElementById('addPlayerModal');
  const categoryDisplay = document.getElementById('addPlayerCategoryDisplay');
  const nameInput = document.getElementById('playerNameInput');
  const errorEl = document.getElementById('addPlayerError');
  
  if (categoryDisplay) categoryDisplay.textContent = categoryName;
  if (nameInput) nameInput.value = '';
  if (errorEl) errorEl.textContent = '';
  
  if (modal) {
    modal.style.display = 'flex';
  }
}

function closeAddPlayerModal() {
  const modal = document.getElementById('addPlayerModal');
  currentAddPlayerCategory = null;
  if (modal) {
    modal.style.display = 'none';
  }
}

async function saveNewPlayer() {
  const nameInput = document.getElementById('playerNameInput');
  const errorEl = document.getElementById('addPlayerError');

  const name = nameInput?.value?.trim() || '';

  if (errorEl) errorEl.textContent = '';

  if (!name) {
    if (errorEl) errorEl.textContent = 'Le nom du joueur est requis.';
    return;
  }

  if (!currentAddPlayerCategory) {
    if (errorEl) errorEl.textContent = 'Catégorie non sélectionnée.';
    return;
  }

  try {
    if (adminPlayersManager?.init) {
      await adminPlayersManager.init();
    }

    // Utiliser directement Firestore via addPlayer()
    const result = await adminPlayersManager.addPlayer(currentAddPlayerCategory, name);

    if (!result.success) {
      if (errorEl) errorEl.textContent = result.error || 'Erreur lors de l\'ajout.';
      return;
    }

    // CORRECTION VÉRIFICATION 2026-12-10 : addPlayer() n'écrivait que dans
    // Firestore + localStorage, jamais dans players.json (contrairement aux
    // catégories, qui appellent addCategoryToServer). Un joueur ajouté
    // disparaissait donc du fichier de référence dès que Firestore était
    // injoignable ou que les règles refusaient l'écriture. Synchronisation
    // serveur en « best effort » : un échec (ex. Netlify, fichier en lecture
    // seule) n'empêche pas l'ajout local/Firestore, il est juste journalisé.
    try {
      const srv = await adminPlayersManager.addPlayerToServer(currentAddPlayerCategory, name);
      if (!srv?.success) {
        console.warn('⚠️ Joueur ajouté en local/Firestore, sauvegarde serveur impossible :', srv?.error || 'inconnue');
      }
    } catch (e) {
      console.warn('⚠️ Joueur ajouté en local/Firestore, sauvegarde serveur impossible :', e.message);
    }

    closeAddPlayerModal();
    refreshSlotAdminViews();
    showAdminToast('Succès', `Joueur "${name}" ajouté`, 'success');
  } catch (error) {
    console.error('Error saving new player:', error);
    if (errorEl) errorEl.textContent = error.message || 'Erreur lors de l\'ajout.';
  }
}

function showEditPlayerModal(categoryName, player) {
  currentEditPlayerCategory = categoryName;
  currentEditingPlayer = player;
  
  const modal = document.getElementById('editPlayerModal');
  const categoryDisplay = document.getElementById('editPlayerCategoryDisplay');
  const nameInput = document.getElementById('editPlayerNameInput');
  const errorEl = document.getElementById('editPlayerError');
  
  if (categoryDisplay) categoryDisplay.textContent = categoryName;
  if (nameInput) nameInput.value = player.name;
  if (errorEl) errorEl.textContent = '';
  
  if (modal) {
    modal.style.display = 'flex';
  }
}

function closeEditPlayerModal() {
  const modal = document.getElementById('editPlayerModal');
  currentEditingPlayer = null;
  currentEditPlayerCategory = null;
  if (modal) {
    modal.style.display = 'none';
  }
}

async function saveEditedPlayer() {
  const nameInput = document.getElementById('editPlayerNameInput');
  const errorEl = document.getElementById('editPlayerError');

  const name = nameInput?.value?.trim() || '';

  if (errorEl) errorEl.textContent = '';

  if (!name) {
    if (errorEl) errorEl.textContent = 'Le nom du joueur est requis.';
    return;
  }

  if (!currentEditPlayerCategory || !currentEditingPlayer) {
    if (errorEl) errorEl.textContent = 'Données manquantes.';
    return;
  }

  try {
    const oldName = currentEditingPlayer.name;
    // Utiliser directement Firestore via editPlayer()
    const result = await adminPlayersManager.editPlayer(currentEditPlayerCategory, currentEditingPlayer.id, name);

    if (!result.success) {
      if (errorEl) errorEl.textContent = result.error || 'Erreur lors de la modification.';
      return;
    }

    // CORRECTION VÉRIFICATION 2026-12-10 : même synchronisation serveur
    // « best effort » que pour l'ajout (voir saveNewPlayer).
    try {
      const srv = await adminPlayersManager.updatePlayerToServer(currentEditPlayerCategory, oldName, name);
      if (!srv?.success) {
        console.warn('⚠️ Joueur modifié en local/Firestore, sauvegarde serveur impossible :', srv?.error || 'inconnue');
      }
    } catch (e) {
      console.warn('⚠️ Joueur modifié en local/Firestore, sauvegarde serveur impossible :', e.message);
    }

    closeEditPlayerModal();
    refreshSlotAdminViews();
    showAdminToast('Succès', 'Joueur modifié', 'success');
  } catch (error) {
    console.error('Error saving edited player:', error);
    if (errorEl) errorEl.textContent = error.message || 'Erreur lors de la modification.';
  }
}

async function confirmDeletePlayer(categoryName, playerFirestoreId, playerName) {
  if (!confirm(`Supprimer le joueur "${escapeHtml(playerName)}" ?`)) {
    return;
  }

  try {
    const result = await adminPlayersManager.deletePlayer(categoryName, playerFirestoreId);

    if (result.success) {
      // CORRECTION VÉRIFICATION 2026-12-10 : synchronisation serveur
      // « best effort » (voir saveNewPlayer).
      try {
        const srv = await adminPlayersManager.deletePlayerFromServer(categoryName, playerName);
        if (!srv?.success) {
          console.warn('⚠️ Joueur supprimé en local/Firestore, suppression serveur impossible :', srv?.error || 'inconnue');
        }
      } catch (e) {
        console.warn('⚠️ Joueur supprimé en local/Firestore, suppression serveur impossible :', e.message);
      }
      refreshSlotAdminViews();
      showAdminToast('Succès', 'Joueur supprimé', 'success');
    } else {
      showAdminToast('Erreur', result.error || 'Erreur lors de la suppression', 'error');
    }
  } catch (error) {
    console.error('Error deleting player:', error);
    showAdminToast('Erreur', error.message || 'Erreur lors de la suppression', 'error');
  }
}

