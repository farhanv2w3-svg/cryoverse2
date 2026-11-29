/**
 * CryoVerse - CryoResearch Module (Layer 3: For Scientists & Researchers)
 * Features:
 * - Open Polar Scientific Datasets Explorer with Live Filter & CSV Export
 * - NCPOR Expedition Proposal Submission & Berth Allocation Guide
 * - Madrid Protocol & Indian Antarctic Act 2022 Compliance
 * - Goa Ice Core Laboratory & Cryo-Repository Specifications
 */

window.CryoResearch = (function() {
  let datasetsList = [];

  async function init() {
    await loadDatasets();
    setupFilters();
    renderDatasetsTable();
  }

  async function loadDatasets() {
    try {
      const res = await fetch('/api/datasets');
      if (res.ok) {
        datasetsList = await res.json();
      } else {
        throw new Error('API non-200');
      }
    } catch (e) {
      console.warn("Could not load datasets from API, using static fallback", e);
      try {
        const fallbackRes = await fetch('/data/datasets.json');
        datasetsList = await fallbackRes.json();
      } catch (err) {
        console.error("Failed to load static datasets fallback", err);
      }
    }
  }

  function setupFilters() {
    const stationFilter = document.getElementById('dataset-station-filter');
    const categoryFilter = document.getElementById('dataset-category-filter');

    if (stationFilter) {
      stationFilter.addEventListener('change', () => renderDatasetsTable());
    }
    if (categoryFilter) {
      categoryFilter.addEventListener('change', () => renderDatasetsTable());
    }
  }

  function renderDatasetsTable() {
    const container = document.getElementById('datasets-table-body');
    if (!container) return;

    const stationVal = document.getElementById('dataset-station-filter')?.value || 'all';
    const catVal = document.getElementById('dataset-category-filter')?.value || 'all';

    const filtered = datasetsList.filter(d => {
      const matchStation = (stationVal === 'all' || d.station_id === stationVal);
      const matchCat = (catVal === 'all' || d.category === catVal);
      return matchStation && matchCat;
    });

    if (filtered.length === 0) {
      container.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2rem;color:#94a3b8;">No scientific datasets found matching the selected filters.</td></tr>`;
      return;
    }

    container.innerHTML = filtered.map(d => `
      <tr>
        <td>
          <div style="font-weight:700;color:#f8fafc;font-size:0.9rem;">${d.title}</div>
          <div style="font-size:0.75rem;color:#38bdf8;">${d.station_name} | ${d.doi ? d.doi : 'No DOI — illustrative sample'}</div>
        </td>
        <td><span style="background:rgba(255,255,255,0.06);padding:0.2rem 0.5rem;border-radius:4px;font-size:0.75rem;">${d.category}</span></td>
        <td>
          <div style="font-size:0.75rem;color:#cbd5e1;max-width:240px;">${d.parameters.slice(0, 3).join(', ')}...</div>
        </td>
        <td style="font-family:var(--font-mono);font-size:0.75rem;color:#94a3b8;">${d.time_range}</td>
        <td>
          <span style="color:#34d399;font-size:0.75rem;font-weight:600;">${d.access}</span>
        </td>
        <td>
          <button onclick="window.CryoResearch.exportDatasetCSV('${d.id}')" class="btn-csv" title="Download simulated sample records (teaching example, not observations)">
            📥 CSV Export
          </button>
        </td>
      </tr>
    `).join('');
  }

  function exportDatasetCSV(datasetId) {
    const dataset = datasetsList.find(d => d.id === datasetId);
    if (!dataset) return;

    // Try backend export first, or construct CSV in browser
    const samples = dataset.sample_data || [];
    if (!samples || samples.length === 0) {
      alert("No sample rows are available for this illustrative dataset.");
      return;
    }

    const headers = Object.keys(samples[0]);
    let csvStr = headers.join(",") + "\n";
    samples.forEach(row => {
      csvStr += headers.map(h => row[h] !== undefined ? row[h] : "").join(",") + "\n";
    });

    const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${datasetId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return {
    init,
    renderDatasetsTable,
    exportDatasetCSV
  };
})();
