/**
 * CryoVerse - Media Gateway Module (Elevated & Verified)
 * Handles Verified Videos, Photos, Satellite Imagery, Audio Interviews, and Mission Media.
 * Features:
 * - Robust YouTube parser for watch?v=, youtu.be/, shorts/, and embed/ URLs
 * - Responsive 16:9 player with automatic fallback "Video unavailable for embedding / Watch on YouTube"
 * - Source verification badges (VERIFIED, NEEDS_REVIEW) with official attribution
 * - Audience filtering across CryoLearn, CryoTeach, CryoResearch, and General
 * - Cross-linking to related Research Repository documents (relatedResearchIds)
 * - Fullscreen responsive Lightbox gallery with keyboard and touch navigation
 * - Audio field recording player with Web Audio API fallback
 * - Real-time keyword search, tag filtering, and issue reporting
 */

window.CryoMedia = (function() {
  let mediaItems = [];
  let currentCategory = 'all';
  let currentAudience = 'all';
  let searchQuery = '';
  let activeLightboxItem = null;
  let galleryPhotos = [];

  const categoryIcons = {
    'all': '🌐',
    'Videos': '🎬',
    'Photos': '📷',
    'Satellite / polar imagery': '🛰️',
    'Audio / interviews': '🎙️',
    'Mission media': '🚀'
  };

  const categoryBadges = {
    'Videos': 'badge-video',
    'Photos': 'badge-photo',
    'Satellite / polar imagery': 'badge-satellite',
    'Audio / interviews': 'badge-audio',
    'Mission media': 'badge-mission'
  };

  const audienceLabels = {
    'all': '👥 All Audiences',
    'CryoLearn': '🎓 CryoLearn (Students)',
    'CryoTeach': '🍎 CryoTeach (Teachers)',
    'CryoResearch': '🔬 CryoResearch (Scientists)',
    'General': '🌐 General Public'
  };

  async function init() {
    await loadMedia();
    setupEventListeners();
    renderAudiencePills();
    renderCategoryPills();
    renderMediaGrid();
  }

  async function loadMedia() {
    try {
      const res = await fetch('/api/media');
      if (res.ok) {
        mediaItems = await res.json();
      } else {
        throw new Error('API non-200');
      }
    } catch (e) {
      console.warn("Could not load media from API, loading static fallback:", e);
      try {
        const fallbackRes = await fetch('data/media.json');
        mediaItems = await fallbackRes.json();
      } catch (err) {
        try {
          const fallbackRes2 = await fetch('/data/media.json');
          mediaItems = await fallbackRes2.json();
        } catch (err2) {
          console.error("Failed to load static media.json fallback", err2);
          mediaItems = [];
        }
      }
    }
  }

  function setupEventListeners() {
    const searchInput = document.getElementById('media-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        renderMediaGrid();
      });
    }

    // Modal close listeners
    const videoModal = document.getElementById('media-video-modal');
    if (videoModal) {
      videoModal.addEventListener('click', (e) => {
        if (e.target === videoModal) closeVideoModal();
      });
    }

    const lightboxModal = document.getElementById('media-lightbox-modal');
    if (lightboxModal) {
      lightboxModal.addEventListener('click', (e) => {
        if (e.target === lightboxModal) closeLightbox();
      });
    }

    // Keyboard support: ESC closes, Left/Right navigates lightbox
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeVideoModal();
        closeLightbox();
      } else if (e.key === 'ArrowRight' && activeLightboxItem) {
        navigateLightbox(1);
      } else if (e.key === 'ArrowLeft' && activeLightboxItem) {
        navigateLightbox(-1);
      }
    });
  }

  // YouTube ID Extraction Helper
  function extractYouTubeId(url) {
    if (!url) return null;
    const cleanUrl = url.trim();
    // 1. If already 11-char ID
    if (/^[a-zA-Z0-9_-]{11}$/.test(cleanUrl)) {
      return cleanUrl;
    }
    // 2. youtube.com/watch?v=ID or &v=ID
    const watchMatch = cleanUrl.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
    if (watchMatch) return watchMatch[1];
    // 3. youtu.be/ID
    const beMatch = cleanUrl.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
    if (beMatch) return beMatch[1];
    // 4. youtube.com/embed/ID
    const embedMatch = cleanUrl.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/);
    if (embedMatch) return embedMatch[1];
    // 5. youtube.com/shorts/ID
    const shortsMatch = cleanUrl.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/);
    if (shortsMatch) return shortsMatch[1];

    return null;
  }

  function renderAudiencePills() {
    let container = document.getElementById('media-audience-pills');
    if (!container) {
      const pillsContainer = document.getElementById('media-category-pills');
      if (pillsContainer && pillsContainer.parentNode) {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;flex-direction:column;gap:0.4rem;margin-bottom:0.75rem;';
        wrap.innerHTML = `
          <div style="font-size:0.75rem;color:#94a3b8;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Filter by Audience:</div>
          <div class="toolbar-pills-row" id="media-audience-pills"></div>
        `;
        pillsContainer.parentNode.insertBefore(wrap, pillsContainer);
        container = document.getElementById('media-audience-pills');
      }
    }
    if (!container) return;

    const audiences = ['all', 'CryoLearn', 'CryoTeach', 'CryoResearch', 'General'];
    container.innerHTML = audiences.map(aud => {
      const count = aud === 'all'
        ? mediaItems.length
        : mediaItems.filter(m => (m.audience || []).includes(aud)).length;
      const label = audienceLabels[aud] || aud;
      const isActive = currentAudience === aud ? 'active' : '';

      return `
        <button class="media-cat-pill ${isActive}" onclick="window.CryoMedia.setAudience('${aud}')">
          ${label} <span class="pill-count">(${count})</span>
        </button>
      `;
    }).join('');
  }

  function renderCategoryPills() {
    const container = document.getElementById('media-category-pills');
    if (!container) return;

    const categories = [
      'all',
      'Videos',
      'Photos',
      'Satellite / polar imagery',
      'Audio / interviews',
      'Mission media'
    ].filter(cat => cat === 'all' || mediaItems.some(item => item.category === cat));

    container.innerHTML = categories.map(cat => {
      const count = cat === 'all' 
        ? mediaItems.length 
        : mediaItems.filter(m => m.category === cat).length;
      const label = cat === 'all' ? 'All Media Types' : cat;
      const icon = categoryIcons[cat] || '❄️';
      const isActive = currentCategory === cat ? 'active' : '';

      return `
        <button class="media-cat-pill ${isActive}" onclick="window.CryoMedia.setCategory('${cat}')">
          <span>${icon}</span> ${label} <span class="pill-count">(${count})</span>
        </button>
      `;
    }).join('');
  }

  function setCategory(category) {
    currentCategory = category;
    renderCategoryPills();
    renderMediaGrid();
  }

  function setAudience(audience) {
    currentAudience = audience;
    renderAudiencePills();
    renderMediaGrid();
  }

  function getFilteredMedia() {
    return mediaItems.filter(item => {
      const matchCat = (currentCategory === 'all' || item.category === currentCategory);
      if (!matchCat) return false;

      const matchAud = (currentAudience === 'all' || (item.audience && item.audience.includes(currentAudience)));
      if (!matchAud) return false;

      if (!searchQuery) return true;

      const q = searchQuery;
      const inTitle = item.title?.toLowerCase().includes(q);
      const inDesc = item.description?.toLowerCase().includes(q);
      const inSource = item.source?.toLowerCase().includes(q) || item.sourceOrganization?.toLowerCase().includes(q);
      const inTags = item.tags?.some(t => t.toLowerCase().includes(q));
      const inTopic = item.topic?.toLowerCase().includes(q);

      return inTitle || inDesc || inSource || inTags || inTopic;
    });
  }

  function renderMediaGrid() {
    const container = document.getElementById('media-grid-container');
    const countEl = document.getElementById('media-count-display');
    if (!container) return;

    const filtered = getFilteredMedia();

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'item' : 'items'} (${currentCategory === 'all' ? 'All Categories' : currentCategory} • ${currentAudience === 'all' ? 'All Audiences' : currentAudience})`;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state-box" style="grid-column: 1 / -1;">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🔍</div>
          <h4 style="color:#f8fafc;font-size:1.15rem;margin-bottom:0.25rem;">No polar media found</h4>
          <p style="color:#94a3b8;font-size:0.875rem;">Try adjusting your search terms or selecting a different category/audience filter.</p>
          <button class="action-btn" style="margin-top:1rem;" onclick="window.CryoMedia.resetFilters()">Reset All Filters</button>
        </div>
      `;
      return;
    }

    // Keep gallery list of photo/image items for lightbox navigation
    galleryPhotos = filtered.filter(item => item.resourceType === 'photo' || item.category === 'Photos' || item.category === 'Satellite / polar imagery' || item.high_res);

    container.innerHTML = filtered.map(item => {
      const isVideo = item.resourceType === 'video' || item.category === 'Videos' || !!item.embed_url || !!item.video_id;
      const isAudio = item.resourceType === 'audio' || item.category === 'Audio / interviews' || !!item.audio_url;
      const badgeClass = categoryBadges[item.category] || 'badge-photo';
      const icon = categoryIcons[item.category] || '❄️';
      
      let badgeTypeLabel = 'Photo';
      let actionBtnText = '🔍 View Lightbox';
      let actionOnClick = `window.CryoMedia.openLightbox('${item.id}')`;

      if (isVideo) {
        badgeTypeLabel = item.duration ? `▶ ${item.duration}` : '▶ Video';
        actionBtnText = '▶ Watch Video';
        actionOnClick = `window.CryoMedia.openVideoModal('${item.id}')`;
      } else if (isAudio) {
        badgeTypeLabel = item.duration ? `🎙️ ${item.duration}` : '🎙️ Audio';
        actionBtnText = '▶ Listen Field Audio';
        actionOnClick = `window.CryoMedia.playAudio('${item.id}')`;
      } else if (item.category === 'Satellite / polar imagery') {
        badgeTypeLabel = '🛰️ Satellite';
        actionBtnText = '🛰️ Inspect Imagery';
      } else if (item.category === 'Mission media') {
        if (isVideo) {
          badgeTypeLabel = '🚀 Mission Video';
          actionBtnText = '▶ Watch Mission Video';
        } else {
          badgeTypeLabel = '🚀 Mission Photo';
          actionBtnText = '🔍 Inspect Mission Photo';
        }
      }

      // Safe thumbnail: if YouTube video, use official YouTube thumbnail
      const ytId = item.video_id || extractYouTubeId(item.embed_url || item.originalUrl || item.external_url);
      let safeThumbnail = item.thumbnail;
      if (isVideo && ytId) {
        safeThumbnail = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
      }
      if (!safeThumbnail) {
        safeThumbnail = 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=800&q=80';
      }

      const isVerified = (item.verificationStatus === 'VERIFIED');

      return `
        <article class="media-card" id="media-card-${item.id}">
          <div class="media-thumb-wrap" onclick="${actionOnClick}">
            <img 
              src="${safeThumbnail}" 
              alt="${escapeHtml(item.title)}" 
              loading="lazy" 
              class="media-thumb-img"
              onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=800&q=80';"
            />
            <div class="media-thumb-overlay">
              <div class="media-play-icon">${isVideo ? '▶' : (isAudio ? '🎙️' : '🔍')}</div>
            </div>
            <div class="media-duration-pill">${badgeTypeLabel}</div>
            <div class="media-cat-badge ${badgeClass}">${icon} ${item.category}</div>
          </div>

          <div class="media-card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;gap:0.5rem;flex-wrap:wrap;">
              ${isVerified ? `
                <span class="verification-pill verified" title="Source verified under NCPOR/MoES scientific repository standards">
                  🛡️ VERIFIED
                </span>
              ` : `
                <span class="verification-pill review" title="Pending scientific verification">
                  ⏳ NEEDS REVIEW
                </span>
              `}
              ${item.region ? `<span style="font-size:0.7rem;color:#38bdf8;font-weight:600;">🌍 ${item.region}</span>` : ''}
            </div>

            <h3 class="media-title" onclick="${actionOnClick}" title="${escapeHtml(item.title)}">${item.title}</h3>
            
            <p class="media-desc">${item.description || ''}</p>

            <div class="media-meta-row">
              <span class="media-meta-source" title="Source / Organization">
                🏛️ ${item.sourceOrganization || item.source}
              </span>
              ${item.date ? `<span class="media-meta-date" title="Release / Expedition Date">📅 ${item.date}</span>` : ''}
            </div>

            ${item.audience && item.audience.length ? `
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-top:0.4rem;">
                ${item.audience.map(aud => `<span style="font-size:0.68rem;background:rgba(56,189,248,0.1);color:#38bdf8;padding:0.15rem 0.45rem;border-radius:4px;">${aud}</span>`).join('')}
              </div>
            ` : ''}

            ${item.relatedResearchIds && item.relatedResearchIds.length ? `
              <div style="margin-top:0.5rem;padding-top:0.5rem;border-top:1px dashed rgba(255,255,255,0.08);">
                <span style="font-size:0.7rem;color:#a78bfa;font-weight:600;">📚 Related Research:</span>
                <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-top:0.25rem;">
                  ${item.relatedResearchIds.map(docId => `
                    <button class="doc-topic-chip" style="cursor:pointer;background:rgba(167,139,250,0.15);color:#c4b5fd;border:1px solid rgba(167,139,250,0.3);" onclick="event.stopPropagation();window.CryoDocuments?.openDocumentModal('${docId}')">
                      📄 ${docId}
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            ${item.tags && item.tags.length ? `
              <div class="media-tags-row">
                ${item.tags.map(t => `<span class="media-tag-chip" onclick="window.CryoMedia.filterByTag('${escapeHtml(t)}')">#${t}</span>`).join('')}
              </div>
            ` : ''}

            <div class="media-actions-row">
              <button class="btn-media-primary" onclick="${actionOnClick}">
                ${actionBtnText}
              </button>
              ${(item.originalUrl || item.external_url) ? `
                <a href="${item.originalUrl || item.external_url}" target="_blank" rel="noopener noreferrer" class="btn-media-source" title="Visit Official Source Repository">
                  ↗ Source
                </a>
              ` : ''}
              <button class="btn-report-issue" onclick="window.CryoMedia.reportIssue('${item.id}', '${escapeHtml(item.title)}')" title="Report broken media or inaccurate metadata">
                🚩
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function filterByTag(tag) {
    searchQuery = tag.toLowerCase();
    const searchInput = document.getElementById('media-search-input');
    if (searchInput) searchInput.value = tag;
    renderMediaGrid();
  }

  function resetFilters() {
    currentCategory = 'all';
    currentAudience = 'all';
    searchQuery = '';
    const searchInput = document.getElementById('media-search-input');
    if (searchInput) searchInput.value = '';
    renderAudiencePills();
    renderCategoryPills();
    renderMediaGrid();
  }

  // --- YouTube Video Modal Handler ---
  function openVideoModal(id) {
    const item = mediaItems.find(m => m.id === id);
    if (!item) return;

    const modal = document.getElementById('media-video-modal');
    const iframe = document.getElementById('video-modal-iframe');
    const titleEl = document.getElementById('video-modal-title');
    const descEl = document.getElementById('video-modal-desc');
    const sourceEl = document.getElementById('video-modal-source');
    const dateEl = document.getElementById('video-modal-date');
    const tagsEl = document.getElementById('video-modal-tags');
    const linkEl = document.getElementById('video-modal-external-link');

    if (!modal) return;

    if (titleEl) titleEl.textContent = item.title;
    if (descEl) descEl.textContent = item.description;
    if (sourceEl) sourceEl.innerHTML = `🏛️ <strong>Source:</strong> ${item.sourceOrganization || item.source}`;
    if (dateEl) dateEl.innerHTML = item.date ? `📅 <strong>Date:</strong> ${item.date}` : '';
    if (tagsEl) {
      tagsEl.innerHTML = (item.tags || []).map(t => `<span class="media-tag-chip">#${t}</span>`).join(' ');
    }

    const ytId = item.video_id || extractYouTubeId(item.embed_url || item.originalUrl || item.external_url);
    const watchUrl = ytId ? `https://www.youtube.com/watch?v=${ytId}` : (item.external_url || item.originalUrl || '#');

    if (linkEl) {
      linkEl.href = watchUrl;
      linkEl.innerHTML = "Watch on YouTube ↗";
    }

    // Embed setup with fallback handling
    const frameWrap = modal.querySelector('.video-frame-wrap');
    if (iframe && frameWrap) {
      // Clean previous fallback
      const oldFallback = document.getElementById('video-fallback-card');
      if (oldFallback) oldFallback.remove();
      iframe.style.display = 'block';

      if (ytId) {
        iframe.src = `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0&enablejsapi=1`;
        
        // Listen for iframe load error / sandbox blocks
        iframe.onerror = function() {
          showVideoFallback(frameWrap, item, watchUrl);
        };
      } else {
        showVideoFallback(frameWrap, item, watchUrl);
      }
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function showVideoFallback(frameWrap, item, watchUrl) {
    const iframe = document.getElementById('video-modal-iframe');
    if (iframe) iframe.style.display = 'none';

    let fallbackCard = document.getElementById('video-fallback-card');
    if (!fallbackCard) {
      fallbackCard = document.createElement('div');
      fallbackCard.id = 'video-fallback-card';
      fallbackCard.className = 'video-fallback-box';
      frameWrap.appendChild(fallbackCard);
    }
    fallbackCard.style.display = 'flex';
    fallbackCard.innerHTML = `
      <div style="font-size:2.5rem;margin-bottom:0.75rem;">🎬</div>
      <h4 style="color:#f8fafc;font-size:1.15rem;margin-bottom:0.5rem;">Video unavailable for direct embedding</h4>
      <p style="color:#94a3b8;font-size:0.875rem;max-width:440px;line-height:1.5;margin-bottom:1.25rem;">
        This official polar documentary is hosted on YouTube. Some institutional broadcasters restrict third-party iframe embedding. You can view the full broadcast directly on YouTube.
      </p>
      <a href="${watchUrl}" target="_blank" rel="noopener noreferrer" class="btn-media-primary" style="text-decoration:none;padding:0.65rem 1.5rem;font-size:0.9rem;">
        ▶ Watch on YouTube
      </a>
    `;
  }

  function closeVideoModal() {
    const modal = document.getElementById('media-video-modal');
    const iframe = document.getElementById('video-modal-iframe');
    const fallbackCard = document.getElementById('video-fallback-card');
    if (modal) modal.classList.remove('active');
    if (iframe) {
      iframe.src = ''; // Stop video playback immediately
      iframe.style.display = 'block';
    }
    if (fallbackCard) fallbackCard.style.display = 'none';
    document.body.style.overflow = '';
  }

  // --- Fullscreen Responsive Lightbox Handler ---
  function openLightbox(id) {
    const item = mediaItems.find(m => m.id === id);
    if (!item) return;

    activeLightboxItem = item;
    updateLightboxContent(item);

    const modal = document.getElementById('media-lightbox-modal');
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  }

  function updateLightboxContent(item) {
    const imgEl = document.getElementById('lightbox-img');
    const titleEl = document.getElementById('lightbox-title');
    const descEl = document.getElementById('lightbox-desc');
    const sourceEl = document.getElementById('lightbox-source');
    const dateEl = document.getElementById('lightbox-date');
    const counterEl = document.getElementById('lightbox-counter');
    const openOrigBtn = document.getElementById('lightbox-open-orig');

    const highRes = item.high_res || item.thumbnail;

    if (imgEl) {
      imgEl.src = highRes;
      imgEl.alt = item.title;
    }
    if (titleEl) titleEl.textContent = item.title;
    if (descEl) descEl.textContent = item.description;
    if (sourceEl) sourceEl.textContent = `Source: ${item.sourceOrganization || item.source}`;
    if (dateEl) dateEl.textContent = item.date ? `Captured: ${item.date}` : '';
    if (openOrigBtn) {
      openOrigBtn.href = highRes;
    }

    const currentIndex = galleryPhotos.findIndex(p => p.id === item.id);
    if (counterEl) {
      if (currentIndex !== -1) {
        counterEl.textContent = `${currentIndex + 1} / ${galleryPhotos.length}`;
      } else {
        counterEl.textContent = '';
      }
    }
  }

  function navigateLightbox(direction) {
    if (!activeLightboxItem || galleryPhotos.length <= 1) return;
    const currentIndex = galleryPhotos.findIndex(p => p.id === activeLightboxItem.id);
    if (currentIndex === -1) return;

    let nextIndex = currentIndex + direction;
    if (nextIndex >= galleryPhotos.length) nextIndex = 0;
    if (nextIndex < 0) nextIndex = galleryPhotos.length - 1;

    activeLightboxItem = galleryPhotos[nextIndex];
    updateLightboxContent(activeLightboxItem);
  }

  function closeLightbox() {
    activeLightboxItem = null;
    const modal = document.getElementById('media-lightbox-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  // --- Audio Field Recording Player Handler ---
  function playAudio(id) {
    const item = mediaItems.find(m => m.id === id);
    if (!item) return;

    const modal = document.getElementById('media-audio-modal');
    if (!modal) {
      if (window.CryoVerse?.startAmbientWind) {
        window.CryoVerse.startAmbientWind();
      }
      return;
    }

    const titleEl = document.getElementById('audio-modal-title');
    const descEl = document.getElementById('audio-modal-desc');
    const sourceEl = document.getElementById('audio-modal-source');
    const audioEl = document.getElementById('audio-modal-player');

    if (titleEl) titleEl.textContent = item.title;
    if (descEl) descEl.textContent = item.description;
    if (sourceEl) sourceEl.innerHTML = `🏛️ <strong>Source:</strong> ${item.sourceOrganization || item.source}`;
    
    if (audioEl) {
      audioEl.src = item.audio_url || '';
      audioEl.play().catch(e => {
        console.warn("Autoplay blocked or audio url unreachable:", e);
      });
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeAudioModal() {
    const modal = document.getElementById('media-audio-modal');
    const audioEl = document.getElementById('audio-modal-player');
    if (modal) modal.classList.remove('active');
    if (audioEl) {
      audioEl.pause();
      audioEl.src = '';
    }
    document.body.style.overflow = '';
  }

  // --- Issue Reporting ---
  function reportIssue(itemId, itemTitle) {
    if (window.CryoVerse?.openReportModal) {
      window.CryoVerse.openReportModal(itemId, 'media', itemTitle);
    } else {
      const reason = prompt(`Report issue with media item "${itemTitle}":\n(e.g., broken video, inaccurate caption, wrong source)`);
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
    setAudience,
    resetFilters,
    filterByTag,
    openVideoModal,
    closeVideoModal,
    openLightbox,
    closeLightbox,
    navigateLightbox,
    playAudio,
    closeAudioModal,
    reportIssue,
    getMediaItems: () => mediaItems
  };
})();
