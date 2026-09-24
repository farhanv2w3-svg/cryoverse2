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

    if (lower.includes("himadri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'himadri' };
      reply = "📍 *Navigating map to **Himadri Station** in Ny-Ålesund, Svalbard (Arctic)!*\n\nHimadri was inaugurated on July 1, 2008. It serves as India's year-round scientific base in the Arctic, investigating Arctic amplification and its teleconnection with the Indian Monsoon.";
    } else if (lower.includes("bharati")) {
      action = { type: 'FLY_TO_STATION', stationId: 'bharati' };
      reply = "📍 *Navigating map to **Bharati Station** in Larsemann Hills, East Antarctica!*\n\nBharati is India's 3rd and most technologically advanced Antarctic base, commissioned in 2012 with 134 prefabricated shipping containers and an ISRO satellite ground station.";
    } else if (lower.includes("maitri")) {
      action = { type: 'FLY_TO_STATION', stationId: 'maitri' };
      reply = "📍 *Navigating map to **Maitri Station** in the Schirmacher Oasis!*\n\nOperating since 1989 beside Lake Priyadarshini, Maitri has served as the anchor for geomagnetism, ozone soundings, and human extreme physiology for over 35 years.";
    } else if (lower.includes("indarc")) {
      action = { type: 'FLY_TO_STATION', stationId: 'indarc' };
      reply = "📍 *Navigating map to **IndARC Moored Observatory** in Kongsfjorden!*\n\nIndARC was deployed in 2014 at a depth of 192 meters in the Arctic. It profiles Atlantic water intrusions continuously through the polar winter.";
    } else if (lower.includes("quiz") || lower.includes("student")) {
      action = { type: 'SWITCH_LAYER', layer: 'cryolearn' };
      reply = "🎓 *Switching to **CryoLearn** Layer!*\n\nCheck out the interactive Ice Core Depth Simulator, Polar Wildlife catalog, and take the Polar Science Quiz to earn Explorer Badges!";
    } else {
      reply = `❄️ Exploring polar science with you! India operates permanent scientific research facilities across Antarctica (Bharati, Maitri, Dakshin Gangotri), the Arctic (Himadri, IndARC, Gruvebadet), and the Himalayas (Himansh). Ask me about any station or topic!`;
    }

    appendBotMessage(reply, action);
    if (action) executeAction(action);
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
