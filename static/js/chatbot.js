/**
 * CryoVerse - CryoBot AI Polar Science Assistant (Elevated & Intelligent)
 * Personalizes by Persona:
 * - General: Accessible language, key facts, reliable videos, simple visuals
 * - Student (CryoLearn): Conceptual explanations, simulators, STEM career guidance, quiz hints
 * - Teacher (CryoTeach): CBSE/NCERT curriculum alignment, classroom experiments, discussion prompts
 * - Researcher (CryoResearch): Peer-reviewed papers, DOIs, NetCDF schemas, NPDC data, treaty compliance
 * Dynamic Repository Retrieval:
 * - Real-time querying of verified research documents, media, stations, and live external updates
 * - Genuine citations with clickable links & map fly-to actions
 * - 100% resilient on both localhost (server.py) and static production (Cloudflare Pages)
 */

window.CryoBot = (function() {
  let drawerElement = null;
  let messagesContainer = null;
  let suggestionsContainer = null;
  let inputField = null;
  let currentPersona = 'general'; // 'student', 'teacher', 'researcher', 'general'
  let chatHistory = [];
  let cachedUpdates = [];

  async function init() {
    drawerElement = document.getElementById('cryobot-drawer');
    messagesContainer = document.getElementById('chat-messages-container');
    suggestionsContainer = document.getElementById('chat-suggestions-container');
    inputField = document.getElementById('chat-user-input');

    setupEventListeners();
    await loadLiveUpdates();

    // Greet user after slight delay
    setTimeout(() => {
      sendBotInitialGreeting();
    }, 600);
  }

  async function loadLiveUpdates() {
    try {
      const res = await fetch('/api/updates');
      if (res.ok) {
        cachedUpdates = await res.json();
      } else {
        throw new Error('API non-200');
      }
    } catch (e) {
      try {
        const fallback = await fetch('data/updates.json');
        cachedUpdates = await fallback.json();
      } catch (err) {
        try {
          const fallback2 = await fetch('/data/updates.json');
          cachedUpdates = await fallback2.json();
        } catch (err2) {
          cachedUpdates = [];
        }
      }
    }
  }

  function setupEventListeners() {
    const sendBtn = document.getElementById('chat-send-btn');
    if (sendBtn && inputField) {
      sendBtn.addEventListener('click', handleUserSubmit);
      inputField.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleUserSubmit();
      });
    }

    // Persona buttons
    document.querySelectorAll('.persona-pill-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        setPersona(e.target.dataset.persona);
      });
    });
  }

  function toggle() {
    if (!drawerElement) return;
    drawerElement.classList.toggle('open');
    if (drawerElement.classList.contains('open') && inputField) {
      inputField.focus();
    }
  }

  function open() {
    if (drawerElement) {
      drawerElement.classList.add('open');
      if (inputField) inputField.focus();
    }
  }

  function close() {
    if (drawerElement) drawerElement.classList.remove('open');
  }

  function setPersona(persona) {
    currentPersona = persona;
    document.querySelectorAll('.persona-pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.persona === persona);
    });

    const personaLabels = {
      'student': 'STUDENT / CRYOLEARN',
      'teacher': 'TEACHER / CRYOTEACH',
      'researcher': 'RESEARCHER / CRYORESEARCH',
      'general': 'GENERAL EXPLORER'
    };

    appendBotMessage(`Persona updated to **${personaLabels[persona] || persona.toUpperCase()}**! Responses, scientific depth, recommended papers, and suggestions are now customized for your perspective.`);
    
    // Update suggestion chips
    if (persona === 'student') {
      renderSuggestions([
        "How can an Indian student go to Antarctica?",
        "Take the Polar Science Quiz",
        "How do penguins survive -60°C?",
        "Show educational videos"
      ]);
    } else if (persona === 'teacher') {
      renderSuggestions([
        "Show Albedo Lab Experiment",
        "Class 9-12 Cryosphere Lesson Plan",
        "Explain Indian Antarctic Act 2022",
        "Classroom discussion questions"
      ]);
    } else if (persona === 'researcher') {
      renderSuggestions([
        "Give me research papers about Arctic climate",
        "What is the Indian Antarctic Act 2022?",
        "Show Antarctic Treaty documents",
        "Show latest polar research updates"
      ]);
    } else {
      renderSuggestions([
        "What is the latest polar research update?",
        "Take me to Himadri Station in the Arctic",
        "Show Bharati past vs future research",
        "What is the IndARC moored observatory?"
      ]);
    }
  }

  function sendBotInitialGreeting() {
    appendBotMessage(
      "❄️ **Namaste & Welcome to CryoVerse!** I am **CryoBot**, your interactive AI Polar Science Guide for India's Arctic, Antarctic, and Himalayan expeditions.\n\n" +
      "I am connected to the **CryoVerse Research Repository**, **Media Gateway**, and the site's polar news feed.\n\n" +
      "Select your role above or ask me about:\n" +
      "- **Current polar research papers & legislation**\n" +
      "- **Satellite imagery & illustrative telemetry demos**\n" +
      "- **Classroom lesson plans & albedo labs**\n" +
      "- **Latest NCPOR & MoES science updates**"
    );

    renderSuggestions([
      "What is the latest polar research update?",
      "Give me research papers about Arctic climate",
      "I am a Student 🎓",
      "I am a Teacher 🍎",
      "I am a Researcher 🔬",
      "Fly to Himadri (Arctic)"
    ]);
  }

  async function handleUserSubmit() {
    if (!inputField) return;
    const text = inputField.value.trim();
    if (!text) return;

    inputField.value = '';
    appendUserMessage(text);
    chatHistory.push({ role: 'user', content: text });

    // Show typing indicator
    const typingId = showTypingIndicator();

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          persona: currentPersona,
          history: chatHistory.slice(-6)
        })
      });

      removeTypingIndicator(typingId);

      if (response.ok) {
        const data = await response.json();
        chatHistory.push({ role: 'assistant', content: data.reply });
        
        appendBotMessage(data.reply, data.action);
        
        if (data.action) {
          executeAction(data.action);
        }

        if (data.suggested_prompts && data.suggested_prompts.length > 0) {
          renderSuggestions(data.suggested_prompts);
        }
      } else {
        throw new Error('Server non-200');
      }
    } catch (err) {
      removeTypingIndicator(typingId);
      // Perform client-side intelligent retrieval
      handleClientIntelligentRetrieval(text);
    }
  }

  function executeAction(action) {
    if (!action) return;
    if (action.type === 'FLY_TO_STATION' && window.CryoMap) {
      window.CryoMap.flyToStation(action.stationId, action.zoom);
    } else if (action.type === 'SWITCH_LAYER' && window.CryoVerse) {
      window.CryoVerse.switchLayer(action.layer);
    } else if (action.type === 'OPEN_DOCUMENT' && window.CryoDocuments) {
      window.CryoDocuments.openDocumentModal(action.documentId);
    } else if (action.type === 'OPEN_MEDIA' && window.CryoMedia) {
      window.CryoMedia.openVideoModal(action.mediaId);
    }
  }

  // --- Dynamic Client-Side Retrieval Engine ---
  function handleClientIntelligentRetrieval(text) {
    const lower = text.toLowerCase();
    let reply = "";
    let action = null;
    let suggestions = [];

    const docs = (window.CryoDocuments?.getDocumentsList && window.CryoDocuments.getDocumentsList()) || [];
    const media = (window.CryoMedia?.getMediaItems && window.CryoMedia.getMediaItems()) || [];
    const updates = cachedUpdates || [];

    // 1. Check for Latest Updates Query
    if (lower.includes("latest") || lower.includes("recent update") || lower.includes("news") || lower.includes("ingestion")) {
      if (updates.length > 0) {
        reply = `🛰️ **Latest Verified Polar Science Updates (NCPOR / MoES Ingestion Stream):**\n\n`;
        updates.slice(0, 3).forEach((u, i) => {
          reply += `${i+1}. **${u.title}**\n` +
                   `   - 🏛️ *Source:* ${u.sourceName} (${u.publicationDate})\n` +
                   `   - 📍 *Realm:* ${u.region} | *Topic:* ${u.topic}\n` +
                   `   - 📝 ${u.description}\n\n`;
        });
        reply += `💡 *All updates have passed domain allowlisting, polar relevance, and deduplication verification.*`;
        suggestions = ["Show recent Indian polar research", "Give me research papers about Arctic climate", "Fly to Himadri (Arctic)"];
      } else {
        reply = `🛰️ India runs annual Indian Antarctic Expeditions to Maitri and Bharati, while year-round atmospheric monitoring continues at Himadri Station in Ny-Ålesund, Svalbard. Expedition numbers change each season, so check NCPOR for the current one.`;
        suggestions = ["Explore Indian Antarctic Act 2022", "Himadri Arctic Station", "IndARC Moored Observatory"];
      }
    }
    // 2. Check for Research Papers / Documents Query
    else if (lower.includes("paper") || lower.includes("research paper") || lower.includes("arctic climate") || lower.includes("document") || lower.includes("legislation") || lower.includes("act") || lower.includes("monsoon")) {
      const matchedDocs = docs.filter(d => {
        const inTitle = d.title.toLowerCase().includes(lower) || lower.split(' ').some(w => w.length > 4 && d.title.toLowerCase().includes(w));
        const inTopic = (d.topic && d.topic.toLowerCase().includes(lower)) || (d.key_topics && d.key_topics.some(t => lower.includes(t.toLowerCase())));
        const inDesc = d.description && d.description.toLowerCase().includes(lower);
        return inTitle || inTopic || inDesc;
      });

      const selected = matchedDocs.length > 0 ? matchedDocs : docs.slice(0, 3);
      action = { type: 'SWITCH_LAYER', layer: 'documents' };

      reply = `🔬 **Polar Research Documents (${selected.length} Selected):**\n\n`;
      selected.slice(0, 3).forEach((d, i) => {
        reply += `📄 **${d.title}**\n` +
                 `   - 🏛️ *Source:* ${d.sourceOrganization || d.source} (${d.year || d.publicationDate})\n` +
                 `   - 🔖 *Reference:* ${d.doi_or_id || 'CryoVerse document collection'}\n` +
                 `   - 👥 *Audience:* ${(d.audience || []).join(', ')}\n` +
                 `   - 📖 *Summary:* ${d.abstract ? d.abstract.slice(0, 160) + '...' : d.description}\n\n`;
      });
      reply += `📥 *You can open the original source PDFs in the Research Repository layer.*`;
      suggestions = ["Indian Antarctic Act 2022", "Antarctic Treaty documents", "Show treaty documents", "Show Albedo Experiment"];
    }
    // 3. Check for Video / Media Query
    else if (lower.includes("video") || lower.includes("watch") || lower.includes("documentary") || lower.includes("photo") || lower.includes("satellite") || lower.includes("media")) {
      const matchedMedia = media.filter(m => {
        return m.title.toLowerCase().includes(lower) || (m.tags && m.tags.some(t => lower.includes(t.toLowerCase())));
      });
      const selected = matchedMedia.length > 0 ? matchedMedia : media.filter(m => m.category === 'Videos').slice(0, 3);
      action = { type: 'SWITCH_LAYER', layer: 'media' };

      reply = `🎬 **Verified Polar Media & Documentaries:**\n\n`;
      selected.slice(0, 3).forEach((m, i) => {
        reply += `▶ **${m.title}** (${m.duration || 'Video'})\n` +
                 `   - 🏛️ *Channel / Source:* ${m.sourceOrganization || m.source}\n` +
                 `   - 🌍 *Realm:* ${m.region} | *Verified Status:* 🛡️ ${m.verificationStatus}\n` +
                 `   - 📝 ${m.description.slice(0, 130)}...\n\n`;
      });
      reply += `▶ *Click any card in the Media Gallery to stream with responsive embedding or watch on YouTube.*`;
      suggestions = ["Watch Maitri & Bharati Odyssey", "Watch Himadri Arctic Video", "Inspect Satellite Radar"];
    }
    // 4. Station keyword queries
    else if (lower.includes("himadri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'himadri' };
      reply = formatStationResponse('himadri', 'Himadri Station in Ny-Ålesund, Svalbard (79°N Arctic)', currentPersona);
      suggestions = ["Show IndARC Moored Observatory", "Gruvebadet Atmospheric Lab", "Download Himadri Datasets", "Arctic Amplification Paper"];
    } else if (lower.includes("bharati")) {
      action = { type: 'FLY_TO_STATION', stationId: 'bharati' };
      reply = formatStationResponse('bharati', 'Bharati Research Station in Larsemann Hills, East Antarctica (69°S)', currentPersona);
      suggestions = ["Show Maitri-II Next-Gen Station", "What is the Madrid Protocol?", "Dakshin Gangotri History", "Watch Bharati Station Video"];
    } else if (lower.includes("maitri 2") || lower.includes("maitri ii") || lower.includes("maitri-ii") || lower.includes("new maitri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'maitri_2' };
      reply = formatStationResponse('maitri_2', 'Maitri-II Next-Generation Antarctic Station', currentPersona);
      suggestions = ["Explore Current Maitri Station", "Read Indian Antarctic Act 2022", "Fly to Bharati"];
    } else if (lower.includes("maitri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'maitri' };
      reply = formatStationResponse('maitri', 'Maitri Station in Schirmacher Oasis, Antarctica (70°S)', currentPersona);
      suggestions = ["Show Bharati Station", "Maitri-II Plans", "Expedition History", "Watch Maitri Video"];
    } else if (lower.includes("dakshin gangotri") || lower.includes("gangotri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'dakshin_gangotri' };
      reply = formatStationResponse('dakshin_gangotri', 'Dakshin Gangotri Historic Site (HSM-44)', currentPersona);
      suggestions = ["Fly to Maitri Base", "Indian Expedition Timeline", "Polar Explorer Badges"];
    } else if (lower.includes("indarc") || lower.includes("mooring")) {
      action = { type: 'FLY_TO_STATION', stationId: 'indarc' };
      reply = formatStationResponse('indarc', 'IndARC Subsea Observatory in Kongsfjorden (192m depth)', currentPersona);
      suggestions = ["Fly to Himadri Station", "Explore Arctic Datasets", "Ask about Kongsfjorden", "IndARC Data Dictionary"];
    } else if (lower.includes("himansh") || lower.includes("himalaya") || lower.includes("third pole") || lower.includes("spiti")) {
      action = { type: 'FLY_TO_STATION', stationId: 'himansh' };
      reply = formatStationResponse('himansh', 'Himansh High-Altitude Station in Spiti Valley (4,080m)', currentPersona);
      suggestions = ["Glacier Mass Balance Data", "Chhota Shigri Paper", "Third Pole Overview", "Fly to Arctic Himadri"];
    } else if (lower.includes("quiz") || lower.includes("badge") || lower.includes("student")) {
      action = { type: 'SWITCH_LAYER', layer: 'cryolearn' };
      reply = `🎓 *Switching to **CryoLearn** Layer!*\n\nExplore the interactive Ice Core Depth Simulator, Polar Wildlife catalog, Student Career Navigator, and take the Polar Science Quiz to earn Explorer Badges!`;
      suggestions = ["Take Polar Science Quiz", "Ice Core Simulator", "Student Internships at NCPOR"];
    } else if (lower.includes("albedo") || lower.includes("teach") || lower.includes("lesson") || lower.includes("experiment")) {
      action = { type: 'SWITCH_LAYER', layer: 'cryoteach' };
      reply = `🍎 *Switching to **CryoTeach** Layer!*\n\nAccess the Interactive Planetary Albedo Simulator, CBSE/NCERT aligned STEM curriculum modules (Classes 6-12), and hands-on classroom lab experiment guides!`;
      suggestions = ["Run Albedo Simulator", "Class 9-12 Modules", "Hands-on Lab Experiments"];
    } else if (lower.includes("dataset") || lower.includes("csv") || lower.includes("npdc")) {
      action = { type: 'SWITCH_LAYER', layer: 'cryoresearch' };
      reply = `🔬 *Switching to **CryoResearch** Layer!*\n\nQuery and export NPDC polar scientific datasets, inspect NCPOR expedition proposal application protocols, and review the Indian Antarctic Act 2022 & Madrid Protocol environmental regulations.`;
      suggestions = ["Export Datasets as CSV", "NCPOR Proposal Guide", "Goa Ice Core Lab"];
    } else {
      reply = `❄️ **Namaste!** I am **CryoBot**, your interactive AI Polar Science Guide.\n\n` +
              `India operates premier polar science installations across:\n` +
              `- **Antarctica (South Pole Realm):** Bharati, Maitri, upcoming Maitri-II, and historic Dakshin Gangotri.\n` +
              `- **Arctic (North Pole Realm):** Himadri Station, IndARC subsea moored observatory, and Gruvebadet atmospheric lab.\n` +
              `- **Himalayas (The Third Pole):** Himansh high-altitude observatory at 4,080m in Lahaul-Spiti.\n\n` +
              `What would you like to explore?`;
      suggestions = [
        "What is the latest polar research update?",
        "Give me research papers about Arctic climate",
        "Fly to Himadri (Arctic)",
        "Fly to Bharati (Antarctica)",
        "Show Albedo Lab Experiment"
      ];
    }

    appendBotMessage(reply, action);
    if (action) executeAction(action);
    if (suggestions.length > 0) renderSuggestions(suggestions);
  }

  function formatStationResponse(stationId, stationName, persona) {
    const baseText = `📍 *Navigating map to **${stationName}**!*\n\n`;

    if (persona === 'student') {
      return baseText +
        `### 🧊 Student Explorer Guide\n` +
        `This station investigates how ice sheets and ocean currents regulate planetary temperature. Indian scientists live and work here in sub-zero blizzards.\n\n` +
        `💡 *Try testing the interactive Ice Core Simulator in CryoLearn to discover trapped greenhouse gases!*`;
    } else if (persona === 'teacher') {
      return baseText +
        `### 🍎 CryoTeach Pedagogical Summary\n` +
        `**Curriculum Connection:** Aligns with secondary school physics (thermodynamics, radiation balance) and biology (extremophiles, polar food webs).\n\n` +
        `📋 *Check the CryoTeach module for classroom demonstration ideas and student activity sheets!*`;
    } else if (persona === 'researcher') {
      return baseText +
        `### 🔬 Scientific Facility Briefing\n` +
        `Published station research covers aerosol optical thickness, total ozone column, broadband UV, and geomagnetic pulsations. The telemetry panel on the map is a simulated teaching example, not a live feed.\n\n` +
        `📊 *Check the CryoResearch tab for illustrative dataset examples and simulated CSV samples.*`;
    } else {
      return baseText +
        `Operating under the National Centre for Polar and Ocean Research (NCPOR), Ministry of Earth Sciences, Govt. of India.\n\n` +
        `Investigating ice core paleoclimatology, polar atmospheric teleconnections, and marine ecosystems.`;
    }
  }

  function appendUserMessage(text) {
    if (!messagesContainer) return;
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble user';
    bubble.textContent = text;
    messagesContainer.appendChild(bubble);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function appendBotMessage(markdownText, action = null) {
    if (!messagesContainer) return;
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble bot';
    
    // Markdown parser for bold, headings, bullets, links, and italic
    let html = markdownText
      .replace(/### (.*?)\n/g, '<h3>$1</h3>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n- (.*?)(?=\n|$)/g, '<li>$1</li>')
      .replace(/\n\n/g, '<br><br>');

    if (html.includes('<li>')) {
      html = html.replace(/(<li>.*?<\/li>)/gs, '<ul>$1</ul>');
    }

    bubble.innerHTML = html;

    // Add map fly button if action present
    if (action && action.type === 'FLY_TO_STATION') {
      const actionBtn = document.createElement('div');
      actionBtn.className = 'map-action-tag';
      actionBtn.innerHTML = `📍 Center Map on ${action.name || action.stationId}`;
      actionBtn.onclick = () => executeAction(action);
      bubble.appendChild(actionBtn);
    } else if (action && action.type === 'SWITCH_LAYER') {
      const layerBtn = document.createElement('div');
      layerBtn.className = 'map-action-tag';
      layerBtn.innerHTML = `🚀 Open ${action.layer.toUpperCase()} Layer`;
      layerBtn.onclick = () => executeAction(action);
      bubble.appendChild(layerBtn);
    }

    messagesContainer.appendChild(bubble);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function renderSuggestions(prompts) {
    if (!suggestionsContainer) return;
    suggestionsContainer.innerHTML = '';
    prompts.forEach(p => {
      const chip = document.createElement('button');
      chip.className = 'suggestion-chip';
      chip.textContent = p;
      chip.onclick = () => {
        if (inputField) {
          inputField.value = p;
          handleUserSubmit();
        }
      };
      suggestionsContainer.appendChild(chip);
    });
  }

  function showTypingIndicator() {
    const id = 'typing-' + Date.now();
    const ind = document.createElement('div');
    ind.id = id;
    ind.className = 'chat-bubble bot';
    ind.style.fontStyle = 'italic';
    ind.style.color = '#94a3b8';
    ind.innerHTML = '❄️ CryoBot is querying verified polar repository and formulating response...';
    messagesContainer.appendChild(ind);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    return id;
  }

  function removeTypingIndicator(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function askAboutStation(stationName) {
    open();
    if (inputField) {
      inputField.value = `Tell me all about past, present, and future research at ${stationName}`;
      handleUserSubmit();
    }
  }

  return {
    init,
    toggle,
    open,
    close,
    setPersona,
    askAboutStation
  };
})();
