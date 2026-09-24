/**
 * CryoVerse - CryoTeach Module (Layer 2: For Teachers & Educators)
 * Features:
 * - Interactive Albedo Effect & Positive Climate Feedback Simulator
 * - Curriculum-aligned lesson modules (Middle School, High School, College)
 * - Step-by-step hands-on classroom lab experiments
 * - Downloadable presentation notes & student worksheets
 */

window.CryoTeach = (function() {
  let curriculumData = null;

  async function init() {
    setupAlbedoSimulator();
    await loadCurriculum();
    renderCurriculumTabs('high-school');
    renderExperimentsList();
  }

  function setupAlbedoSimulator() {
    const slider = document.getElementById('albedo-ice-slider');
    if (!slider) return;

    slider.addEventListener('input', (e) => {
      const iceCoverPct = parseInt(e.target.value, 10);
      updateAlbedoDisplay(iceCoverPct);
    });

    updateAlbedoDisplay(65);
  }

  function updateAlbedoDisplay(iceCoverPct) {
    const iceCoverEl = document.getElementById('albedo-ice-val');
    const albedoValEl = document.getElementById('albedo-score-val');
    const solarAbsorbedEl = document.getElementById('albedo-solar-val');
    const tempImpactEl = document.getElementById('albedo-temp-impact');
    const iceSide = document.getElementById('albedo-ice-side');
    const oceanSide = document.getElementById('albedo-ocean-side');
    const feedbackNoteEl = document.getElementById('albedo-feedback-note');

    if (!iceCoverEl) return;

    const oceanCoverPct = 100 - iceCoverPct;
    iceCoverEl.textContent = `${iceCoverPct}%`;

    // Visual bar update
    iceSide.style.width = `${iceCoverPct}%`;
    iceSide.textContent = iceCoverPct > 15 ? `Ice/Snow ${iceCoverPct}%` : '';
    oceanSide.style.width = `${oceanCoverPct}%`;
    oceanSide.textContent = oceanCoverPct > 15 ? `Open Ocean ${oceanCoverPct}%` : '';

    // Physics calculations
    // Fresh ice/snow albedo ~ 0.85; open ocean albedo ~ 0.06
    const avgAlbedo = ((iceCoverPct * 0.85) + (oceanCoverPct * 0.06)) / 100;
    // Avg incoming solar flux ~ 340 W/m2
    const absorbedFlux = Math.round(340 * (1 - avgAlbedo));
    // Equilibrium temp deviation relative to modern baseline (~240 W/m2 absorbed)
    const tempDev = ((absorbedFlux - 240) / 3.4).toFixed(1);

    albedoValEl.textContent = avgAlbedo.toFixed(2);
    solarAbsorbedEl.textContent = `${absorbedFlux} W/m²`;
    tempImpactEl.textContent = `${tempDev > 0 ? '+' : ''}${tempDev} °C`;

    if (iceCoverPct < 30) {
      feedbackNoteEl.innerHTML = `<span style="color:#f43f5e;font-weight:700;">⚠️ Extreme Planetary Warming Triggered!</span> Dark open ocean absorbs massive amounts of heat (${absorbedFlux} W/m²), preventing sea-ice recovery. This runaway positive feedback destabilizes polar jet streams and intensifies droughts and floods over India.`;
    } else if (iceCoverPct > 80) {
      feedbackNoteEl.innerHTML = `<span style="color:#38bdf8;font-weight:700;">❄️ High Albedo Reflection (Glacial State):</span> High ice reflectivity bounces most solar energy back to space, reinforcing cold conditions.`;
    } else {
      feedbackNoteEl.innerHTML = `<span style="color:#34d399;font-weight:700;">⚖️ Dynamic Balance:</span> Moderate ice coverage maintains stable atmospheric temperature gradients and typical monsoon circulations.`;
    }
  }

  async function loadCurriculum() {
    try {
      const res = await fetch('/data/curriculum.json');
      curriculumData = await res.json();
    } catch (e) {
      console.warn("Could not load curriculum.json", e);
    }
  }

  function renderCurriculumTabs(levelId) {
    const container = document.getElementById('curriculum-modules-container');
    if (!container || !curriculumData) return;

    // Toggle button active class
    document.querySelectorAll('.curr-level-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.level === levelId);
    });

    const level = curriculumData.curriculum_levels.find(l => l.id === levelId);
    if (!level) return;

    container.innerHTML = `
      <div style="margin-bottom:1rem;background:rgba(52,211,153,0.1);border:1px solid rgba(52,211,153,0.25);padding:0.75rem 1rem;border-radius:8px;">
        <h4 style="color:#34d399;font-size:0.95rem;">${level.grade}</h4>
        <p style="font-size:0.8rem;color:#cbd5e1;">Theme: <strong>${level.theme}</strong></p>
      </div>

      <div style="display:flex;flex-direction:column;gap:1rem;">
        ${level.modules.map(mod => `
          <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:1.25rem;border-radius:10px;">
            <h4 style="color:#f8fafc;font-size:1rem;margin-bottom:0.5rem;">📖 ${mod.title}</h4>
            
            <div style="margin-bottom:0.6rem;">
              <span style="font-size:0.75rem;color:#38bdf8;font-weight:700;text-transform:uppercase;">Core Learning Objectives:</span>
              <ul style="margin-left:1.25rem;font-size:0.825rem;color:#94a3b8;margin-top:0.25rem;">
                ${mod.learning_goals.map(g => `<li>${g}</li>`).join('')}
              </ul>
            </div>

            <div style="margin-bottom:0.6rem;">
              <span style="font-size:0.75rem;color:#34d399;font-weight:700;text-transform:uppercase;">Classroom Activities:</span>
              <ul style="margin-left:1.25rem;font-size:0.825rem;color:#94a3b8;margin-top:0.25rem;">
                ${mod.activities.map(a => `<li>${a}</li>`).join('')}
              </ul>
            </div>

            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.75rem;">
              ${mod.resources.map(r => `
                <span style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);padding:0.25rem 0.6rem;border-radius:4px;font-size:0.72rem;color:#cbd5e1;">📎 ${r}</span>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderExperimentsList() {
    const container = document.getElementById('experiments-container');
    if (!container || !curriculumData) return;

    const exps = curriculumData.experiments || [];
    container.innerHTML = exps.map(exp => `
      <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:1.25rem;border-radius:10px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.5rem;">
          <h4 style="color:#22d3ee;font-size:1.05rem;">🔬 ${exp.title}</h4>
          <span style="background:rgba(34,211,238,0.15);color:#22d3ee;font-size:0.7rem;padding:0.2rem 0.6rem;border-radius:999px;font-weight:700;">⏱️ ${exp.duration}</span>
        </div>

        <p style="font-size:0.85rem;color:#f8fafc;margin-bottom:0.75rem;"><strong>Objective:</strong> ${exp.objective}</p>

        <div style="margin-bottom:0.75rem;background:rgba(6,13,23,0.5);padding:0.75rem;border-radius:6px;border:1px solid rgba(255,255,255,0.05);">
          <span style="font-size:0.75rem;color:#fbbf24;font-weight:700;text-transform:uppercase;">Apparatus / Materials:</span>
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:0.35rem;">
            ${exp.materials.map(m => `<span style="font-size:0.75rem;color:#cbd5e1;background:rgba(255,255,255,0.06);padding:2px 6px;border-radius:4px;">${m}</span>`).join('')}
          </div>
        </div>

        <div style="margin-bottom:0.75rem;">
          <span style="font-size:0.75rem;color:#38bdf8;font-weight:700;text-transform:uppercase;">Step-by-Step Procedure:</span>
          <ol style="margin-left:1.25rem;font-size:0.825rem;color:#94a3b8;margin-top:0.35rem;line-height:1.5;">
            ${exp.steps.map(s => `<li>${s}</li>`).join('')}
          </ol>
        </div>

        <div style="background:rgba(52,211,153,0.1);border-left:3px solid #34d399;padding:0.6rem 0.85rem;border-radius:4px;">
          <span style="font-size:0.75rem;color:#34d399;font-weight:700;text-transform:uppercase;">Scientific Observation & Conclusion:</span>
          <p style="font-size:0.8rem;color:#e2e8f0;margin-top:0.2rem;line-height:1.4;">${exp.expected_result}</p>
        </div>
      </div>
    `).join('');
  }

  function downloadLessonPlan(lessonTitle) {
    alert(`Downloading teacher lesson pack for: ${lessonTitle}\nIncludes slide outlines, student worksheets, and grading rubric!`);
  }

  return {
    init,
    renderCurriculumTabs,
    downloadLessonPlan
  };
})();
