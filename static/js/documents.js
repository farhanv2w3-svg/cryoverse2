/**
 * CryoVerse - Research Repository & Documents Module
 * Handles Research papers, Government reports, Mission documents, Educational PDFs,
 * Polar science reports, and Dataset/document resources.
 * Features:
 * - Real-time full-text search across titles, abstracts, authors, DOIs, and topics
 * - Category and geographical realm (Arctic, Antarctic, Himalayas) multi-filtering
 * - Interactive Document Dossier modal with abstract, topics, and one-click citation generator
 * - Direct PDF access and official institutional repository links
 * - Modular design driven by documents.json
 */

window.CryoDocuments = (function() {
  let documentsList = [];
  let currentCategory = 'all';
  let currentRegion = 'all';
  let searchQuery = '';
  let activeDoc = null;

  const categoryIcons = {
    'all': '📚',
    'Research papers': '🔬',
    'Government reports': '🏛️',
    'Mission documents': '📜',
    'Educational PDFs': '🎓',
    'Polar science reports': '📊',
    'Dataset/document resources': '💾'
  };

  const categoryBadges = {
    'Research papers': 'badge-research-paper',
    'Government reports': 'badge-gov-report',
    'Mission documents': 'badge-mission-doc',
    'Educational PDFs': 'badge-edu-pdf',
    'Polar science reports': 'badge-science-rep',
    'Dataset/document resources': 'badge-dataset-doc'
  };

  const regionIcons = {
    'Antarctic': '🐧 Antarctic',
    'Arctic': '❄️ Arctic',
    'Himalayas': '🏔️ Himalayas',
    'Global Cryosphere': '🌐 Global Cryosphere'
  };

  async function init() {
    await loadDocuments();
    setupEventListeners();
    renderCategoryPills();
    renderRegionPills();
    renderDocumentsGrid();
  }

  async function loadDocuments() {
    try {
      const res = await fetch('/api/documents');
      if (res.ok) {
        documentsList = await res.json();
      } else {
        throw new Error('API non-200');
      }
    } catch (e) {
      console.warn("Could not load documents from API, using static fallback:", e);
      try {
        const fallbackRes = await fetch('data/documents.json');
        documentsList = await fallbackRes.json();
      } catch (err) {
        console.error("Failed to load static documents.json fallback", err);
        documentsList = [];
      }
    }
  }

  function setupEventListeners() {
    const searchInput = document.getElementById('docs-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        renderDocumentsGrid();
      });
    }

    const modal = document.getElementById('document-dossier-modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeDocumentModal();
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDocumentModal();
      }
    });
  }

  function renderCategoryPills() {
    const container = document.getElementById('docs-category-pills');
    if (!container) return;

    const categories = [
      'all',
      'Research papers',
      'Government reports',
      'Mission documents',
      'Educational PDFs',
      'Polar science reports',
      'Dataset/document resources'
    ];

    container.innerHTML = categories.map(cat => {
      const count = cat === 'all'
        ? documentsList.length
        : documentsList.filter(d => d.category === cat).length;
      const label = cat === 'all' ? 'All Documents' : cat;
      const icon = categoryIcons[cat] || '📄';
      const isActive = currentCategory === cat ? 'active' : '';

      return `
        <button class="doc-cat-pill ${isActive}" onclick="window.CryoDocuments.setCategory('${cat}')">
          <span>${icon}</span> ${label} <span class="pill-count">(${count})</span>
        </button>
      `;
    }).join('');
  }

  function renderRegionPills() {
    const container = document.getElementById('docs-region-pills');
    if (!container) return;

    const regions = ['all', 'Antarctic', 'Arctic', 'Himalayas', 'Global Cryosphere'];

    container.innerHTML = regions.map(reg => {
      const label = reg === 'all' ? '🌐 All Polar Regions' : (regionIcons[reg] || reg);
      const isActive = currentRegion === reg ? 'active' : '';
      return `
        <button class="doc-region-pill ${isActive}" onclick="window.CryoDocuments.setRegion('${reg}')">
          ${label}
        </button>
      `;
    }).join('');
  }

  function setCategory(category) {
    currentCategory = category;
    renderCategoryPills();
    renderDocumentsGrid();
  }

  function setRegion(region) {
    currentRegion = region;
    renderRegionPills();
    renderDocumentsGrid();
  }

  function getFilteredDocuments() {
    return documentsList.filter(doc => {
      const matchCat = (currentCategory === 'all' || doc.category === currentCategory);
      const matchReg = (currentRegion === 'all' || doc.region === currentRegion);
      if (!matchCat || !matchReg) return false;

      if (!searchQuery) return true;

      const q = searchQuery;
      const inTitle = doc.title?.toLowerCase().includes(q);
      const inDesc = doc.description?.toLowerCase().includes(q);
      const inAbstract = doc.abstract?.toLowerCase().includes(q);
      const inSource = doc.source?.toLowerCase().includes(q);
      const inAuthors = doc.authors?.toLowerCase().includes(q);
      const inDoi = doc.doi_or_id?.toLowerCase().includes(q);
      const inTopics = doc.key_topics?.some(t => t.toLowerCase().includes(q));

      return inTitle || inDesc || inAbstract || inSource || inAuthors || inDoi || inTopics;
    });
  }

  function renderDocumentsGrid() {
    const container = document.getElementById('docs-grid-container');
    const countEl = document.getElementById('docs-count-display');
    if (!container) return;

    const filtered = getFilteredDocuments();

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'document' : 'documents'} (${currentCategory === 'all' ? 'All Categories' : currentCategory})`;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state-box" style="grid-column: 1 / -1;">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">📄</div>
          <h4 style="color:#f8fafc;font-size:1.15rem;margin-bottom:0.25rem;">No documents found</h4>
          <p style="color:#94a3b8;font-size:0.875rem;">Try modifying your search or clearing active filters.</p>
          <button class="action-btn" style="margin-top:1rem;" onclick="window.CryoDocuments.resetFilters()">Reset All Filters</button>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(doc => {
      const badgeClass = categoryBadges[doc.category] || 'badge-gov-report';
      const icon = categoryIcons[doc.category] || '📄';
      const regIcon = regionIcons[doc.region] || '🌐 Global Cryosphere';

      return `
        <article class="doc-card" id="doc-card-${doc.id}">
          <div class="doc-card-header">
            <div class="doc-badges-row">
              <span class="doc-cat-badge ${badgeClass}">${icon} ${doc.category}</span>
              <span class="doc-region-badge">${regIcon}</span>
            </div>
            <span class="doc-year-badge">${doc.year || '2023'}</span>
          </div>

          <div class="doc-card-body">
            <h3 class="doc-title" onclick="window.CryoDocuments.openDocumentModal('${doc.id}')" title="${escapeHtml(doc.title)}">
              ${doc.title}
            </h3>

            <div class="doc-source-row">
              <span class="doc-source-text" title="Issuing Organization / Publisher">
                🏛️ ${doc.source}
              </span>
              ${doc.doi_or_id ? `<span class="doc-id-text" title="Reference / DOI">🔖 ${doc.doi_or_id}</span>` : ''}
            </div>

            <p class="doc-desc">${doc.description || ''}</p>

            ${doc.key_topics && doc.key_topics.length ? `
              <div class="doc-topics-row">
                ${doc.key_topics.slice(0, 3).map(t => `<span class="doc-topic-chip" onclick="window.CryoDocuments.filterByTopic('${escapeHtml(t)}')">${t}</span>`).join('')}
                ${doc.key_topics.length > 3 ? `<span class="doc-topic-more">+${doc.key_topics.length - 3}</span>` : ''}
              </div>
            ` : ''}
          </div>

          <div class="doc-card-footer">
            <div class="doc-actions-row">
              <button class="btn-doc-view" onclick="window.CryoDocuments.openDocumentModal('${doc.id}')" title="Inspect Full Dossier & Summary">
                📄 View Dossier / PDF
              </button>

              <div class="doc-action-links">
                ${doc.file_url ? `
                  <a href="${doc.file_url}" target="_blank" rel="noopener noreferrer" class="btn-doc-pdf" title="Open or Download PDF Document">
                    📥 PDF
                  </a>
                ` : ''}
                ${doc.external_url ? `
                  <a href="${doc.external_url}" target="_blank" rel="noopener noreferrer" class="btn-doc-source" title="Visit Official Publisher / Source Page">
                    ↗ Source
                  </a>
                ` : ''}
              </div>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function filterByTopic(topic) {
    searchQuery = topic.toLowerCase();
    const searchInput = document.getElementById('docs-search-input');
    if (searchInput) searchInput.value = topic;
    renderDocumentsGrid();
  }

  function resetFilters() {
    currentCategory = 'all';
    currentRegion = 'all';
    searchQuery = '';
    const searchInput = document.getElementById('docs-search-input');
    if (searchInput) searchInput.value = '';
    renderCategoryPills();
    renderRegionPills();
    renderDocumentsGrid();
  }

  // --- Document Modal Handler ---
  function openDocumentModal(id) {
    const doc = documentsList.find(d => d.id === id);
    if (!doc) return;

    activeDoc = doc;

    const modal = document.getElementById('document-dossier-modal');
    if (!modal) return;

    const titleEl = document.getElementById('doc-modal-title');
    const catEl = document.getElementById('doc-modal-category');
    const regionEl = document.getElementById('doc-modal-region');
    const sourceEl = document.getElementById('doc-modal-source');
    const authorsEl = document.getElementById('doc-modal-authors');
    const dateEl = document.getElementById('doc-modal-date');
    const pagesEl = document.getElementById('doc-modal-pages');
    const idEl = document.getElementById('doc-modal-id');
    const abstractEl = document.getElementById('doc-modal-abstract');
    const topicsEl = document.getElementById('doc-modal-topics');
    const pdfBtn = document.getElementById('doc-modal-pdf-btn');
    const sourceBtn = document.getElementById('doc-modal-source-btn');

    if (titleEl) titleEl.textContent = doc.title;
    if (catEl) catEl.textContent = doc.category;
    if (regionEl) regionEl.textContent = doc.region;
    if (sourceEl) sourceEl.textContent = doc.source;
    if (authorsEl) authorsEl.textContent = doc.authors || 'NCPOR / Ministry of Earth Sciences';
    if (dateEl) dateEl.textContent = doc.date || doc.year || '2023';
    if (pagesEl) pagesEl.textContent = doc.pages ? `${doc.pages} Pages` : 'Document';
    if (idEl) idEl.textContent = doc.doi_or_id || 'Ref: NCPOR-DOC';
    if (abstractEl) abstractEl.textContent = doc.abstract || doc.description;

    if (topicsEl) {
      topicsEl.innerHTML = (doc.key_topics || []).map(t => `<span class="doc-topic-chip" style="cursor:default;">${t}</span>`).join(' ');
    }

    if (pdfBtn) {
      if (doc.file_url) {
        pdfBtn.href = doc.file_url;
        pdfBtn.style.display = 'inline-flex';
      } else {
        pdfBtn.style.display = 'none';
      }
    }

    if (sourceBtn) {
      if (doc.external_url) {
        sourceBtn.href = doc.external_url;
        sourceBtn.style.display = 'inline-flex';
      } else {
        sourceBtn.style.display = 'none';
      }
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeDocumentModal() {
    activeDoc = null;
    const modal = document.getElementById('document-dossier-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  function copyCitation() {
    if (!activeDoc) return;
    const year = activeDoc.year || '2023';
    const authors = activeDoc.authors || 'Ministry of Earth Sciences, Government of India';
    const title = activeDoc.title;
    const source = activeDoc.source;
    const id = activeDoc.doi_or_id ? ` ${activeDoc.doi_or_id}.` : '';

    const apaCitation = `${authors} (${year}). ${title}. ${source}.${id}`;

    navigator.clipboard.writeText(apaCitation).then(() => {
      const copyBtn = document.getElementById('doc-modal-copy-btn');
      if (copyBtn) {
        const originalHtml = copyBtn.innerHTML;
        copyBtn.innerHTML = '✅ Citation Copied!';
        copyBtn.style.borderColor = '#10b981';
        copyBtn.style.color = '#10b981';
        setTimeout(() => {
          copyBtn.innerHTML = originalHtml;
          copyBtn.style.borderColor = '';
          copyBtn.style.color = '';
        }, 2000);
      }
    }).catch(err => {
      console.warn("Could not copy citation:", err);
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  return {
    init,
    setCategory,
    setRegion,
    resetFilters,
    filterByTopic,
    openDocumentModal,
    closeDocumentModal,
    copyCitation
  };
})();
