/**
 * CryoVerse - Interactive Polar Map & Station Command Center
 * Handles Leaflet initialization, region viewpoints, station pins,
 * telemetry plotting with Chart.js, and past/present/future research dossiers.
 */

window.CryoMap = (function() {
  let mapInstance = null;
  let stationMarkers = {};
  let currentStation = null;
  let telemetryChart = null;
  let stationsList = [];

  const REGION_CENTERS = {
    all: { lat: 10, lon: 45, zoom: 2 },
    arctic: { lat: 78.92, lon: 11.93, zoom: 5 },
    antarctic: { lat: -70.5, lon: 45.0, zoom: 3 },
    himalayas: { lat: 32.44, lon: 77.62, zoom: 7 }
  };

  async function init() {
    try {
      const res = await fetch('/api/stations');
      if (res.ok) {
        stationsList = await res.json();
      } else {
        throw new Error('API non-200');
      }
    } catch (e) {
      console.warn("Could not load stations from API, using fallback", e);
      if (window.FALLBACK_STATIONS && window.FALLBACK_STATIONS.length > 0) {
        stationsList = window.FALLBACK_STATIONS;
      } else {
        try {
          const fallbackRes = await fetch('/data/stations.json');
          stationsList = await fallbackRes.json();
        } catch (err) {
          console.error("Failed to load static stations fallback", err);
        }
      }
    }

    renderStationChips();
    setupMap();
    setupDossierEvents();

    if (mapInstance) {
      setTimeout(() => {
        mapInstance.invalidateSize();
      }, 300);
    }
  }

  function setupMap() {
    const mapContainer = document.getElementById('polar-map');
    if (!mapContainer) return;

    // Check if Leaflet is loaded
    if (typeof L === 'undefined') {
      mapContainer.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#38bdf8;font-size:1.1rem;">Polar Satellite Mapping Engine Ready</div>';
      return;
    }

    // Initialize Leaflet Map
    mapInstance = L.map('polar-map', {
      center: [10, 45],
      zoom: 2,
      minZoom: 2,
      maxZoom: 14,
      worldCopyJump: true,
      zoomControl: true
    });

    // Base Tile Layers (Free & Open - No Paid API key required)
    const osmStandard = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | NCPOR MoES India',
      maxZoom: 19
    });

    const esriSatellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community | NCPOR MoES India',
      maxZoom: 18
    });

    const cartoDark = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a> | NCPOR MoES India',
      subdomains: 'abcd',
      maxZoom: 19
    });

    const cartoVoyager = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a> | NCPOR MoES India',
      subdomains: 'abcd',
      maxZoom: 19
    });

    // Add default real map tiles (OpenStreetMap) to map
    osmStandard.addTo(mapInstance);

    // Layer selection control
    const baseMaps = {
      "🗺️ OpenStreetMap": osmStandard,
      "🛰️ Esri Satellite": esriSatellite,
      "🌙 Polar Dark": cartoDark,
      "🌐 Carto Voyager": cartoVoyager
    };
    L.control.layers(baseMaps, null, { position: 'topright' }).addTo(mapInstance);

    // Add Station Markers
    stationsList.forEach(station => {
      const [lat, lon] = station.coordinates;
      const isHistorical = station.status && station.status.includes('Decommissioned');
      const isFuture = station.status && (station.status.includes('Planning') || station.status.includes('Engineering') || station.status.includes('Construction'));
      
      let markerClass = 'polar-station-marker';
      let iconSymbol = '📍';
      if (station.region === 'arctic') iconSymbol = '❄️';
      else if (station.region === 'antarctic') iconSymbol = '🐧';
      else if (station.region === 'himalayas') iconSymbol = '🏔️';

      if (isHistorical) iconSymbol = '🏛️';
      if (isFuture) iconSymbol = '🚀';

      const customIcon = L.divIcon({
        className: 'custom-polar-pin',
        html: `<div class="${markerClass}" data-id="${station.id}">${iconSymbol}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const marker = L.marker([lat, lon], { icon: customIcon }).addTo(mapInstance);
      
      // Popup
      marker.bindPopup(`
        <div style="min-width:180px;">
          <h4 style="color:#22d3ee;margin-bottom:4px;font-size:0.95rem;">${station.name}</h4>
          <p style="font-size:0.75rem;color:#94a3b8;margin-bottom:6px;">${station.category}</p>
          <p style="font-size:0.8rem;line-height:1.4;">${station.tagline}</p>
          <button onclick="window.CryoMap.openStationDossier('${station.id}')" style="margin-top:8px;background:#22d3ee;color:#030712;border:none;padding:4px 10px;border-radius:4px;font-weight:700;font-size:0.75rem;cursor:pointer;width:100%;">Inspect Full Dossier 🔍</button>
        </div>
      `);

      marker.on('click', () => {
        openStationDossier(station.id);
      });

      stationMarkers[station.id] = marker;
    });

    // Default to Arctic view or auto fit
    setRegionView('all');
  }

  function renderStationChips() {
    const container = document.getElementById('station-chips-container');
    if (!container) return;

    container.innerHTML = stationsList.map(s => {
      let dotClass = 'chip-status-dot';
      if (s.status.includes('Decommissioned')) dotClass += ' historic';
      if (s.status.includes('Planning')) dotClass += ' future';
      return `
        <button class="station-chip" onclick="window.CryoMap.flyToStation('${s.id}')">
          <span class="${dotClass}"></span>
          <span>${s.name.split(' ')[0]}</span>
        </button>
      `;
    }).join('');
  }

  function setRegionView(regionKey) {
    const conf = REGION_CENTERS[regionKey];
    if (conf && mapInstance) {
      mapInstance.flyTo([conf.lat, conf.lon], conf.zoom, { duration: 1.5 });
    }

    // Update active button state
    document.querySelectorAll('.region-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.region === regionKey);
    });
  }

  function flyToStation(stationId, zoom = null) {
    const station = stationsList.find(s => s.id === stationId);
    if (!station) return;

    if (mapInstance) {
      const targetZoom = zoom || (station.region === 'arctic' ? 7 : (station.region === 'himalayas' ? 9 : 5));
      mapInstance.flyTo(station.coordinates, targetZoom, {
        duration: 1.8,
        easeLinearity: 0.25
      });

      if (stationMarkers[stationId]) {
        stationMarkers[stationId].openPopup();
      }
    }

    openStationDossier(stationId);
  }

  function openStationDossier(stationId) {
    const station = stationsList.find(s => s.id === stationId);
    if (!station) return;
    currentStation = station;

    const panel = document.getElementById('station-dossier-panel');
    if (!panel) return;

    // Populate Dossier Header
    document.getElementById('dossier-title').textContent = station.name;
    document.getElementById('dossier-category').textContent = station.category;
    document.getElementById('dossier-status').textContent = station.status;
    document.getElementById('dossier-coords').textContent = `${Math.abs(station.coordinates[0]).toFixed(2)}°${station.coordinates[0] >= 0 ? 'N' : 'S'}, ${Math.abs(station.coordinates[1]).toFixed(2)}°${station.coordinates[1] >= 0 ? 'E' : 'W'} | ${station.elevation}`;
    document.getElementById('dossier-tagline').textContent = station.tagline;

    // Reset to Overview Tab
    switchDossierTab('overview');
    renderDossierOverview(station);

    panel.classList.add('open');
  }

  function closeStationDossier() {
    const panel = document.getElementById('station-dossier-panel');
    if (panel) panel.classList.remove('open');
  }

  function switchDossierTab(tabKey) {
    document.querySelectorAll('.dossier-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabKey);
    });

    if (!currentStation) return;

    if (tabKey === 'overview') renderDossierOverview(currentStation);
    else if (tabKey === 'past') renderDossierPast(currentStation);
    else if (tabKey === 'present') renderDossierPresent(currentStation);
    else if (tabKey === 'future') renderDossierFuture(currentStation);
    else if (tabKey === 'process') renderDossierProcess(currentStation);
  }

  function renderDossierOverview(station) {
    const container = document.getElementById('dossier-tab-body');
    const t = station.telemetry_data || {};

    container.innerHTML = `
      <div style="font-size:0.9rem;color:#cbd5e1;line-height:1.6;background:rgba(15,23,42,0.6);padding:1rem;border-radius:10px;border:1px solid rgba(94,234,212,0.2);">
        ${station.overview}
      </div>

      <div>
        <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-bottom:0.75rem;letter-spacing:0.5px;">Illustrative Telemetry Snapshot (Teaching Simulation)</h4>
        <div class="telemetry-grid">
          <div class="telemetry-card">
            <span class="telemetry-val" id="dossier-temp">${t.current_temp || '--'} °C</span>
            <span class="telemetry-lbl">Air Temp</span>
          </div>
          <div class="telemetry-card">
            <span class="telemetry-val" id="dossier-wind">${t.wind_speed || '--'} m/s</span>
            <span class="telemetry-lbl">Wind Speed</span>
          </div>
          <div class="telemetry-card">
            <span class="telemetry-val" id="dossier-pressure">${t.pressure || '--'} hPa</span>
            <span class="telemetry-lbl">Pressure</span>
          </div>
          <div class="telemetry-card">
            <span class="telemetry-val" id="dossier-ozone">${t.ozone || '--'} DU</span>
            <span class="telemetry-lbl">Ozone Col.</span>
          </div>
          <div class="telemetry-card">
            <span class="telemetry-val" id="dossier-uv">${t.uv_index || '--'}</span>
            <span class="telemetry-lbl">UV Index</span>
          </div>
          <div class="telemetry-card">
            <span class="telemetry-val" id="dossier-solar">${t.solar_radiation || '--'} W/m²</span>
            <span class="telemetry-lbl">Solar Rad.</span>
          </div>
        </div>
      </div>

      <div>
        <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-bottom:0.75rem;letter-spacing:0.5px;">Illustrative 24-Hour Temperature & Wind Pattern (Simulated)</h4>
        <div class="dossier-chart-container">
          <canvas id="dossier-telemetry-chart"></canvas>
        </div>
      </div>

      <div style="display:flex;gap:0.75rem;margin-top:0.5rem;">
        <button onclick="window.CryoBot.askAboutStation('${station.name}')" style="flex:1;background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#fff;border:none;padding:0.7rem;border-radius:8px;font-weight:700;cursor:pointer;">🤖 Ask CryoBot About ${station.name.split(' ')[0]}</button>
        <button onclick="window.CryoVerse.switchLayer('cryoresearch')" style="background:rgba(15,23,42,0.8);border:1px solid #22d3ee;color:#22d3ee;padding:0.7rem 1.2rem;border-radius:8px;font-weight:600;cursor:pointer;">📊 Open Datasets</button>
      </div>
    `;

    initTelemetryChart(station);
  }

  function initTelemetryChart(station) {
    const canvas = document.getElementById('dossier-telemetry-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (telemetryChart) {
      telemetryChart.destroy();
    }

    const labels = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', 'Now'];
    const baseTemp = station.telemetry_data ? station.telemetry_data.current_temp : -15;
    const tempData = labels.map((_, i) => (baseTemp + Math.sin(i) * 2.2).toFixed(1));
    const windData = labels.map((_, i) => (20 + Math.cos(i) * 6).toFixed(1));

    telemetryChart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Temp (°C)',
            data: tempData,
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.1)',
            tension: 0.35,
            fill: true,
            yAxisID: 'y'
          },
          {
            label: 'Wind Speed (m/s)',
            data: windData,
            borderColor: '#34d399',
            borderDash: [4, 4],
            tension: 0.3,
            fill: false,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#94a3b8', font: { size: 11 } } }
        },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#64748b' } },
          y: { position: 'left', grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#38bdf8' } },
          y1: { position: 'right', grid: { drawOnChartArea: false }, ticks: { color: '#34d399' } }
        }
      }
    });
  }

  function renderDossierPast(station) {
    const container = document.getElementById('dossier-tab-body');
    const past = station.past_research || { milestones: [], discoveries: '' };

    container.innerHTML = `
      <div style="background:rgba(15,23,42,0.6);padding:1rem;border-radius:10px;border:1px solid rgba(251,191,36,0.25);">
        <h4 style="color:#fbbf24;font-size:0.9rem;margin-bottom:0.4rem;">Pioneer Discoveries & Historical Significance</h4>
        <p style="font-size:0.875rem;color:#cbd5e1;line-height:1.6;">${past.discoveries}</p>
      </div>

      <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-top:1rem;letter-spacing:0.5px;">Chronological Milestones</h4>
      <div class="milestones-timeline">
        ${past.milestones.map(m => `
          <div class="milestone-item">
            <span class="milestone-dot"></span>
            <div class="milestone-year">${m.year}</div>
            <div class="milestone-title">${m.title}</div>
            <div class="milestone-desc">${m.desc}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderDossierPresent(station) {
    const container = document.getElementById('dossier-tab-body');
    const present = station.present_research || { focus_areas: [], active_instruments: [], participating_institutes: [] };

    container.innerHTML = `
      <div>
        <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-bottom:0.75rem;letter-spacing:0.5px;">Active Research Campaigns</h4>
        <div style="display:flex;flex-direction:column;gap:0.75rem;">
          ${present.focus_areas.map(area => `
            <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:0.85rem;border-radius:8px;">
              <p style="font-size:0.875rem;color:#f8fafc;line-height:1.5;">${area}</p>
            </div>
          `).join('')}
        </div>
      </div>

      <div style="margin-top:1rem;">
        <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-bottom:0.75rem;letter-spacing:0.5px;">Active Sensor Suite & Instrumentation</h4>
        <ul style="list-style:none;display:flex;flex-direction:column;gap:0.5rem;">
          ${present.active_instruments.map(inst => `
            <li style="font-size:0.825rem;color:#94a3b8;display:flex;align-items:center;gap:0.5rem;">
              <span style="color:#38bdf8;">⚡</span> ${inst}
            </li>
          `).join('')}
        </ul>
      </div>

      <div style="margin-top:1rem;">
        <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-bottom:0.5rem;letter-spacing:0.5px;">Collaborating Premier Indian Institutions</h4>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          ${present.participating_institutes.map(inst => `
            <span style="background:rgba(34,211,238,0.1);border:1px solid rgba(34,211,238,0.25);color:#22d3ee;font-size:0.75rem;padding:0.25rem 0.6rem;border-radius:999px;">${inst}</span>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderDossierFuture(station) {
    const container = document.getElementById('dossier-tab-body');
    const future = station.future_research || { roadmap: [], climate_projection: '' };

    container.innerHTML = `
      <div style="background:rgba(15,23,42,0.6);padding:1rem;border-radius:10px;border:1px solid rgba(129,140,248,0.25);">
        <h4 style="color:#818cf8;font-size:0.9rem;margin-bottom:0.4rem;">Climate Scenario & Regional Modeling Projections</h4>
        <p style="font-size:0.875rem;color:#cbd5e1;line-height:1.6;">${future.climate_projection}</p>
      </div>

      <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-top:1.25rem;letter-spacing:0.5px;">Decadal Roadmap (2026 - 2035)</h4>
      <div style="display:flex;flex-direction:column;gap:0.75rem;margin-top:0.75rem;">
        ${future.roadmap.map((goal, idx) => `
          <div style="display:flex;gap:0.75rem;background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:0.85rem;border-radius:8px;">
            <div style="font-family:var(--font-mono);color:#818cf8;font-weight:700;font-size:1.1rem;">0${idx+1}</div>
            <div style="font-size:0.875rem;color:#f8fafc;line-height:1.5;">${goal}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderDossierProcess(station) {
    const container = document.getElementById('dossier-tab-body');
    const proc = station.research_process || { methodology: '', telemetry: '' };

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:1.25rem;">
        <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:1rem;border-radius:8px;">
          <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-bottom:0.5rem;letter-spacing:0.5px;">Field Sampling & Experimental Methodologies</h4>
          <p style="font-size:0.875rem;color:#cbd5e1;line-height:1.6;">${proc.methodology}</p>
        </div>

        <div style="background:rgba(15,23,42,0.6);border:1px solid var(--glass-border);padding:1rem;border-radius:8px;">
          <h4 style="color:#22d3ee;font-size:0.85rem;text-transform:uppercase;margin-bottom:0.5rem;letter-spacing:0.5px;">Satellite Telemetry & Data Transmission Architecture</h4>
          <p style="font-size:0.875rem;color:#cbd5e1;line-height:1.6;">${proc.telemetry}</p>
        </div>

        <div style="background:rgba(6,13,23,0.8);border:1px solid rgba(255,255,255,0.08);padding:1rem;border-radius:8px;">
          <h4 style="color:#34d399;font-size:0.85rem;margin-bottom:0.4rem;">National Polar Data Centre (NPDC) Compliance</h4>
          <p style="font-size:0.8rem;color:#94a3b8;line-height:1.5;">All telemetry collected at ${station.name} is cryptographically logged, calibrated against WMO standards, and transferred to the National Polar Data Centre in Vasco da Gama, Goa under India's Open Scientific Data Policy.</p>
        </div>
      </div>
    `;
  }

  function setupDossierEvents() {
    document.querySelectorAll('.dossier-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        switchDossierTab(e.target.dataset.tab);
      });
    });
  }

  function refreshMapSize() {
    if (mapInstance) {
      setTimeout(() => {
        mapInstance.invalidateSize();
      }, 100);
    }
  }

  return {
    init,
    setRegionView,
    flyToStation,
    openStationDossier,
    closeStationDossier,
    switchDossierTab,
    refreshMapSize
  };
})();
