/**
 * CryoVerse - Media Gateway Module
 * Handles Videos, Photos, Satellite Imagery, Audio Interviews, and Mission Media.
 * Features:
 * - YouTube embed modal with responsive aspect ratio
 * - Fullscreen responsive Lightbox gallery with keyboard and touch navigation
 * - Audio field recording player with Web Audio API fallback
 * - Real-time keyword search and category filtering
 * - Lazy-loading high-resolution visual cards
 */

window.CryoMedia = (function() {
  let mediaItems = [];
  let currentCategory = 'all';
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

  async function init() {
    await loadMedia();
    setupEventListeners();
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
        console.error("Failed to load static media.json fallback", err);
        mediaItems = [];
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
    ];

    container.innerHTML = categories.map(cat => {
      const count = cat === 'all' 
        ? mediaItems.length 
        : mediaItems.filter(m => m.category === cat).length;
      const label = cat === 'all' ? 'All Media' : cat;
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

  function getFilteredMedia() {
    return mediaItems.filter(item => {
      const matchCat = (currentCategory === 'all' || item.category === currentCategory);
      if (!matchCat) return false;

      if (!searchQuery) return true;

      const q = searchQuery;
      const inTitle = item.title?.toLowerCase().includes(q);
      const inDesc = item.description?.toLowerCase().includes(q);
      const inSource = item.source?.toLowerCase().includes(q);
      const inTags = item.tags?.some(t => t.toLowerCase().includes(q));

      return inTitle || inDesc || inSource || inTags;
    });
  }

  function renderMediaGrid() {
    const container = document.getElementById('media-grid-container');
    const countEl = document.getElementById('media-count-display');
    if (!container) return;

    const filtered = getFilteredMedia();

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'item' : 'items'} in ${currentCategory === 'all' ? 'All Categories' : currentCategory}`;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state-box" style="grid-column: 1 / -1;">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🔍</div>
          <h4 style="color:#f8fafc;font-size:1.15rem;margin-bottom:0.25rem;">No polar media found</h4>
          <p style="color:#94a3b8;font-size:0.875rem;">Try adjusting your search terms or selecting a different category filter.</p>
          <button class="action-btn" style="margin-top:1rem;" onclick="window.CryoMedia.resetFilters()">Reset All Filters</button>
        </div>
      `;
      return;
    }

    // Keep gallery list of photo/image items for lightbox navigation
    galleryPhotos = filtered.filter(item => item.type === 'photo' || item.category === 'Photos' || item.category === 'Satellite / polar imagery' || item.high_res);

    container.innerHTML = filtered.map(item => {
      const isVideo = item.type === 'video' || item.category === 'Videos' || !!item.embed_url;
      const isAudio = item.type === 'audio' || item.category === 'Audio / interviews' || !!item.audio_url;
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

      const safeThumbnail = item.thumbnail || 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=800&q=80';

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
            <h3 class="media-title" title="${escapeHtml(item.title)}">${item.title}</h3>
            
            <p class="media-desc">${item.description || ''}</p>

            <div class="media-meta-row">
              <span class="media-meta-source" title="Source / Organization">
                🏛️ ${item.source}
              </span>
              ${item.date ? `<span class="media-meta-date" title="Release / Expedition Date">📅 ${item.date}</span>` : ''}
            </div>

            ${item.tags && item.tags.length ? `
              <div class="media-tags-row">
                ${item.tags.map(t => `<span class="media-tag-chip" onclick="window.CryoMedia.filterByTag('${escapeHtml(t)}')">#${t}</span>`).join('')}
              </div>
            ` : ''}

            <div class="media-actions-row">
              <button class="btn-media-primary" onclick="${actionOnClick}">
                ${actionBtnText}
              </button>
              ${item.external_url ? `
                <a href="${item.external_url}" target="_blank" rel="noopener noreferrer" class="btn-media-source" title="Visit Official Source Repository">
                  ↗ Source
                </a>
              ` : ''}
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
    searchQuery = '';
    const searchInput = document.getElementById('media-search-input');
    if (searchInput) searchInput.value = '';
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
    if (sourceEl) sourceEl.innerHTML = `🏛️ <strong>Source:</strong> ${item.source}`;
    if (dateEl) dateEl.innerHTML = item.date ? `📅 <strong>Date:</strong> ${item.date}` : '';
    if (tagsEl) {
      tagsEl.innerHTML = (item.tags || []).map(t => `<span class="media-tag-chip">#${t}</span>`).join(' ');
    }
    if (linkEl) {
      linkEl.href = item.external_url || item.embed_url;
    }

    if (iframe) {
      // Ensure embed url has autoplay parameter
      const embedUrl = item.embed_url.includes('?') 
        ? `${item.embed_url}&autoplay=1` 
        : `${item.embed_url}?autoplay=1`;
      iframe.src = embedUrl;
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeVideoModal() {
    const modal = document.getElementById('media-video-modal');
    const iframe = document.getElementById('video-modal-iframe');
    if (modal) modal.classList.remove('active');
    if (iframe) iframe.src = ''; // Stop video playback immediately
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
    if (sourceEl) sourceEl.textContent = `Source: ${item.source}`;
    if (dateEl) dateEl.textContent = item.date ? `Captured: ${item.date}` : '';
    if (openOrigBtn) {
      openOrigBtn.href = highRes;
    }

    // Update index position if in photo gallery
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

    // Show custom audio player modal or fallback alert
    const modal = document.getElementById('media-audio-modal');
    if (!modal) {
      // Direct playback in new audio element or trigger polar synthesizer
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
    if (sourceEl) sourceEl.innerHTML = `🏛️ <strong>Source:</strong> ${item.source}`;
    
    if (audioEl) {
      audioEl.src = item.audio_url || '';
      audioEl.play().catch(e => {
        console.warn("Autoplay blocked or audio url unreachable, fallback ready:", e);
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
    resetFilters,
    filterByTag,
    openVideoModal,
    closeVideoModal,
    openLightbox,
    closeLightbox,
    navigateLightbox,
    playAudio,
    closeAudioModal
  };
})();
