/**
 * CryoVerse - CryoBot AI Polar Science Assistant
 * Manages conversational state, persona preferences, map coordination actions,
 * and intelligent multi-turn polar research Q&A.
 */

window.CryoBot = (function() {
  let drawerElement = null;
  let messagesContainer = null;
  let suggestionsContainer = null;
  let inputField = null;
  let currentPersona = 'general'; // 'student', 'teacher', 'researcher', 'general'
  let chatHistory = [];

  function init() {
    drawerElement = document.getElementById('cryobot-drawer');
    messagesContainer = document.getElementById('chat-messages-container');
    suggestionsContainer = document.getElementById('chat-suggestions-container');
    inputField = document.getElementById('chat-user-input');

    setupEventListeners();
    
    // Greet user after slight delay
    setTimeout(() => {
      sendBotInitialGreeting();
    }, 600);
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

    appendBotMessage(`Persona updated to **${persona.toUpperCase()}**! My responses, recommended stations, and map navigations are now customized for your perspective.`);
    
    // Update suggestion chips
    if (persona === 'student') {
      renderSuggestions([
        "How can an Indian student go to Antarctica?",
        "Take the Polar Science Quiz",
        "How do penguins survive -60°C?",
        "Fly to Bharati Station"
      ]);
    } else if (persona === 'teacher') {
      renderSuggestions([
        "Show Albedo Lab Experiment",
        "Class 9-12 Cryosphere Lesson Plan",
        "Sea Ice vs Land Ice classroom test",
        "Teach about IndARC in Kongsfjorden"
      ]);
    } else if (persona === 'researcher') {
      renderSuggestions([
        "How to apply for IAE Berth with NCPOR?",
        "Download Himadri Black Carbon Dataset",
        "Indian Antarctic Act 2022 summary",
        "Fly to IndARC Moored Observatory"
      ]);
    }
  }

  function sendBotInitialGreeting() {
    appendBotMessage(
      "❄️ **Namaste & Welcome to CryoVerse!** I am **CryoBot**, your interactive AI Polar Science Guide for India's Arctic, Antarctic, and Himalayan expeditions.\n\n" +
      "To give you the exact information you need, **what role best describes you?**\n\n" +
      "Select a role at the top or click a quick option below, or ask me to fly to any Indian station on the map!"
    );

    renderSuggestions([
      "I am a Student 🎓",
      "I am a Teacher 🍎",
      "I am a Researcher 🔬",
      "Fly to Himadri (Arctic)",
      "Fly to Bharati (Antarctica)",
      "What is IndARC?"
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
        
        // Execute map or layer actions
        if (data.action) {
          executeAction(data.action);
        }

        if (data.suggested_prompts && data.suggested_prompts.length > 0) {
          renderSuggestions(data.suggested_prompts);
        }
      } else {
        throw new Error('Server error');
      }
    } catch (err) {
      removeTypingIndicator(typingId);
      console.warn("Falling back to client-side response", err);
      handleClientFallback(text);
    }
  }

  function executeAction(action) {
    if (!action) return;
    if (action.type === 'FLY_TO_STATION' && window.CryoMap) {
      window.CryoMap.flyToStation(action.stationId, action.zoom);
    } else if (action.type === 'SWITCH_LAYER' && window.CryoVerse) {
      window.CryoVerse.switchLayer(action.layer);
    }
  }

  function handleClientFallback(text) {
    const lower = text.toLowerCase();
    let reply = "";
    let action = null;
    let suggestions = [];

    if (lower.includes("himadri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'himadri' };
      reply = "📍 *Navigating map to **Himadri Station** in Ny-Ålesund, Svalbard (79°N Arctic)!*\n\nHimadri was inaugurated on July 1, 2008. It serves as India's year-round scientific base in the Arctic, investigating aerosol optical depth, glacier mass balance, and Arctic teleconnections with the Indian Summer Monsoon.";
      suggestions = ["Show IndARC Moored Observatory", "Gruvebadet Atmospheric Lab", "Download Himadri Datasets"];
    } else if (lower.includes("bharati")) {
      action = { type: 'FLY_TO_STATION', stationId: 'bharati' };
      reply = "📍 *Navigating map to **Bharati Station** in Larsemann Hills, East Antarctica (69°S)!*\n\nBharati is India's 3rd and most technologically advanced Antarctic base, commissioned in 2012 with 134 prefabricated shipping containers, heat-recovery HVAC, and an ISRO satellite data reception station.";
      suggestions = ["Show Maitri-II Next-Gen Station", "What is the Madrid Protocol?", "Dakshin Gangotri History"];
    } else if (lower.includes("maitri 2") || lower.includes("maitri ii") || lower.includes("maitri-ii") || lower.includes("new maitri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'maitri_2' };
      reply = "📍 *Navigating map to **Maitri-II Next-Generation Antarctic Station** site!*\n\nMaitri-II is India's upcoming environmentally sustainable zero-emission station scheduled for commissioning by 2029-2030 in East Antarctica to replace the aging Maitri complex.";
      suggestions = ["Explore Current Maitri Station", "Read Indian Antarctic Act 2022", "Fly to Bharati"];
    } else if (lower.includes("maitri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'maitri' };
      reply = "📍 *Navigating map to **Maitri Station** in Schirmacher Oasis, Antarctica (70°S)!*\n\nOperating since 1989 beside Lake Priyadarshini, Maitri has served as India's anchor for geomagnetism, meteorology, ozone soundings, and extremophile biology for over 35 years.";
      suggestions = ["Show Bharati Station", "Maitri-II Plans", "Expedition History"];
    } else if (lower.includes("dakshin gangotri") || lower.includes("gangotri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'dakshin_gangotri' };
      reply = "🏛️ *Navigating map to **Dakshin Gangotri** Historic Site (HSM-44)!*\n\nDakshin Gangotri was built in 1983-84 on the ice shelf as India's first permanent Antarctic base. Submerged under ice in 1990, it is designated as a protected Antarctic Historic Site and Monument under the Antarctic Treaty System.";
      suggestions = ["Fly to Maitri Base", "Indian Expedition Timeline", "Polar Explorer Badges"];
    } else if (lower.includes("indarc") || lower.includes("mooring")) {
      action = { type: 'FLY_TO_STATION', stationId: 'indarc' };
      reply = "📍 *Navigating map to **IndARC Subsea Observatory** in Kongsfjorden (Arctic)!*\n\nIndARC was deployed in 2014 at a depth of 192 meters. It features a tethered array of thermistors, ocean current profilers (ADCP), and salinity sensors collecting year-round oceanographic data beneath Arctic fjord sea ice.";
      suggestions = ["Fly to Himadri Station", "Explore Arctic Datasets", "Ask about Kongsfjorden"];
    } else if (lower.includes("gruvebadet")) {
      action = { type: 'FLY_TO_STATION', stationId: 'gruvebadet' };
      reply = "📍 *Navigating map to **Gruvebadet Atmospheric Laboratory** (Svalbard)!*\n\nDedicated to high-precision atmospheric chemistry, sampling black carbon soot, marine aerosol precursors, and elemental carbon transport to polar snowpacks.";
      suggestions = ["Himadri Arctic Station", "Download Aerosol Data", "Explain Black Carbon"];
    } else if (lower.includes("himansh") || lower.includes("himalaya") || lower.includes("third pole") || lower.includes("spiti")) {
      action = { type: 'FLY_TO_STATION', stationId: 'himansh' };
      reply = "🏔️ *Navigating map to **Himansh High-Altitude Station** in Spiti Valley (4,080m)!*\n\nHimansh monitors Himalayan glaciers (the 'Third Pole'), tracking glacier thickness, discharge runoff, black carbon deposition, and flash-flood hazard early warning across the Chandra Basin.";
      suggestions = ["Glacier Mass Balance Data", "Third Pole Overview", "Fly to Arctic Himadri"];
    } else if (lower.includes("sagar kanya") || lower.includes("ship") || lower.includes("vessel")) {
      action = { type: 'FLY_TO_STATION', stationId: 'orv_sagar_kanya' };
      reply = "🚢 *Navigating map to **ORV Sagar Kanya** Flagship Research Vessel!*\n\nIndia's oceanographic research vessel operated by MoES/NCPOR, equipped for deep-sea coring, multi-beam bathymetry, CTD profiling, and Southern Ocean expeditions.";
      suggestions = ["View Indian Expeditions Archive", "NCPOR Research Berths", "Southern Ocean Studies"];
    } else if (lower.includes("arctic")) {
      action = { type: 'FLY_TO_STATION', stationId: 'himadri' };
      reply = "❄️ *Navigating map to **Svalbard in the High Arctic (79°N)**!*\n\nIndia operates year-round research at Himadri Station, IndARC underwater observatory, and Gruvebadet atmospheric facility in Ny-Ålesund, Norway.";
      suggestions = ["Fly to IndARC", "Gruvebadet Lab", "Arctic Amplification Info"];
    } else if (lower.includes("antarctic") || lower.includes("antarctica")) {
      action = { type: 'FLY_TO_STATION', stationId: 'bharati' };
      reply = "🐧 *Navigating map to **East Antarctica (70°S)**!*\n\nIndia operates Bharati in Larsemann Hills and Maitri in Schirmacher Oasis, alongside the upcoming zero-emission Maitri-II station and historic Dakshin Gangotri base.";
      suggestions = ["Fly to Maitri", "Maitri-II Specs", "Antarctic Expedition History"];
    } else if (lower.includes("quiz") || lower.includes("student") || lower.includes("badge") || lower.includes("career")) {
      action = { type: 'SWITCH_LAYER', layer: 'cryolearn' };
      reply = "🎓 *Switching to **CryoLearn** Layer!*\n\nExplore the interactive Ice Core Depth Simulator, Polar Wildlife catalog, Student Career Navigator, and take the Polar Science Quiz to earn Explorer Badges!";
      suggestions = ["Take Polar Science Quiz", "Ice Core Simulator", "Student Internships at NCPOR"];
    } else if (lower.includes("albedo") || lower.includes("teach") || lower.includes("lesson") || lower.includes("curriculum") || lower.includes("experiment")) {
      action = { type: 'SWITCH_LAYER', layer: 'cryoteach' };
      reply = "🍎 *Switching to **CryoTeach** Layer!*\n\nAccess the Interactive Planetary Albedo Simulator, CBSE/NCERT aligned STEM curriculum modules (Classes 6-12), and hands-on classroom lab experiment guides!";
      suggestions = ["Run Albedo Simulator", "Class 9-12 Modules", "Hands-on Lab Experiments"];
    } else if (lower.includes("dataset") || lower.includes("csv") || lower.includes("research") || lower.includes("npdc") || lower.includes("madrid")) {
      action = { type: 'SWITCH_LAYER', layer: 'cryoresearch' };
      reply = "🔬 *Switching to **CryoResearch** Layer!*\n\nQuery and export NPDC polar scientific datasets, inspect NCPOR expedition proposal application protocols, and review the Indian Antarctic Act 2022 & Madrid Protocol environmental regulations.";
      suggestions = ["Export Datasets as CSV", "NCPOR Proposal Guide", "Goa Ice Core Lab"];
    } else {
      reply = `❄️ **Namaste!** India operates world-class polar science outposts across Antarctica (**Bharati**, **Maitri**, **Dakshin Gangotri**), the Arctic (**Himadri**, **IndARC**, **Gruvebadet**), and the Himalayas (**Himansh**).\n\nAsk me about any station, dataset, lesson plan, or expedition, or click a quick suggestion below!`;
      suggestions = ["Fly to Himadri (Arctic)", "Fly to Bharati (Antarctica)", "Himansh (Himalayas)", "Explore CryoLearn"];
    }

    appendBotMessage(reply, action);
    if (action) executeAction(action);
    if (suggestions.length > 0) renderSuggestions(suggestions);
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
    
    // Simple markdown parsing for bold, headings, bullets, and italic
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
    ind.innerHTML = '❄️ CryoBot is analyzing telemetry and formulating response...';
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
