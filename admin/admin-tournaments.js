// admin-panel.js — découpé : partie 2/6 (gestion des tournois) — ordre de chargement à respecter, voir README_DECOUPAGE.md
// ============ TOURNAMENTS MANAGEMENT ============

function toggleSelectAll() {
  const checkbox = document.getElementById('selectAllCheckbox');
  adminManager.selectAllTournaments(checkbox.checked);
  renderTournaments(1);
}

function renderTournaments(page = 1) {
  const search = document.getElementById('tournamentSearch')?.value || '';
  const status = document.getElementById('statusFilter')?.value || '';

  const filtered = adminManager.filterTournaments({
    search: search,
    status: status || undefined
  });

  const start = (page - 1) * adminManager.itemsPerPage;
  const end = start + adminManager.itemsPerPage;
  const paginated = filtered.slice(start, end);

  const tbody = document.getElementById('tournamentsTableBody');
  tbody.innerHTML = '';

  if (paginated.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 40px;">Aucun tournoi trouvé</td></tr>';
    document.getElementById('tournamentsPagination').innerHTML = '';
    adminManager.updateBulkActionsUI();
    return;
  }

  paginated.forEach(tournament => {
    const row = document.createElement('tr');
    const isSelected = adminManager.selectedTournaments.has(tournament.id);
    if (isSelected) {
      row.classList.add('selected');
    }

    row.innerHTML = `
      <td>
        <input type="checkbox" 
               class="admin-checkbox" 
               ${isSelected ? 'checked' : ''} 
               onchange="toggleTournamentSelection('${tournament.id}'); renderTournaments(${page})">
      </td>
      <td><strong>${escapeHtml(tournament.name)}</strong></td>
      <td>${escapeHtml(tournament.creator)}</td>
      <td>${tournament.createdAt.toLocaleDateString('fr-FR')}</td>
      <td>
        <span style="
          display: inline-block;
          padding: 4px 8px;
          border-radius: 4px;
          background: ${getStatusColor(tournament.status)}20;
          color: ${getStatusColor(tournament.status)};
          font-size: 0.85rem;
          font-weight: 500;
        ">${tournament.status}</span>
      </td>
      <td>${tournament.playersCount}</td>
      <td>
        <div class="admin-btn-group">
          <button class="admin-btn admin-btn-secondary" onclick="viewTournamentDetail('${tournament.id}')">
            👁️ Voir
          </button>
          <button class="admin-btn admin-btn-primary" onclick="editTournament('${tournament.id}')">
            ✏️ Éditer
          </button>
          <button class="admin-btn admin-btn-danger" onclick="confirmDeleteTournament('${tournament.id}', '${escapeHtml(tournament.name)}')">
            🗑️
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(row);
  });

  renderPagination('tournamentsPagination', filtered.length, page, (p) => renderTournaments(p));
  adminManager.updateBulkActionsUI();
}

function toggleTournamentSelection(tournamentId) {
  adminManager.toggleTournamentSelection(tournamentId);
}

function viewTournamentDetail(tournamentId) {
  const tournament = adminManager.tournaments.find(t => t.id === tournamentId);
  if (!tournament) return;

  const modal = document.getElementById('tournamentDetailModal');
  if (!modal) return;

  const detailBody = document.getElementById('detailModalBody');
  if (detailBody) {
    detailBody.innerHTML = `
      <div class="admin-form-group">
        <label class="admin-form-label">Nom du Tournoi</label>
        <p style="margin: 0; font-weight: 500;">${escapeHtml(tournament.name)}</p>
      </div>
      <div class="admin-form-group">
        <label class="admin-form-label">Créateur</label>
        <p style="margin: 0; font-weight: 500;">${escapeHtml(tournament.creator)}</p>
      </div>
      <div class="admin-form-group">
        <label class="admin-form-label">Date de création</label>
        <p style="margin: 0; font-weight: 500;">${tournament.createdAt.toLocaleDateString('fr-FR')}</p>
      </div>
      <div class="admin-form-group">
        <label class="admin-form-label">Statut</label>
        <p style="margin: 0; font-weight: 500;">${escapeHtml(tournament.status)}</p>
      </div>
      <div class="admin-form-group">
        <label class="admin-form-label">Nombre de Joueurs</label>
        <p style="margin: 0; font-weight: 500;">${tournament.playersCount}</p>
      </div>
      <div class="admin-form-group">
        <label class="admin-form-label">Nombre de Matchs</label>
        <p style="margin: 0; font-weight: 500;">${tournament.matchesCount}</p>
      </div>
    `;
  }

  modal.style.display = 'flex';
  window.currentTournamentId = tournamentId;
}

function closeTournamentDetail() {
  const modal = document.getElementById('tournamentDetailModal');
  if (modal) {
    modal.style.display = 'none';
  }
}

function editTournament(tournamentId) {
  const tournament = adminManager.tournaments.find(t => t.id === tournamentId);
  if (!tournament) return;

  const modal = document.getElementById('editTournamentModal');
  if (!modal) return;

  document.getElementById('editTournamentName').value = tournament.name;
  modal.style.display = 'flex';
  window.currentTournamentId = tournamentId;
}

function closeEditTournament() {
  const modal = document.getElementById('editTournamentModal');
  if (modal) {
    modal.style.display = 'none';
  }
}

function saveEditedTournament() {
  const newName = document.getElementById('editTournamentName')?.value || '';
  if (!newName.trim()) {
    showAdminToast('Erreur', 'Le nom du tournoi ne peut pas être vide', 'error');
    return;
  }

  const tournamentId = window.currentTournamentId;
  const tournament = adminManager.tournaments.find(t => t.id === tournamentId);
  if (!tournament) return;

  tournament.name = newName;
  adminManager.updateTournament(tournamentId, { 'state.name': newName })
    .then(() => {
      closeEditTournament();
      renderTournaments(1);
      showAdminToast('Succès', 'Tournoi modifié avec succès', 'success');
    })
    .catch(err => {
      console.error('Error updating tournament:', err);
      showAdminToast('Erreur', 'Impossible de modifier le tournoi', 'error');
    });
}

function deleteTournamentFromDetail() {
  const tournamentId = window.currentTournamentId;
  const tournament = adminManager.tournaments.find(t => t.id === tournamentId);
  if (!tournament) return;

  if (confirm(`Êtes-vous sûr de vouloir supprimer le tournoi "${escapeHtml(tournament.name)}" ?`)) {
    confirmDeleteTournament(tournamentId, tournament.name);
  }
}

function confirmDeleteTournament(tournamentId, tournamentName) {
  if (confirm(`Supprimer le tournoi "${escapeHtml(tournamentName)}" ?`)) {
    adminManager.deleteTournament(tournamentId)
      .then(() => {
        closeTournamentDetail();
        renderTournaments(1);
        showAdminToast('Succès', 'Tournoi supprimé avec succès', 'success');
      })
      .catch(err => {
        console.error('Error deleting tournament:', err);
        showAdminToast('Erreur', 'Impossible de supprimer le tournoi', 'error');
      });
  }
}

function confirmDeleteSelected() {
  if (adminManager.selectedTournaments.size === 0) {
    showAdminToast('Erreur', 'Aucun tournoi sélectionné', 'error');
    return;
  }

  const count = adminManager.selectedTournaments.size;
  if (confirm(`Êtes-vous sûr de vouloir supprimer ${count} tournoi(s) ?`)) {
    adminManager.deleteSelectedTournaments()
      .then(() => {
        renderTournaments(1);
        showAdminToast('Succès', `${count} tournoi(s) supprimé(s)`, 'success');
      })
      .catch(err => {
        console.error('Error deleting tournaments:', err);
        showAdminToast('Erreur', 'Erreur lors de la suppression', 'error');
      });
  }
}

function getStatusColor(status) {
  const colors = {
    'En attente': '#a0a0a0',
    'En cours': '#3b82f6',
    'Terminé': '#10b981'
  };
  return colors[status] || '#a0a0a0';
}

