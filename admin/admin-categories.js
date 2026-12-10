// admin-panel.js — découpé : partie 3/6 (gestion des catégories et images) — ordre de chargement à respecter, voir README_DECOUPAGE.md
// ============ CATEGORIES MANAGEMENT ============

let categoryControlsInitialized = false;
let pendingAddCategoryImageFile = null;
let pendingEditCategoryImageFile = null;
let pendingEditCategoryImageClear = false;
let currentEditingCategoryName = null;

function getCategoryInitials(categoryName) {
  return categoryName
    .split(' ')
    .filter(Boolean)
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function setCategoryImagePreview(previewEl, { imagePath, file, color, categoryName } = {}) {
  if (!previewEl) return;

  const effectiveColor = color || '#4b5563';
  previewEl.innerHTML = '';

  if (file) {
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    img.alt = categoryName || 'category image';
    previewEl.appendChild(img);
    previewEl.classList.add('has-image');
    return;
  }

  if (imagePath) {
    const img = document.createElement('img');
    img.src = imagePath;
    img.alt = categoryName || 'category image';
    previewEl.appendChild(img);
    previewEl.classList.add('has-image');
    return;
  }

  previewEl.classList.remove('has-image');
  const placeholder = document.createElement('div');
  placeholder.className = 'admin-image-placeholder';

  if (categoryName) {
    const initials = document.createElement('span');
    initials.className = 'admin-placeholder-text';
    initials.textContent = getCategoryInitials(categoryName);
    initials.style.color = effectiveColor;
    placeholder.appendChild(initials);
  } else {
    const icon = document.createElement('span');
    icon.className = 'admin-placeholder-text';
    icon.textContent = '📸';
    placeholder.appendChild(icon);
  }

  previewEl.appendChild(placeholder);
}

function ensureCategoryControlsInitialized() {
  if (categoryControlsInitialized) return;
  categoryControlsInitialized = true;

  const addColorInput = document.getElementById('categoryColorInput');
  const addColorLabel = document.getElementById('categoryColorLabel');
  if (addColorInput && addColorLabel) {
    addColorLabel.textContent = addColorInput.value;
    addColorInput.addEventListener('input', () => {
      addColorLabel.textContent = addColorInput.value;
    });
  }

  const editColorInput = document.getElementById('editCategoryColorInput');
  const editColorLabel = document.getElementById('editCategoryColorLabel');
  if (editColorInput && editColorLabel) {
    editColorLabel.textContent = editColorInput.value;
    editColorInput.addEventListener('input', () => {
      editColorLabel.textContent = editColorInput.value;
    });
  }

  const addImageInput = document.getElementById('categoryImageInput');
  if (addImageInput) {
    addImageInput.addEventListener('change', () => {
      const file = addImageInput.files?.[0] || null;
      pendingAddCategoryImageFile = file;

      const preview = document.getElementById('addCategoryImagePreview');
      const clearBtn = document.getElementById('addCategoryImageClearBtn');
      const status = document.getElementById('addCategoryUploadStatus');

      if (status) status.textContent = '';
      if (clearBtn) clearBtn.style.display = file ? 'inline-flex' : 'none';

      setCategoryImagePreview(preview, {
        file,
        color: document.getElementById('categoryColorInput')?.value,
        categoryName: document.getElementById('categoryNameInput')?.value || ''
      });
    });
  }

  const editImageInput = document.getElementById('editCategoryImageInput');
  if (editImageInput) {
    editImageInput.addEventListener('change', () => {
      const file = editImageInput.files?.[0] || null;
      pendingEditCategoryImageFile = file;
      pendingEditCategoryImageClear = false;

      const preview = document.getElementById('editCategoryImagePreview');
      const clearBtn = document.getElementById('editCategoryImageClearBtn');
      const status = document.getElementById('editCategoryUploadStatus');

      if (status) status.textContent = '';
      if (clearBtn) clearBtn.style.display = (file || preview?.classList.contains('has-image')) ? 'inline-flex' : 'none';

      setCategoryImagePreview(preview, {
        file,
        color: document.getElementById('editCategoryColorInput')?.value,
        categoryName: currentEditingCategoryName || ''
      });
    });
  }

  window.addEventListener('adminPlayersUpdated', () => {
    const categoriesPage = document.getElementById('categoriesPage');
    if (!categoriesPage) return;

    const isVisible = categoriesPage.style.display !== 'none';
    if (isVisible) {
      renderCategories();
    }
  });

  window.addEventListener('storage', (event) => {
    if (event.key === 'adminPlayersLastUpdate') {
      const categoriesPage = document.getElementById('categoriesPage');
      if (!categoriesPage) return;

      const isVisible = categoriesPage.style.display !== 'none';
      if (isVisible) {
        renderCategories();
      }
    }
  });
}

async function uploadCategoryImage(file) {
  const formData = new FormData();
  formData.append('image', file);

  const response = await fetch('/api/upload-category-image', {
    method: 'POST',
    credentials: 'include',
    body: formData
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.success) {
    throw new Error(data?.error || `Erreur upload (HTTP ${response.status})`);
  }

  return data.filepath;
}

async function deleteCategoryImage(filepath) {
  if (!filepath || !filepath.startsWith('/category-images/')) return;

  try {
    await fetch('/api/delete-category-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ filepath })
    });
  } catch (error) {
    console.warn('Unable to delete category image:', error);
  }
}

async function renderCategories() {
  ensureCategoryControlsInitialized();

  const categoriesContainer = document.getElementById('categoriesListContainer');
  const resultsContainer = document.getElementById('categoriesSearchResults');
  if (!categoriesContainer) return;

  const searchQuery = getNormalizedSearchValue('categoriesSearch');
  const sortOrder = getAdminSlotsSortOrder();

  categoriesContainer.innerHTML = `
    <div style="text-align: center; padding: 40px; color: var(--text-secondary);">
      Chargement des catégories...
    </div>
  `;

  if (resultsContainer) {
    resultsContainer.innerHTML = '';
    resultsContainer.style.display = searchQuery ? 'block' : 'none';

    if (searchQuery) {
      const loading = document.createElement('div');
      loading.className = 'admin-search-results-empty';
      loading.textContent = 'Recherche...';
      resultsContainer.appendChild(loading);
    }
  }

  try {
    if (adminPlayersManager?.init) {
      await adminPlayersManager.init();
    }

    const categoryNames = adminPlayersManager?.getCategories ? adminPlayersManager.getCategories() : [];

    if (!categoryNames || categoryNames.length === 0) {
      categoriesContainer.innerHTML = `
        <div style="text-align: center; padding: 40px; color: var(--text-secondary);">
          Aucune catégorie.
        </div>
      `;
      if (resultsContainer) {
        resultsContainer.innerHTML = '';
        resultsContainer.style.display = 'none';
      }
      return;
    }

    const matchingPlayersByCategory = new Map();

    if (searchQuery) {
      categoryNames.forEach(categoryName => {
        const players = adminPlayersManager.getPlayersInCategory(categoryName);
        const matches = players.filter(player => (player?.name || '').toLowerCase().includes(searchQuery));
        if (matches.length > 0) {
          matchingPlayersByCategory.set(categoryName, matches);
        }
      });

      if (resultsContainer) {
        resultsContainer.innerHTML = '';

        const title = document.createElement('h3');
        title.className = 'admin-search-results-title';

        const totalMatches = Array.from(matchingPlayersByCategory.values()).reduce((sum, players) => sum + players.length, 0);
        title.textContent = `Machines trouvées (${totalMatches})`;
        resultsContainer.appendChild(title);

        if (totalMatches === 0) {
          const empty = document.createElement('div');
          empty.className = 'admin-search-results-empty';
          empty.textContent = 'Aucune machine à sous trouvée.';
          resultsContainer.appendChild(empty);
        } else {
          const list = document.createElement('div');
          list.className = 'admin-accordion-list';

          const matchedSlots = [];

          categoryNames.forEach(categoryName => {
            const matches = matchingPlayersByCategory.get(categoryName);
            if (!matches || matches.length === 0) return;

            const metadata = adminPlayersManager.getCategoryMetadata(categoryName);
            const color = metadata.color || '#4b5563';

            matches.forEach(player => {
              matchedSlots.push({
                categoryName,
                categoryColor: color,
                player
              });
            });
          });

          const popularityMap = sortOrder === 'popularity_desc' ? getSlotPopularityMap() : null;
          matchedSlots.sort((a, b) => compareSlotEntries(a.player, b.player, sortOrder, popularityMap));

          matchedSlots.forEach(({ categoryName, categoryColor, player }) => {
            list.appendChild(createSlotAccordionElement({
              categoryName,
              categoryColor,
              player,
              showCategoryInSummary: true
            }));
          });

          resultsContainer.appendChild(list);
        }

        resultsContainer.style.display = 'block';
      }
    }

    const filteredCategoryNames = searchQuery
      ? categoryNames.filter(categoryName => {
          return categoryName.toLowerCase().includes(searchQuery) || matchingPlayersByCategory.has(categoryName);
        })
      : categoryNames;

    if (filteredCategoryNames.length === 0) {
      categoriesContainer.innerHTML = `
        <div style="text-align: center; padding: 40px; color: var(--text-secondary);">
          Aucune catégorie trouvée.
        </div>
      `;
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'admin-categories-grid';

    filteredCategoryNames.forEach(categoryName => {
      const metadata = adminPlayersManager.getCategoryMetadata(categoryName);
      const playersCount = adminPlayersManager.getPlayersInCategory(categoryName).length;
      const color = metadata.color || '#4b5563';
      const imagePath = metadata.imagePath || '';

      const card = document.createElement('div');
      card.className = 'admin-category-card-with-branding';

      const stripe = document.createElement('div');
      stripe.className = 'admin-category-color-stripe';
      stripe.style.background = color;

      const imageContainer = document.createElement('div');
      imageContainer.className = 'admin-category-image-container';
      if (imagePath) {
        const img = document.createElement('img');
        img.src = imagePath;
        img.alt = categoryName;
        imageContainer.appendChild(img);
      } else {
        const initials = document.createElement('div');
        initials.className = 'admin-category-initials';
        initials.textContent = getCategoryInitials(categoryName);
        initials.style.color = color;
        imageContainer.appendChild(initials);
      }

      const content = document.createElement('div');
      content.className = 'admin-category-card-content';

      const header = document.createElement('div');
      header.className = 'admin-category-card-header-text';

      const title = document.createElement('h3');
      title.className = 'admin-category-card-title';
      title.textContent = categoryName;

      const badge = document.createElement('span');
      badge.className = 'admin-category-card-badge';
      badge.textContent = `${playersCount} slot(s)`;
      badge.style.background = `${color}20`;
      badge.style.color = color;

      header.appendChild(title);
      header.appendChild(badge);

      const actions = document.createElement('div');
      actions.className = 'admin-category-card-actions';

      const editBtn = document.createElement('button');
      editBtn.className = 'admin-btn admin-btn-secondary admin-btn-sm';
      editBtn.textContent = '✏️ Éditer';
      editBtn.addEventListener('click', () => showEditCategoryModal(categoryName));

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'admin-btn admin-btn-danger admin-btn-sm';
      deleteBtn.textContent = '🗑️ Supprimer';
      deleteBtn.addEventListener('click', () => confirmDeleteCategory(categoryName));

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);

      content.appendChild(header);
      content.appendChild(actions);

      card.appendChild(stripe);
      card.appendChild(imageContainer);
      card.appendChild(content);

      grid.appendChild(card);
    });

    categoriesContainer.innerHTML = '';
    categoriesContainer.appendChild(grid);
  } catch (error) {
    console.error('Error rendering categories:', error);
    categoriesContainer.innerHTML = `
      <div style="text-align: center; padding: 40px; color: var(--error-color, #ef4444);">
        Impossible de charger les catégories.
      </div>
    `;
    if (resultsContainer) {
      resultsContainer.innerHTML = '';
      resultsContainer.style.display = 'none';
    }
  }
}

function showAddCategoryModal() {
  ensureCategoryControlsInitialized();

  pendingAddCategoryImageFile = null;

  const nameInput = document.getElementById('categoryNameInput');
  const colorInput = document.getElementById('categoryColorInput');
  const errorEl = document.getElementById('addCategoryError');
  const uploadStatus = document.getElementById('addCategoryUploadStatus');

  if (nameInput) nameInput.value = '';
  if (colorInput) {
    colorInput.value = '#667eea';
    const label = document.getElementById('categoryColorLabel');
    if (label) label.textContent = colorInput.value;
  }
  if (errorEl) errorEl.textContent = '';
  if (uploadStatus) uploadStatus.textContent = '';

  clearCategoryImage();

  const modal = document.getElementById('addCategoryModal');
  if (modal) {
    modal.style.display = 'flex';
  }
}

function closeAddCategoryModal() {
  const modal = document.getElementById('addCategoryModal');
  if (modal) {
    modal.style.display = 'none';
  }
}

async function saveNewCategory() {
  ensureCategoryControlsInitialized();

  const submitBtn = document.getElementById('addCategorySubmitBtn');
  const nameInput = document.getElementById('categoryNameInput');
  const colorInput = document.getElementById('categoryColorInput');
  const errorEl = document.getElementById('addCategoryError');
  const uploadStatus = document.getElementById('addCategoryUploadStatus');

  const name = nameInput?.value?.trim() || '';
  const color = colorInput?.value || '#667eea';

  if (errorEl) errorEl.textContent = '';
  if (uploadStatus) uploadStatus.textContent = '';

  if (!name) {
    if (errorEl) errorEl.textContent = 'Le nom de la catégorie est requis.';
    return;
  }

  try {
    submitBtn && (submitBtn.disabled = true);

    if (adminPlayersManager?.init) {
      await adminPlayersManager.init();
    }

    let imagePath;
    if (pendingAddCategoryImageFile) {
      if (uploadStatus) {
        uploadStatus.textContent = 'Upload en cours...';
        uploadStatus.className = 'admin-upload-status loading';
      }
      imagePath = await uploadCategoryImage(pendingAddCategoryImageFile);
    }

    const apiResult = await adminPlayersManager.addCategoryToServer(name, { color, imagePath });

    if (!apiResult.success) {
      if (imagePath) {
        await deleteCategoryImage(imagePath);
      }
      if (errorEl) errorEl.textContent = apiResult.error || 'Erreur lors de la sauvegarde serveur.';
      return;
    }

    const result = await adminPlayersManager.addCategory(name, { color, imagePath });

    if (!result.success) {
      if (errorEl) errorEl.textContent = result.error || 'Erreur lors de la création.';
      return;
    }

    closeAddCategoryModal();
    renderCategories();
    showAdminToast('Succès', `Catégorie "${name}" ajoutée`, 'success');
  } catch (error) {
    console.error('Error saving new category:', error);
    if (errorEl) errorEl.textContent = error.message || 'Erreur lors de la création.';
  } finally {
    submitBtn && (submitBtn.disabled = false);
    if (uploadStatus) {
      uploadStatus.className = 'admin-upload-status';
    }
  }
}

function showEditCategoryModal(categoryName) {
  ensureCategoryControlsInitialized();

  currentEditingCategoryName = categoryName;
  pendingEditCategoryImageFile = null;
  pendingEditCategoryImageClear = false;

  const metadata = adminPlayersManager.getCategoryMetadata(categoryName);

  const nameDisplay = document.getElementById('editCategoryNameDisplay');
  if (nameDisplay) nameDisplay.textContent = categoryName;

  const colorInput = document.getElementById('editCategoryColorInput');
  const colorLabel = document.getElementById('editCategoryColorLabel');
  if (colorInput) colorInput.value = metadata.color || '#667eea';
  if (colorLabel) colorLabel.textContent = colorInput?.value || '#667eea';

  const preview = document.getElementById('editCategoryImagePreview');
  const clearBtn = document.getElementById('editCategoryImageClearBtn');
  const status = document.getElementById('editCategoryUploadStatus');

  if (status) status.textContent = '';

  setCategoryImagePreview(preview, {
    imagePath: metadata.imagePath,
    color: metadata.color,
    categoryName
  });

  if (clearBtn) {
    clearBtn.style.display = metadata.imagePath ? 'inline-flex' : 'none';
  }

  const input = document.getElementById('editCategoryImageInput');
  if (input) input.value = '';

  const modal = document.getElementById('editCategoryModal');
  if (modal) {
    modal.style.display = 'flex';
  }
}

function closeEditCategoryModal() {
  const modal = document.getElementById('editCategoryModal');
  if (modal) {
    modal.style.display = 'none';
  }
}

async function saveEditedCategory() {
  ensureCategoryControlsInitialized();

  const categoryName = currentEditingCategoryName;
  if (!categoryName) return;

  const submitBtn = document.getElementById('editCategorySubmitBtn');
  const colorInput = document.getElementById('editCategoryColorInput');
  const uploadStatus = document.getElementById('editCategoryUploadStatus');

  const newColor = colorInput?.value || '#667eea';

  try {
    submitBtn && (submitBtn.disabled = true);

    const previousMetadata = adminPlayersManager.getCategoryMetadata(categoryName);
    const previousImagePath = previousMetadata.imagePath || '';
    const previousColor = previousMetadata.color || '#667eea';

    const updates = { color: newColor };

    if (pendingEditCategoryImageClear) {
      updates.imagePath = '';
    }

    if (pendingEditCategoryImageFile) {
      if (uploadStatus) {
        uploadStatus.textContent = 'Upload en cours...';
        uploadStatus.className = 'admin-upload-status loading';
      }
      updates.imagePath = await uploadCategoryImage(pendingEditCategoryImageFile);
    }

    const result = await adminPlayersManager.updateCategoryMetadata(categoryName, updates);

    if (!result.success) {
      if (uploadStatus) {
        uploadStatus.textContent = result.error || 'Erreur lors de la mise à jour.';
        uploadStatus.className = 'admin-upload-status error';
      }
      if (updates.imagePath && pendingEditCategoryImageFile) {
        await deleteCategoryImage(updates.imagePath);
      }
      return;
    }

    const apiResult = await adminPlayersManager.saveCategoriesToServer();

    if (!apiResult.success) {
      await adminPlayersManager.updateCategoryMetadata(categoryName, { color: previousColor, imagePath: previousImagePath });
      if (updates.imagePath && pendingEditCategoryImageFile) {
        await deleteCategoryImage(updates.imagePath);
      }
      if (uploadStatus) {
        uploadStatus.textContent = apiResult.error || 'Erreur lors de la sauvegarde serveur.';
        uploadStatus.className = 'admin-upload-status error';
      }
      return;
    }

    if ((pendingEditCategoryImageFile || pendingEditCategoryImageClear) && previousImagePath !== updates.imagePath) {
      await deleteCategoryImage(previousImagePath);
    }

    closeEditCategoryModal();
    renderCategories();
    showAdminToast('Succès', `Catégorie "${escapeHtml(categoryName)}" mise à jour`, 'success');
  } catch (error) {
    console.error('Error saving category edits:', error);
    if (uploadStatus) {
      uploadStatus.textContent = error.message || 'Erreur lors de la mise à jour.';
      uploadStatus.className = 'admin-upload-status error';
    }
  } finally {
    submitBtn && (submitBtn.disabled = false);
  }
}

async function confirmDeleteCategory(categoryName) {
  const playersCount = adminPlayersManager.getPlayersInCategory(categoryName).length;

  if (!confirm(`Supprimer la catégorie "${escapeHtml(categoryName)}" ? (${playersCount} slot(s) seront supprimé(s))`)) {
    return;
  }

  const previousImagePath = adminPlayersManager.getCategoryMetadata(categoryName).imagePath || '';

  const result = await adminPlayersManager.deleteCategory(categoryName);

  if (!result.success) {
    showAdminToast('Erreur', result.error || 'Impossible de supprimer la catégorie', 'error');
    return;
  }

  await deleteCategoryImage(previousImagePath);
  refreshSlotAdminViews();
  showAdminToast('Succès', `Catégorie "${escapeHtml(categoryName)}" supprimée`, 'success');
}

function clearCategoryImage() {
  pendingAddCategoryImageFile = null;

  const input = document.getElementById('categoryImageInput');
  if (input) input.value = '';

  const preview = document.getElementById('addCategoryImagePreview');
  setCategoryImagePreview(preview, {
    color: document.getElementById('categoryColorInput')?.value
  });

  const clearBtn = document.getElementById('addCategoryImageClearBtn');
  if (clearBtn) clearBtn.style.display = 'none';

  const status = document.getElementById('addCategoryUploadStatus');
  if (status) status.textContent = '';
}

function clearEditCategoryImage() {
  pendingEditCategoryImageFile = null;
  pendingEditCategoryImageClear = true;

  const input = document.getElementById('editCategoryImageInput');
  if (input) input.value = '';

  const preview = document.getElementById('editCategoryImagePreview');
  setCategoryImagePreview(preview, {
    color: document.getElementById('editCategoryColorInput')?.value,
    categoryName: currentEditingCategoryName || ''
  });

  const clearBtn = document.getElementById('editCategoryImageClearBtn');
  if (clearBtn) clearBtn.style.display = 'none';

  const status = document.getElementById('editCategoryUploadStatus');
  if (status) status.textContent = '';
}

