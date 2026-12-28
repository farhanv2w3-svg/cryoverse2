/**
 * CryoVerse - Master Application Orchestrator
 * Connects navigation layers (CryoLearn, CryoTeach, CryoResearch, Map, Expeditions),
 * manages polar clocks, ambient polar audio synthesizer, and search index.
 */

window.CryoVerse = (function() {
  let currentLayer = 'map'; // 'map', 'cryolearn', 'cryoteach', 'cryoresearch', 'expeditions'
  let audioContext = null;
  let noiseNode = null;
  let filterNode = null;
  let gainNode = null;
  let isSoundActive = false;

  async function init() {
    console.log("Initializing CryoVerse Polar Portal...");

    // Initialize sub-modules
    if (window.CryoMap) window.CryoMap.init();
    if (window.CryoBot) window.CryoBot.init();
    if (window.CryoLearn) window.CryoLearn.init();
    if (window.CryoTeach) window.CryoTeach.init();
    if (window.CryoResearch) window.CryoResearch.init();
    if (window.CryoMedia) window.CryoMedia.init();
    if (window.CryoDocuments) window.CryoDocuments.init();

    setupNavigationEvents();
    setupClockUpdater();
    setupSoundSynthesizer();
    setupSearch();
    await loadExpeditionsTimeline();
  }

  function setupNavigationEvents() {
    document.querySelectorAll('.layer-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const layerKey = e.currentTarget.dataset.layer;
        switchLayer(layerKey);
      });
    });
  }

  function switchLayer(layerKey) {
    currentLayer = layerKey;

    // Update buttons
    document.querySelectorAll('.layer-btn').forEach(btn => {
      btn.classList.remove('active', 'active-learn', 'active-teach', 'active-research', 'active-media', 'active-docs');
      if (btn.dataset.layer === layerKey) {
        if (layerKey === 'cryolearn') btn.classList.add('active', 'active-learn');
        else if (layerKey === 'cryoteach') btn.classList.add('active', 'active-teach');
        else if (layerKey === 'cryoresearch') btn.classList.add('active', 'active-research');
        else if (layerKey === 'media') btn.classList.add('active', 'active-media');
        else if (layerKey === 'documents') btn.classList.add('active', 'active-docs');
        else btn.classList.add('active');
      }
    });

    // Update section visibility
    document.querySelectorAll('.layer-section').forEach(sec => {
      sec.classList.remove('active');
    });

    const activeSec = document.getElementById(`section-${layerKey}`);
    if (activeSec) {
      activeSec.classList.add('active');
      // Scroll smoothly to section
      activeSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Inform chatbot persona if relevant
    if (layerKey === 'map' && window.CryoMap?.refreshMapSize) {
      window.CryoMap.refreshMapSize();
    }
    if (layerKey === 'cryolearn') window.CryoBot?.setPersona('student');
    else if (layerKey === 'cryoteach') window.CryoBot?.setPersona('teacher');
    else if (layerKey === 'cryoresearch') window.CryoBot?.setPersona('researcher');
  }

  function setupClockUpdater() {
    function updateClocks() {
      const now = new Date();
      
      // UTC time
      const utcHours = String(now.getUTCHours()).padStart(2, '0');
      const utcMins = String(now.getUTCMinutes()).padStart(2, '0');
      const utcSecs = String(now.getUTCSeconds()).padStart(2, '0');
      
      // Ny-Ålesund (UTC+1 winter / UTC+2 summer)
      const arcticHours = String((now.getUTCHours() + 2) % 24).padStart(2, '0');
      
      // Bharati & Maitri (Station time typically UTC+5)
      const antarcticHours = String((now.getUTCHours() + 5) % 24).padStart(2, '0');

      const clockEl = document.getElementById('polar-clocks-display');
      if (clockEl) {
        clockEl.innerHTML = `
          <span>🌐 UTC: <strong>${utcHours}:${utcMins}:${utcSecs}</strong></span>
          <span style="color:#38bdf8;">❄️ Arctic (Ny-Ålesund): <strong>${arcticHours}:${utcMins}</strong></span>
          <span style="color:#2dd4bf;">🐧 Antarctic (Bharati): <strong>${antarcticHours}:${utcMins}</strong></span>
        `;
      }
    }

    updateClocks();
    setInterval(updateClocks, 1000);
  }

  // Web Audio API: Ambient Polar Wind / Blizzard Synthesizer (No audio files needed!)
  function setupSoundSynthesizer() {
    const soundBtn = document.getElementById('btn-polar-sound');
    if (!soundBtn) return;

    soundBtn.addEventListener('click', () => {
      if (!isSoundActive) {
        startAmbientWind();
        soundBtn.classList.add('active');
        soundBtn.title = "Mute Ambient Polar Wind";
      } else {
        stopAmbientWind();
        soundBtn.classList.remove('active');
        soundBtn.title = "Enable Ambient Polar Wind";
      }
    });
  }

  function startAmbientWind() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!audioContext) audioContext = new AudioCtx();
      if (audioContext.state === 'suspended') audioContext.resume();

      // Generate 5 seconds of pink noise buffer
      const bufferSize = audioContext.sampleRate * 5;
      const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }

      noiseNode = audioContext.createBufferSource();
      noiseNode.buffer = noiseBuffer;
      noiseNode.loop = true;

      // Resonant bandpass filter mimicking polar howling gusts
      filterNode = audioContext.createBiquadFilter();
      filterNode.type = 'bandpass';
      filterNode.frequency.value = 320;
      filterNode.Q.value = 3.0;

      // Modulate filter frequency slowly with LFO
      const lfo = audioContext.createOscillator();
      const lfoGain = audioContext.createGain();
      lfo.frequency.value = 0.15; // Slow breathing cycle
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filterNode.frequency);
      lfo.start();

      gainNode = audioContext.createGain();
      gainNode.gain.setValueAtTime(0.01, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.18, audioContext.currentTime + 2.0);

      noiseNode.connect(filterNode);
      filterNode.connect(gainNode);
      gainNode.connect(audioContext.destination);

      noiseNode.start(0);
      isSoundActive = true;
    } catch (e) {
      console.warn("Audio synthesis error:", e);
    }
  }

  function stopAmbientWind() {
    if (gainNode && audioContext) {
      gainNode.gain.linearRampToValueAtTime(0.001, audioContext.currentTime + 1.0);
      setTimeout(() => {
        if (noiseNode) {
          try { noiseNode.stop(); noiseNode.disconnect(); } catch (e) {}
        }
        isSoundActive = false;
      }, 1000);
    } else {
      isSoundActive = false;
    }
  }

  async function loadExpeditionsTimeline() {
    const container = document.getElementById('expeditions-timeline-list');
    if (!container) return;

    let expeditions = [];
    try {
      const res = await fetch('/api/expeditions');
      if (res.ok) {
        expeditions = await res.json();
      } else {
        throw new Error('API non-200');
      }
    } catch (e) {
      console.warn("Could not load expeditions from API, using static fallback", e);
      try {
        const fallbackRes = await fetch('/data/expeditions.json');
        expeditions = await fallbackRes.json();
      } catch (err) {
        console.error("Failed to load static expeditions fallback", err);
      }
    }

    try {
      container.innerHTML = expeditions.map(exp => `
        <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:1.25rem;border-radius:10px;margin-bottom:1rem;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <span style="font-family:var(--font-mono);color:#38bdf8;font-size:0.75rem;font-weight:700;">${exp.season}</span>
              <h4 style="font-size:1.1rem;color:#f8fafc;margin:0.2rem 0;">${exp.title}</h4>
              <p style="font-size:0.8rem;color:#94a3b8;">Leader: <strong>${exp.leader}</strong> | Vessel: ${exp.vessel}</p>
            </div>
            <span style="background:rgba(34,211,238,0.15);color:#22d3ee;font-size:0.75rem;padding:0.25rem 0.65rem;border-radius:999px;font-weight:700;text-transform:uppercase;">${exp.category}</span>
          </div>

          <p style="font-size:0.85rem;color:#cbd5e1;margin-top:0.75rem;line-height:1.5;">${exp.summary}</p>

          <div style="margin-top:0.75rem;">
            <span style="font-size:0.75rem;color:#34d399;font-weight:700;text-transform:uppercase;">Major Accomplishments:</span>
            <ul style="margin-left:1.25rem;font-size:0.8rem;color:#94a3b8;margin-top:0.25rem;">
              ${exp.key_achievements.map(a => `<li>${a}</li>`).join('')}
            </ul>
          </div>
        </div>
      `).join('');
    } catch (e) {
      console.warn("Could not render expeditions list", e);
    }
  }

  function setupSearch() {
    const searchInput = document.getElementById('global-search-input');
    if (!searchInput) return;

    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const query = searchInput.value.trim().toLowerCase();
        if (!query) return;

        // 1. Station matches
        const stationMap = {
          'himadri': 'himadri',
          'bharati': 'bharati',
          'maitri 2': 'maitri_2',
          'maitri-ii': 'maitri_2',
          'maitri ii': 'maitri_2',
          'maitri': 'maitri',
          'dakshin gangotri': 'dakshin_gangotri',
          'gangotri': 'dakshin_gangotri',
          'indarc': 'indarc',
          'gruvebadet': 'gruvebadet',
          'himansh': 'himansh',
          'sagar kanya': 'orv_sagar_kanya'
        };

        let matchedStationId = null;
        for (const [key, val] of Object.entries(stationMap)) {
          if (query.includes(key) || key.includes(query)) {
            matchedStationId = val;
            break;
          }
        }

        if (matchedStationId) {
          switchLayer('map');
          window.CryoMap?.flyToStation(matchedStationId);
          return;
        }

        // 2. Region matches
        if (query.includes('arctic') || query.includes('svalbard') || query.includes('ny-alesund')) {
          switchLayer('map');
          window.CryoMap?.setRegionView('arctic');
          return;
        }
        if (query.includes('antarctic') || query.includes('antarctica') || query.includes('schirmacher') || query.includes('larsemann')) {
          switchLayer('map');
          window.CryoMap?.setRegionView('antarctic');
          return;
        }
        if (query.includes('himalaya') || query.includes('third pole') || query.includes('spiti')) {
          switchLayer('map');
          window.CryoMap?.setRegionView('himalayas');
          return;
        }

        // 3. Research & Datasets
        if (query.includes('dataset') || query.includes('csv') || query.includes('npdc') || query.includes('madrid') || query.includes('black carbon') || query.includes('katabatic') || query.includes('ozone')) {
          switchLayer('cryoresearch');
          return;
        }

        // 4. Education & Student features
        if (query.includes('quiz') || query.includes('badge') || query.includes('ice core') || query.includes('wildlife') || query.includes('penguin') || query.includes('career') || query.includes('student')) {
          switchLayer('cryolearn');
          return;
        }

        // 5. Teacher & Lesson features
        if (query.includes('albedo') || query.includes('experiment') || query.includes('lesson') || query.includes('teach') || query.includes('curriculum')) {
          switchLayer('cryoteach');
          return;
        }

        // 6. Expeditions & History
        if (query.includes('expedition') || query.includes('timeline') || query.includes('history') || query.includes('leader') || query.includes('vessel')) {
          switchLayer('expeditions');
          return;
        }

        // 7. Media Gallery (Videos, Photos, Satellite Imagery, Audio)
        if (query.includes('media') || query.includes('video') || query.includes('photo') || query.includes('picture') || query.includes('satellite') || query.includes('radar') || query.includes('interview') || query.includes('audio') || query.includes('gallery') || query.includes('soundscape') || query.includes('aurora')) {
          switchLayer('media');
          return;
        }

        // 8. Research Repository & Documents (Papers, Acts, Manuals, PDFs, Reports)
        if (query.includes('document') || query.includes('paper') || query.includes('pdf') || query.includes('act') || query.includes('legislation') || query.includes('report') || query.includes('wmo') || query.includes('scar') || query.includes('repository') || query.includes('manual') || query.includes('handbook') || query.includes('policy')) {
          switchLayer('documents');
          return;
        }

        // 7. Fallback to CryoBot AI query
        window.CryoBot?.open();
        const chatIn = document.getElementById('chat-user-input');
        if (chatIn) {
          chatIn.value = query;
          document.getElementById('chat-send-btn')?.click();
        }
      }
    });
  }

  // --- User Submission Modal & Governance (Part 18) ---
  function openSubmitModal() {
    const modal = document.getElementById('user-submit-modal');
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeSubmitModal() {
    const modal = document.getElementById('user-submit-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  async function handleUserResourceSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const title = document.getElementById('sub-title')?.value.trim();
    const resourceType = document.getElementById('sub-type')?.value || 'paper';
    const sourceOrg = document.getElementById('sub-source-org')?.value.trim();
    const url = document.getElementById('sub-url')?.value.trim() || '';
    const region = document.getElementById('sub-region')?.value || 'Global Cryosphere';
    const audience = document.getElementById('sub-audience')?.value || 'General';
    const submitter = document.getElementById('sub-name')?.value.trim() || 'Community Scientist';
    const curatorKey = document.getElementById('sub-curator-key')?.value.trim() || '';
    const fileInput = document.getElementById('sub-file');
    const file = fileInput?.files?.[0] || null;

    if (!title || (!url && !file)) {
      alert("Please provide a title and either a valid source URL or an uploaded file.");
      return;
    }

    if (file && !curatorKey) {
      alert("Direct file uploads require a Trusted Curator Key.");
      return;
    }

    let fileName = '';
    let fileContentBase64 = '';
    if (file) {
      fileName = file.name;
      fileContentBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const resStr = String(reader.result || '');
          resolve(resStr.includes(',') ? resStr.split(',')[1] : resStr);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    const payload = {
      title,
      resourceType,
      sourceOrganization: sourceOrg,
      sourceName: sourceOrg,
      originalUrl: url,
      region,
      audience: [audience],
      submittedBy: submitter,
      curatorKey,
      fileName,
      fileContentBase64,
      category: resourceType === 'paper' ? 'Research papers' : (resourceType === 'video' ? 'Videos' : 'Mission documents')
    };

    let serverResult = null;
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(`❌ Upload rejected: ${body.error || res.statusText}`);
        return;
      }
      serverResult = body;
      console.log("Submitted to server:", body.status);
    } catch (err) {
      console.log("Stored in local client moderation queue fallback");
    }

    // Local storage fallback for static hosting (without raw file payload)
    if (!serverResult) {
      try {
        const localSubs = JSON.parse(localStorage.getItem('cryoverse_user_submissions') || '[]');
        const localCopy = { ...payload };
        delete localCopy.curatorKey;
        delete localCopy.fileContentBase64;
        localCopy.id = `sub-local-${Date.now()}`;
        localCopy.status = 'NEEDS_REVIEW';
        localCopy.submittedDate = new Date().toISOString().split('T')[0];
        localSubs.unshift(localCopy);
        localStorage.setItem('cryoverse_user_submissions', JSON.stringify(localSubs));
      } catch (e) {}
    }

    closeSubmitModal();
    if (serverResult?.status === 'PUBLISHED') {
      alert("✅ Verified & Published!\n\nYour trusted curator upload has been immediately published to the Live Polar Science Ingestion Stream.");
    } else {
      alert("✅ Thank you for your contribution!\n\nYour resource has been logged as [USER_SUBMITTED] and staged with status 'NEEDS_REVIEW'. It will appear in the official repository once validated by scientific curators.");
    }
  }

  // --- Issue Reporting Modal (Part 19) ---
  function openReportModal(resourceId, resourceType, title) {
    const modal = document.getElementById('user-report-modal');
    if (!modal) {
      alert(`Reporting issue for ${title || resourceId}`);
      return;
    }

    const resIdEl = document.getElementById('report-res-id');
    const resTitleEl = document.getElementById('report-res-title');
    const resTypeEl = document.getElementById('report-res-type');

    if (resIdEl) resIdEl.value = resourceId || '';
    if (resTitleEl) resTitleEl.textContent = title || resourceId || '';
    if (resTypeEl) resTypeEl.value = resourceType || 'document';

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeReportModal() {
    const modal = document.getElementById('user-report-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  async function handleReportSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const resId = document.getElementById('report-res-id')?.value;
    const resType = document.getElementById('report-res-type')?.value;
    const issueType = document.getElementById('report-issue-type')?.value || 'Broken Link';
    const desc = document.getElementById('report-desc')?.value.trim();

    if (!desc) {
      alert("Please enter a brief description of the issue.");
      return;
    }

    const payload = {
      resourceId: resId,
      resourceType: resType,
      issueType: issueType,
      description: desc
    };

    try {
      await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (err) {}

    try {
      const localReports = JSON.parse(localStorage.getItem('cryoverse_user_reports') || '[]');
      payload.id = `rep-local-${Date.now()}`;
      payload.status = 'NEEDS_RECHECK';
      payload.reportedDate = new Date().toISOString().split('T')[0];
      localReports.unshift(payload);
      localStorage.setItem('cryoverse_user_reports', JSON.stringify(localReports));
    } catch (e) {}

    closeReportModal();
    alert("✅ Thank you! Your report has been submitted.\n\nThe resource has been marked for re-check in our moderation queue.");
  }

  // --- Submissions & Moderation Queue Modal ---
  async function openModerationQueueModal() {
    const modal = document.getElementById('moderation-queue-modal');
    const container = document.getElementById('moderation-queue-list');
    if (!modal || !container) return;

    let items = [];
    try {
      const res = await fetch('/api/submissions');
      if (res.ok) items = await res.json();
    } catch (e) {}

    try {
      const localSubs = JSON.parse(localStorage.getItem('cryoverse_user_submissions') || '[]');
      items = [...items, ...localSubs];
    } catch (e) {}

    // Deduplicate
    const seen = new Set();
    items = items.filter(it => {
      const k = it.id || it.title;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    if (items.length === 0) {
      container.innerHTML = `<p style="color:#94a3b8;font-size:0.875rem;padding:1rem 0;">No community submissions currently in queue.</p>`;
    } else {
      container.innerHTML = items.map(sub => `
        <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:1rem;border-radius:8px;margin-bottom:0.75rem;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;flex-wrap:wrap;">
            <div>
              <span class="verification-pill ${sub.status === 'APPROVED' ? 'verified' : 'review'}">${sub.status === 'APPROVED' ? '🛡️ APPROVED' : `⏳ ${sub.status || 'NEEDS_REVIEW'}`}</span>
              <h4 style="font-size:1rem;color:#f8fafc;margin:0.25rem 0;">${sub.title}</h4>
              <p style="font-size:0.8rem;color:#94a3b8;">Source: <strong>${sub.sourceOrganization || sub.sourceName}</strong> | Contributor: ${sub.submittedBy || 'Anonymous'}</p>
            </div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
              ${sub.originalUrl ? `<a href="${sub.originalUrl}" target="_blank" class="action-btn" style="padding:0.3rem 0.75rem;font-size:0.75rem;text-decoration:none;">Inspect URL ↗</a>` : ''}
              ${sub.status !== 'APPROVED' && !String(sub.id || '').startsWith('sub-local-') ? `<button class="action-btn" style="padding:0.3rem 0.75rem;font-size:0.75rem;background:linear-gradient(135deg,#059669,#10b981);color:#fff;" onclick="window.CryoVerse.approveSubmission('${sub.id}')">Approve & Publish</button>` : ''}
            </div>
          </div>
          <p style="font-size:0.8rem;color:#cbd5e1;margin-top:0.4rem;">${sub.moderationNotes || 'Pending scientific review by polar repository curators. Does not appear as verified scientific content until approved.'}</p>
        </div>
      `).join('');
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModerationQueueModal() {
    const modal = document.getElementById('moderation-queue-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  async function approveSubmission(subId) {
    const curatorKey = prompt("Enter Trusted Curator Key to approve and publish this submission:");
    if (!curatorKey) return;
    try {
      const res = await fetch('/api/submissions/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: subId, curatorKey: curatorKey.trim() })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(`❌ Approval failed: ${body.error || res.statusText}`);
        return;
      }
      alert("✅ Approved and published to the Live Polar Science Ingestion Stream!");
      openModerationQueueModal();
    } catch (e) {
      alert("❌ Server unavailable. Approval requires the Python backend server.");
    }
  }

  // --- Ingestion Pipeline Modal (Part 13-17) ---
  async function openIngestionModal() {
    const modal = document.getElementById('ingestion-pipeline-modal');
    const container = document.getElementById('ingestion-updates-list');
    if (!modal || !container) return;

    let updates = [];
    try {
      const res = await fetch('/api/updates');
      if (res.ok) updates = await res.json();
      else {
        const fb = await fetch('data/updates.json');
        updates = await fb.json();
      }
    } catch (e) {
      try {
        const fb2 = await fetch('/data/updates.json');
        updates = await fb2.json();
      } catch (err) {}
    }

    container.innerHTML = updates.map(u => `
      <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:1rem;border-radius:8px;margin-bottom:0.75rem;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:0.4rem;margin-bottom:0.25rem;">
              <span class="verification-pill verified">🛡️ VERIFIED</span>
              <span style="font-size:0.75rem;color:#38bdf8;font-family:var(--font-mono);">${u.publicationDate}</span>
              <span style="font-size:0.75rem;color:#2dd4bf;font-weight:600;">🌍 ${u.region}</span>
            </div>
            <h4 style="font-size:1rem;color:#f8fafc;margin:0.2rem 0;">${u.title}</h4>
            <p style="font-size:0.8rem;color:#94a3b8;">Source: <strong>${u.sourceName}</strong> (${u.sourceOrganization})</p>
          </div>
          <a href="${u.originalUrl}" target="_blank" class="btn-media-source" style="padding:0.3rem 0.75rem;font-size:0.75rem;text-decoration:none;">Official Feed ↗</a>
        </div>
        <p style="font-size:0.85rem;color:#cbd5e1;margin-top:0.5rem;line-height:1.5;">${u.description}</p>
      </div>
    `).join('');

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeIngestionModal() {
    const modal = document.getElementById('ingestion-pipeline-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  return {
    init,
    switchLayer,
    startAmbientWind,
    openSubmitModal,
    closeSubmitModal,
    handleUserResourceSubmit,
    openReportModal,
    closeReportModal,
    handleReportSubmit,
    openModerationQueueModal,
    closeModerationQueueModal,
    approveSubmission,
    openIngestionModal,
    closeIngestionModal
  };
})();

// Auto-run when DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.CryoVerse.init();
});

