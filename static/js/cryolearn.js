/**
 * CryoVerse - CryoLearn Module (Layer 1: For Students)
 * Features:
 * - Interactive Ice Core Paleoclimate Machine (0 to 3,200m depth / 800,000 years BP)
 * - Gamified Polar Science Quiz with Badge Shelf & Confetti
 * - Day in the Life of a Polar Scientist
 * - Polar Wildlife & Extremophile Biology Showcase
 * - Indian Student Career Navigator (NCPOR & MoES)
 */

window.CryoLearn = (function() {
  let quizData = [];
  let currentQuizIndex = 0;
  let quizScore = 0;
  let userBadges = new Set(['novice']);

  const ICE_CORE_STAGES = [
    { depthMax: 50, ageYears: "Illustrative: Recent (0 - 150 yrs)", co2: 424, tempAnomaly: "+1.3°C", era: "Anthropocene", note: "Modern industrial era; atmospheric CO2 has spiked to unprecedented peaks (424 ppm)." },
    { depthMax: 200, ageYears: "Illustrative: 1,000 yrs BP", co2: 280, tempAnomaly: "+0.1°C", era: "Medieval Climate Anomaly", note: "Pre-industrial baseline; atmospheric carbon was balanced around 280 ppm." },
    { depthMax: 600, ageYears: "Illustrative: 12,000 yrs BP", co2: 260, tempAnomaly: "-2.5°C", era: "End of Last Glacial Period (Younger Dryas)", note: "Transition out of the last Ice Age; glaciers began extensive global retreat." },
    { depthMax: 1200, ageYears: "Illustrative: 21,000 yrs BP", co2: 190, tempAnomaly: "-6.2°C", era: "Last Glacial Maximum (LGM)", note: "Massive ice sheets covered North America and Eurasia. Sea levels were 125 meters lower!" },
    { depthMax: 2000, ageYears: "Illustrative: 125,000 yrs BP", co2: 290, tempAnomaly: "+2.0°C", era: "Eemian Interglacial", note: "Warm period before the last ice age; sea levels were 6-9 meters higher than today." },
    { depthMax: 3200, ageYears: "Illustrative: 800,000 yrs BP", co2: 185, tempAnomaly: "-7.5°C", era: "Mid-Pleistocene Glacial Epoch", note: "Deepest Antarctic ice records drilled at EPICA Dome C; shows repeating 100,000-year Milankovitch cycles." }
  ];

  async function init() {
    setupIceCoreSimulator();
    await loadCurriculumQuiz();
    renderQuizQuestion();
    renderWildlifeCatalog();
  }

  function setupIceCoreSimulator() {
    const slider = document.getElementById('ice-depth-slider');
    if (!slider) return;

    slider.addEventListener('input', (e) => {
      const depth = parseInt(e.target.value, 10);
      updateIceCoreDisplay(depth);
    });

    updateIceCoreDisplay(10);
  }

  function updateIceCoreDisplay(depth) {
    const depthValEl = document.getElementById('ice-depth-val');
    const ageValEl = document.getElementById('ice-age-val');
    const co2ValEl = document.getElementById('ice-co2-val');
    const tempValEl = document.getElementById('ice-temp-val');
    const eraValEl = document.getElementById('ice-era-val');
    const noteValEl = document.getElementById('ice-note-val');
    const cylinderVisual = document.getElementById('ice-cylinder-visual');

    if (!depthValEl) return;

    depthValEl.textContent = `${depth} meters`;

    // Find stage
    const stage = ICE_CORE_STAGES.find(s => depth <= s.depthMax) || ICE_CORE_STAGES[ICE_CORE_STAGES.length - 1];

    ageValEl.textContent = stage.ageYears;
    co2ValEl.textContent = `${stage.co2} ppm`;
    tempValEl.textContent = stage.tempAnomaly;
    eraValEl.textContent = stage.era;
    noteValEl.textContent = stage.note;

    // Visual color shift from fresh white-blue to deep dense compacted dark cyan
    const pct = depth / 3200;
    const r = Math.round(186 - pct * 180);
    const g = Math.round(230 - pct * 130);
    const b = Math.round(253 - pct * 100);
    cylinderVisual.style.background = `linear-gradient(90deg, rgb(${r},${g},${b}), #0284c7)`;
    cylinderVisual.innerHTML = `<span>🫧 Trapped Ancient Air Bubbles (${stage.co2} ppm CO₂)</span>`;
  }

  async function loadCurriculumQuiz() {
    try {
      const res = await fetch('/api/stations'); // Just test server
      const currRes = await fetch('/data/curriculum.json');
      const data = await currRes.json();
      quizData = data.quizzes || [];
    } catch (e) {
      console.warn("Using fallback quiz data", e);
      quizData = [
        {
          question: "What was the name of India's very first scientific research station erected in Antarctica in 1983?",
          options: ["Bharati", "Maitri", "Dakshin Gangotri", "Himadri"],
          answer: 2,
          explanation: "Dakshin Gangotri was constructed in 1983-84 during the 3rd Indian Antarctic Expedition led by Dr. Harsh K. Gupta."
        },
        {
          question: "Where is India's dedicated Arctic research station, 'Himadri', located?",
          options: ["Nuuk, Greenland", "Ny-Ålesund, Svalbard (Norway)", "Reykjavik, Iceland", "Murmansk, Russia"],
          answer: 1,
          explanation: "Himadri was inaugurated on July 1, 2008 in Ny-Ålesund, Svalbard, Norway."
        },
        {
          question: "What is 'IndARC', deployed by India in Kongsfjorden in 2014?",
          options: ["A polar satellite", "An underwater moored multi-sensor observatory", "An ice-breaking research ship", "A high-altitude drone"],
          answer: 1,
          explanation: "IndARC is India's first multi-sensor underwater moored observatory, tethered at 192 meters depth in Kongsfjorden."
        },
        {
          question: "Which high-altitude Himalayan research station at 4,080m monitors the Third Pole?",
          options: ["Himansh", "Maitri-II", "Bharati", "Gruvebadet"],
          answer: 0,
          explanation: "Himansh is located at Sutri Dhaka in the Chandra Basin, Spiti Valley, Himachal Pradesh."
        }
      ];
    }
  }

  function renderQuizQuestion() {
    const container = document.getElementById('quiz-question-box');
    if (!container || quizData.length === 0) return;

    if (currentQuizIndex >= quizData.length) {
      renderQuizCompletion();
      return;
    }

    const q = quizData[currentQuizIndex];
    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:#94a3b8;margin-bottom:0.75rem;">
        <span>Question ${currentQuizIndex + 1} of ${quizData.length}</span>
        <span>Score: ${quizScore} / ${quizData.length}</span>
      </div>

      <h3 style="font-size:1.05rem;color:#f8fafc;margin-bottom:1rem;line-height:1.4;">${q.question}</h3>

      <div style="display:flex;flex-direction:column;gap:0.6rem;">
        ${q.options.map((opt, i) => `
          <button class="quiz-option-btn" onclick="window.CryoLearn.selectQuizAnswer(${i})">${opt}</button>
        `).join('')}
      </div>

      <div id="quiz-feedback" style="margin-top:1rem;display:none;"></div>
    `;
  }

  function selectQuizAnswer(selectedIndex) {
    const q = quizData[currentQuizIndex];
    const feedbackEl = document.getElementById('quiz-feedback');
    const buttons = document.querySelectorAll('.quiz-option-btn');

    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === q.answer) {
        btn.classList.add('correct');
      } else if (idx === selectedIndex) {
        btn.classList.add('incorrect');
      }
    });

    const isCorrect = (selectedIndex === q.answer);
    if (isCorrect) {
      quizScore++;
      unlockBadge('scout');
    }

    feedbackEl.style.display = 'block';
    feedbackEl.innerHTML = `
      <div style="background:${isCorrect ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)'};border:1px solid ${isCorrect ? '#10b981' : '#f43f5e'};padding:0.75rem;border-radius:8px;font-size:0.85rem;">
        <strong>${isCorrect ? '✅ Excellent!' : '❌ Not quite!'}</strong> ${q.explanation}
      </div>
      <button onclick="window.CryoLearn.nextQuestion()" style="margin-top:0.75rem;background:#22d3ee;color:#030712;border:none;padding:0.6rem 1.25rem;border-radius:6px;font-weight:700;cursor:pointer;">Next Question ➔</button>
    `;
  }

  function nextQuestion() {
    currentQuizIndex++;
    renderQuizQuestion();
  }

  function renderQuizCompletion() {
    const container = document.getElementById('quiz-question-box');
    unlockBadge('glaciologist');

    container.innerHTML = `
      <div style="text-align:center;padding:1.5rem 1rem;">
        <div style="font-size:3rem;margin-bottom:0.5rem;">🎉</div>
        <h3 style="font-size:1.4rem;color:#38bdf8;margin-bottom:0.5rem;">Quiz Completed!</h3>
        <p style="font-size:1rem;color:#f8fafc;margin-bottom:1rem;">Your Final Score: <strong>${quizScore} out of ${quizData.length}</strong></p>
        <p style="font-size:0.85rem;color:#94a3b8;margin-bottom:1.5rem;">You have earned the <strong>Master Glaciologist Badge</strong> for demonstrating polar science mastery!</p>
        <button onclick="window.CryoLearn.restartQuiz()" style="background:linear-gradient(90deg,#22d3ee,#38bdf8);color:#030712;border:none;padding:0.6rem 1.2rem;border-radius:6px;font-weight:700;cursor:pointer;">Retry Quiz 🔄</button>
      </div>
    `;

    triggerConfetti();
  }

  function restartQuiz() {
    currentQuizIndex = 0;
    quizScore = 0;
    renderQuizQuestion();
  }

  function unlockBadge(badgeKey) {
    userBadges.add(badgeKey);
    const badgeEl = document.getElementById(`badge-${badgeKey}`);
    if (badgeEl) {
      badgeEl.classList.add('unlocked');
    }
  }

  function triggerConfetti() {
    if (typeof confetti === 'function') {
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.7 } });
    }
  }

  function renderWildlifeCatalog() {
    const container = document.getElementById('wildlife-grid');
    if (!container) return;

    const animals = [
      {
        name: "Emperor Penguin (Aptenodytes forsteri)",
        realm: "Antarctica",
        icon: "🐧",
        adaptation: "Dense double-layer plumage, fat blubber layer, huddling in circles of thousands to survive -60°C and 200 km/h blizzards.",
        status: "Near Threatened"
      },
      {
        name: "Arctic Tern (Sterna paradisaea)",
        realm: "Arctic & Antarctic",
        icon: "🕊️",
        adaptation: "Undertakes the longest migration of any animal on Earth (71,000 km every year), flying from the high Arctic to Antarctica to experience two summers per year!",
        status: "Least Concern"
      },
      {
        name: "Antarctic Krill (Euphausia superba)",
        realm: "Southern Ocean",
        icon: "🦐",
        adaptation: "Keystone species of the polar ecosystem. Feeds on under-ice algae during winter and sustains whales, seals, and penguins.",
        status: "Abundant"
      },
      {
        name: "Planococcus antarcticus (Extremophile Bacteria)",
        realm: "McMurdo Sound (type locality)",
        icon: "🔬",
        adaptation: "A cold-adapted bacterium described from Antarctic coastal seawater near McMurdo Sound and studied for its cold-active enzymes. The similar species Planococcus maitriensis was described from the Schirmacher Oasis near Maitri.",
        status: "Scientific Specimen"
      }
    ];

    container.innerHTML = animals.map(a => `
      <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:1rem;border-radius:10px;">
        <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.5rem;">
          <span style="font-size:1.8rem;">${a.icon}</span>
          <div>
            <h4 style="font-size:0.95rem;color:#f8fafc;">${a.name}</h4>
            <span style="font-size:0.7rem;color:#38bdf8;text-transform:uppercase;font-weight:700;">${a.realm}</span>
          </div>
        </div>
        <p style="font-size:0.8rem;color:#cbd5e1;line-height:1.5;">${a.adaptation}</p>
      </div>
    `).join('');
  }

  return {
    init,
    selectQuizAnswer,
    nextQuestion,
    restartQuiz
  };
})();
