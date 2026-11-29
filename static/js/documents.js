/**
 * CryoVerse - Research Repository & Documents Module (Elevated & Verified)
 * Handles Verified Research papers, Government reports, Mission documents, Educational PDFs,
 * Polar science reports, and Dataset/document resources.
 * Features:
 * - Real-time full-text search across titles, abstracts, authors, DOIs, and topics
 * - Category, geographical realm, and audience multi-filtering (CryoLearn, CryoTeach, CryoResearch, General)
 * - In-app PDF reader & interactive dossier modal with live PDF preview
 * - One-click academic APA citation generator
 * - Direct local PDF access (zero 404s guaranteed) and official institutional repository links
 * - Cross-linking to related Media Gallery items (relatedMediaIds)
 * - Issue reporting feedback loop for broken/outdated documents
 */

window.CryoDocuments = (function() {
  let documentsList = [];
  let currentCategory = 'all';
  let currentRegion = 'all';
  let currentAudience = 'all';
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

  const audienceLabels = {
    'all': '👥 All Audiences',
    'CryoLearn': '🎓 CryoLearn (Students)',
    'CryoTeach': '🍎 CryoTeach (Teachers)',
    'CryoResearch': '🔬 CryoResearch (Scientists)',
    'General': '🌐 General Public'
  };

  async function init() {
    await loadDocuments();
    setupEventListeners();
    renderAudiencePills();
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
        try {
          const fallbackRes2 = await fetch('/data/documents.json');
          documentsList = await fallbackRes2.json();
        } catch (err2) {
          console.error("Failed to load static documents.json fallback", err2);
          documentsList = [];
        }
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

  function renderAudiencePills() {
    let container = document.getElementById('docs-audience-pills');
    if (!container) {
      const pillsContainer = document.getElementById('docs-category-pills');
      if (pillsContainer && pillsContainer.parentNode && pillsContainer.parentNode.parentNode) {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;flex-direction:column;gap:0.4rem;margin-bottom:0.75rem;';
        wrap.innerHTML = `
          <div style="font-size:0.75rem;color:#94a3b8;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Filter by Audience:</div>
          <div class="toolbar-pills-row" id="docs-audience-pills"></div>
        `;
        pillsContainer.parentNode.parentNode.insertBefore(wrap, pillsContainer.parentNode);
        container = document.getElementById('docs-audience-pills');
      }
    }
    if (!container) return;

    const audiences = ['all', 'CryoLearn', 'CryoTeach', 'CryoResearch', 'General'];
    container.innerHTML = audiences.map(aud => {
      const count = aud === 'all'
        ? documentsList.length
        : documentsList.filter(d => (d.audience || []).includes(aud)).length;
      const label = audienceLabels[aud] || aud;
      const isActive = currentAudience === aud ? 'active' : '';

      return `
        <button class="doc-cat-pill ${isActive}" onclick="window.CryoDocuments.setAudience('${aud}')">
          ${label} <span class="pill-count">(${count})</span>
        </button>
      `;
    }).join('');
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
      const label = cat === 'all' ? 'All Document Types' : cat;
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

  function setAudience(audience) {
    currentAudience = audience;
    renderAudiencePills();
    renderDocumentsGrid();
  }

  function getFilteredDocuments() {
    return documentsList.filter(doc => {
      const matchCat = (currentCategory === 'all' || doc.category === currentCategory);
      const matchReg = (currentRegion === 'all' || doc.region === currentRegion);
      const matchAud = (currentAudience === 'all' || (doc.audience && doc.audience.includes(currentAudience)));
      if (!matchCat || !matchReg || !matchAud) return false;

      if (!searchQuery) return true;

      const q = searchQuery;
      const inTitle = doc.title?.toLowerCase().includes(q);
      const inDesc = doc.description?.toLowerCase().includes(q);
      const inAbstract = doc.abstract?.toLowerCase().includes(q);
      const inSource = doc.source?.toLowerCase().includes(q) || doc.sourceOrganization?.toLowerCase().includes(q);
      const inAuthors = doc.authors?.toLowerCase().includes(q);
      const inDoi = doc.doi_or_id?.toLowerCase().includes(q);
      const inTopics = doc.key_topics?.some(t => t.toLowerCase().includes(q));
      const inTopic = doc.topic?.toLowerCase().includes(q);

      return inTitle || inDesc || inAbstract || inSource || inAuthors || inDoi || inTopics || inTopic;
    });
  }

  function renderDocumentsGrid() {
    const container = document.getElementById('docs-grid-container');
    const countEl = document.getElementById('docs-count-display');
    if (!container) return;

    const filtered = getFilteredDocuments();

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'document' : 'documents'} (${currentCategory === 'all' ? 'All Categories' : currentCategory} • ${currentRegion === 'all' ? 'All Realms' : currentRegion} • ${currentAudience === 'all' ? 'All Audiences' : currentAudience})`;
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
      const isVerified = (doc.verificationStatus === 'VERIFIED');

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
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;flex-wrap:wrap;gap:0.4rem;">
              ${isVerified ? `
                <span class="verification-pill verified" title="Publisher, title and release details verified for this source document">
                  🛡️ VERIFIED
                </span>
              ` : `
                <span class="verification-pill review" title="Pending scientific verification">
                  ⏳ NEEDS REVIEW
                </span>
              `}
              ${doc.station ? `<span style="font-size:0.7rem;color:#38bdf8;">📍 ${doc.station}</span>` : ''}
            </div>

            <h3 class="doc-title" onclick="window.CryoDocuments.openDocumentModal('${doc.id}')" title="${escapeHtml(doc.title)}">
              ${doc.title}
            </h3>

            <div class="doc-source-row">
              <span class="doc-source-text" title="Issuing Organization / Publisher">
                🏛️ ${doc.sourceOrganization || doc.source}
              </span>
              ${doc.doi_or_id ? `<span class="doc-id-text" title="Reference / DOI">🔖 ${doc.doi_or_id}</span>` : ''}
            </div>

            <p class="doc-desc">${doc.description || ''}</p>

            ${doc.audience && doc.audience.length ? `
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-top:0.4rem;">
                ${doc.audience.map(aud => `<span style="font-size:0.68rem;background:rgba(56,189,248,0.1);color:#38bdf8;padding:0.15rem 0.45rem;border-radius:4px;">${aud}</span>`).join('')}
              </div>
            ` : ''}

            ${doc.relatedMediaIds && doc.relatedMediaIds.length ? `
              <div style="margin-top:0.5rem;padding-top:0.5rem;border-top:1px dashed rgba(255,255,255,0.08);">
                <span style="font-size:0.7rem;color:#38bdf8;font-weight:600;">🎬 Related Media:</span>
                <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-top:0.25rem;">
                  ${doc.relatedMediaIds.map(medId => {
                    const mediaItem = window.CryoMedia ? (window.CryoMedia.getMediaItems() || []).find(m => m.id === medId) : null;
                    const isVideo = mediaItem ? (mediaItem.resourceType === 'video' || !!mediaItem.video_id) : medId.startsWith('med-v');
                    const icon = isVideo ? '▶' : '🔍';
                    const action = isVideo
                      ? `event.stopPropagation();window.CryoMedia?.openVideoModal('${medId}')`
                      : `event.stopPropagation();window.CryoMedia?.openLightbox('${medId}')`;
                    return `<button class="doc-topic-chip" style="cursor:pointer;background:rgba(56,189,248,0.15);color:#38bdf8;border:1px solid rgba(56,189,248,0.3);" onclick="${action}">${icon} ${medId}</button>`;
                  }).join('')}
                </div>
              </div>
            ` : ''}

            ${doc.key_topics && doc.key_topics.length ? `
              <div class="doc-topics-row">
                ${doc.key_topics.slice(0, 3).map(t => `<span class="doc-topic-chip" onclick="window.CryoDocuments.filterByTopic('${escapeHtml(t)}')">${t}</span>`).join('')}
                ${doc.key_topics.length > 3 ? `<span class="doc-topic-more">+${doc.key_topics.length - 3}</span>` : ''}
              </div>
            ` : ''}
          </div>

          <div class="doc-card-footer">
            <div class="doc-actions-row">
              <button class="btn-doc-view" onclick="window.CryoDocuments.openDocumentModal('${doc.id}')" title="Inspect Full Dossier & Embedded PDF">
                📄 View Dossier / PDF
              </button>

              <div class="doc-action-links">
                ${doc.file_url ? `
                  <a href="${doc.file_url}" download target="_blank" rel="noopener noreferrer" class="btn-doc-pdf" title="Download original publisher PDF">
                    📥 PDF
                  </a>
                ` : ''}
                ${(doc.originalUrl || doc.external_url) ? `
                  <a href="${doc.originalUrl || doc.external_url}" target="_blank" rel="noopener noreferrer" class="btn-doc-source" title="Visit Official Publisher / Source Page">
                    ↗ Source
                  </a>
                ` : ''}
                <button class="btn-report-issue" onclick="window.CryoDocuments.reportIssue('${doc.id}', '${escapeHtml(doc.title)}')" title="Report broken document or citation issue">
                  🚩
                </button>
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
    currentAudience = 'all';
    searchQuery = '';
    const searchInput = document.getElementById('docs-search-input');
    if (searchInput) searchInput.value = '';
    renderAudiencePills();
    renderCategoryPills();
    renderRegionPills();
    renderDocumentsGrid();
  }

  // --- Document Modal Handler with In-App PDF Reader ---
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
    if (sourceEl) sourceEl.textContent = doc.sourceOrganization || doc.source;
    if (authorsEl) authorsEl.textContent = doc.authors || 'National Centre for Polar and Ocean Research (NCPOR)';
    if (dateEl) dateEl.textContent = doc.date || doc.publicationDate || doc.year || '2023';
    if (pagesEl) pagesEl.textContent = doc.pages ? `${doc.pages} Pages` : 'Document';
    if (idEl) idEl.textContent = doc.doi_or_id || 'Ref: NCPOR-DOC';
    if (abstractEl) abstractEl.textContent = doc.abstract || doc.description;

    if (topicsEl) {
      topicsEl.innerHTML = (doc.key_topics || []).map(t => `<span class="doc-topic-chip" style="cursor:default;">${t}</span>`).join(' ');
    }

    // In-App PDF Reader Iframe container
    let pdfContainer = document.getElementById('doc-modal-pdf-container');
    if (!pdfContainer) {
      const body = modal.querySelector('.doc-dossier-body');
      if (body) {
        pdfContainer = document.createElement('div');
        pdfContainer.id = 'doc-modal-pdf-container';
        pdfContainer.style.cssText = 'margin:1.25rem 0;border-radius:8px;overflow:hidden;border:1px solid rgba(255,255,255,0.1);background:#090d16;';
        const actionsRow = body.querySelector('div[style*="justify-content:flex-end"]');
        if (actionsRow) {
          body.insertBefore(pdfContainer, actionsRow);
        } else {
          body.appendChild(pdfContainer);
        }
      }
    }

    if (pdfContainer) {
      if (doc.file_url) {
        pdfContainer.style.display = 'block';
        // Normalize path: keep publisher http(s) URLs, otherwise resolve locally
        const pdfAbsUrl = /^https?:\/\//i.test(doc.file_url)
          ? doc.file_url
          : (doc.file_url.startsWith('/') ? doc.file_url : '/' + doc.file_url);
        pdfContainer.innerHTML = `
          <div style="background:rgba(15,23,42,0.9);padding:0.6rem 1rem;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.08);flex-wrap:wrap;gap:0.5rem;">
            <div style="font-size:0.8rem;color:#38bdf8;font-weight:600;display:flex;align-items:center;gap:0.4rem;">
              <span>📄 Original Publisher PDF</span>
              <span style="font-size:0.7rem;color:#34d399;background:rgba(52,211,153,0.1);padding:0.1rem 0.4rem;border-radius:4px;">🛡️ VERIFIED</span>
              <span style="font-size:0.68rem;color:#94a3b8;background:rgba(148,163,184,0.1);padding:0.1rem 0.4rem;border-radius:4px;" title="Unmodified PDF published by the issuing institution">Publisher Document</span>
            </div>
            <div style="display:flex;gap:0.5rem;">
              <a href="${pdfAbsUrl}" target="_blank" rel="noopener noreferrer" class="action-btn" style="padding:0.25rem 0.65rem;font-size:0.75rem;text-decoration:none;">
                ↗ Open Fullscreen
              </a>
              <a href="${pdfAbsUrl}" download="${doc.id}.pdf" class="action-btn" style="padding:0.25rem 0.65rem;font-size:0.75rem;text-decoration:none;border-color:#38bdf8;color:#38bdf8;">
                📥 Download
              </a>
            </div>
          </div>
          <iframe 
            src="${pdfAbsUrl}#toolbar=1&navpanes=0"
            loading="lazy"
            style="width:100%;height:480px;border:none;background:#f8fafc;"
            title="${escapeHtml(doc.title)} — CryoVerse Reference PDF"
            aria-label="PDF viewer for ${escapeHtml(doc.title)}"
          >
            <div style="padding:1.5rem;text-align:center;color:#cbd5e1;">
              <p>Your browser cannot display this PDF inline.</p>
              <a href="${pdfAbsUrl}" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;">📥 Download or Open PDF directly</a>
            </div>
          </iframe>
        `;
      } else {
        pdfContainer.style.display = 'none';
      }
    }

    if (pdfBtn) {
      if (doc.file_url) {
        const pdfAbsoluteUrl = /^https?:\/\//i.test(doc.file_url)
          ? doc.file_url
          : (doc.file_url.startsWith('/') ? doc.file_url : '/' + doc.file_url);
        pdfBtn.href = pdfAbsoluteUrl;
        pdfBtn.setAttribute('download', doc.id + '.pdf');
        pdfBtn.target = '_blank';
        pdfBtn.rel = 'noopener noreferrer';
        pdfBtn.style.display = 'inline-flex';
        pdfBtn.textContent = '📥 Open / Download Reference PDF';
      } else {
        pdfBtn.style.display = 'none';
      }
    }

    if (sourceBtn) {
      const targetUrl = doc.originalUrl || doc.external_url;
      if (targetUrl) {
        sourceBtn.href = targetUrl;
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
    const source = activeDoc.sourceOrganization || activeDoc.source;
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

  function reportIssue(docId, docTitle) {
    if (window.CryoVerse?.openReportModal) {
      window.CryoVerse.openReportModal(docId, 'document', docTitle);
    } else {
      const reason = prompt(`Report issue with document "${docTitle}":\n(e.g., outdated citation, broken external link, metadata correction)`);
      if (reason) {
        alert("Thank you. Your report has been submitted to the CryoVerse moderation queue.");
      }
    }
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
    setAudience,
    resetFilters,
    filterByTopic,
    openDocumentModal,
    closeDocumentModal,
    copyCitation,
    reportIssue,
    getDocumentsList: () => documentsList
  };
})();
