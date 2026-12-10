// admin-panel.js — découpé : partie 5/6 (purge, historique, pagination, escapeHtml) — ordre de chargement à respecter, voir README_DECOUPAGE.md
// ============ PURGE MANAGEMENT ============

function renderPurgeInfo() {
  // Placeholder - to be implemented
  const purgeContainer = document.getElementById('purgeContainer');
  if (purgeContainer) {
    purgeContainer.innerHTML = '<p>Gestion de la purge à implémenter</p>';
  }
}

function previewPurge() {
  showAdminToast('Info', 'Aperçu de la purge à implémenter', 'info');
}

function hidePurgePreview() {
  const modal = document.getElementById('purgePreviewModal');
  if (modal) {
    modal.style.display = 'none';
  }
}

function confirmPurge() {
  showAdminToast('Info', 'Purge à implémenter', 'info');
}

// ============ HISTORY MANAGEMENT ============

function renderHistory(page = 1) {
  const historyContainer = document.getElementById('historyTableBody');
  if (!historyContainer) return;

  const history = adminManager.adminHistory || [];
  historyContainer.innerHTML = '';

  if (history.length === 0) {
    historyContainer.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 40px;">Aucun historique</td></tr>';
    return;
  }

  const start = (page - 1) * 10;
  const end = start + 10;
  const paginated = history.slice(start, end);

  paginated.forEach(entry => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${entry.timestamp?.toLocaleDateString ? entry.timestamp.toLocaleDateString('fr-FR') : 'N/A'}</td>
      <td>${escapeHtml(entry.type) || 'N/A'}</td>
      <td>${escapeHtml(entry.details) || 'N/A'}</td>
      <td>${escapeHtml(entry.user) || 'Admin'}</td>
    `;
    historyContainer.appendChild(row);
  });

  renderPagination('historyPagination', history.length, page, (p) => renderHistory(p));
}

// ============ PAGINATION AND HELPERS ============

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderPagination(containerId, totalItems, currentPage, onPageChange) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const itemsPerPage = 10;
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  if (totalPages <= 1) {
    container.innerHTML = '';
    return;
  }

  let html = '<div style="display: flex; justify-content: center; align-items: center; gap: 8px; padding: 16px; flex-wrap: wrap;">';

  if (currentPage > 1) {
    html += `<button class="admin-btn admin-btn-secondary" style="padding: 8px 12px;">← Précédent</button>`;
  }

  for (let i = 1; i <= totalPages; i++) {
    if (i === currentPage) {
      html += `<span style="padding: 8px 12px; font-weight: bold; color: var(--primary-color);">${i}</span>`;
    } else if (i >= currentPage - 2 && i <= currentPage + 2) {
      html += `<button class="admin-btn admin-btn-secondary" data-page="${i}" style="padding: 8px 12px;">${i}</button>`;
    }
  }

  if (currentPage < totalPages) {
    html += `<button class="admin-btn admin-btn-secondary" style="padding: 8px 12px;">Suivant →</button>`;
  }

  html += '</div>';
  container.innerHTML = html;

  // Attach click handlers to pagination buttons
  const prevBtn = container.querySelector('button:first-child');
  if (prevBtn && currentPage > 1) {
    prevBtn.addEventListener('click', () => onPageChange(currentPage - 1));
  }

  const pageButtons = container.querySelectorAll('button[data-page]');
  pageButtons.forEach(btn => {
    const page = parseInt(btn.getAttribute('data-page'));
    btn.addEventListener('click', () => onPageChange(page));
  });

  const nextBtn = container.querySelector('button:last-child');
  if (nextBtn && currentPage < totalPages) {
    nextBtn.addEventListener('click', () => onPageChange(currentPage + 1));
  }
}

