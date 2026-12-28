/**
 * CryoVerse Cloudflare Pages Function (/api/*)
 * Mirrors server.py endpoints on Cloudflare Pages without changing UI or hosting.
 * Uses Cloudflare KV (CRYOVERSE_KV) for persistent submissions, approvals, uploads, and reports,
 * and Cloudflare Secret (CRYOVERSE_CURATOR_KEY) for hidden curator authentication.
 */

const ALLOWED_EXTS = {
  ".pdf": "application/pdf",
  ".csv": "text/csv; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    },
  });
}

function jsonError(status, message) {
  return jsonResponse({ error: message, status }, status);
}

async function loadStaticJson(context, path) {
  try {
    const url = new URL(path, context.request.url);
    const res = await context.env.ASSETS.fetch(url.toString());
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

async function loadKvJson(env, key, fallback) {
  if (!env.CRYOVERSE_KV) return fallback;
  try {
    const val = await env.CRYOVERSE_KV.get(key, "json");
    return val ?? fallback;
  } catch {
    return fallback;
  }
}

async function saveKvJson(env, key, data) {
  if (!env.CRYOVERSE_KV) return false;
  await env.CRYOVERSE_KV.put(key, JSON.stringify(data));
  return true;
}

function mergeById(primary, secondary) {
  const seen = new Set();
  const out = [];
  for (const item of [...(primary || []), ...(secondary || [])]) {
    const k = item?.id || item?.title;
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

function base64ToUint8Array(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function generateLiveTelemetry(stationId, stationsData) {
  const station = (stationsData || []).find((s) => s.id === stationId);
  const base = station?.telemetry_data || {};
  const baseTemp = base.current_temp ?? -15.0;
  const baseWind = base.wind_speed ?? 25.0;
  const basePress = base.pressure ?? 990.0;
  const t = Date.now() / 1000;
  const fluctT = Math.sin(t / 10.0) * 1.5 + (Math.random() - 0.5) * 0.4;
  const fluctW = Math.cos(t / 12.0) * 3.5 + (Math.random() - 0.5) * 1.2;
  const fluctP = Math.sin(t / 20.0) * 2.0;

  return {
    station_id: stationId,
    station_name: station?.name || "Unknown",
    timestamp: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
    telemetry_type: "MODEL_DERIVED_CLIMATOLOGY_SIMULATION",
    source_attribution: "NCPOR Seasonal Observatory Climatology Baseline",
    is_demonstration_model: true,
    temperature_c: Number((baseTemp + fluctT).toFixed(1)),
    wind_speed_ms: Math.max(0.5, Number((baseWind + fluctW).toFixed(1))),
    wind_direction_deg: Math.floor((t * 2) % 360),
    pressure_hpa: Number((basePress + fluctP).toFixed(1)),
    humidity_percent: base.humidity ?? 65,
    uv_index: base.uv_index ?? 0.5,
    ozone_column_du: base.ozone ?? 280,
    solar_radiation_wm2: base.solar_radiation ?? 50.0,
    geomagnetic_kp: Number((2.0 + Math.sin(t / 30.0) * 1.5).toFixed(1)),
    status_text: base.status_text || "Observatory Nominal",
  };
}

function processChatbotQuery(req, db) {
  const message = (req.message || "").trim().toLowerCase();
  let persona = req.persona || "general";

  if (!message || ["hi", "hello", "hey", "start", "welcome", "help"].includes(message)) {
    return {
      reply:
        "❄️ **Namaste & Welcome to CryoVerse!** I am **CryoBot**, your interactive AI Polar Science Guide for India's Arctic, Antarctic, and Himalayan expeditions.\n\n" +
        "I query the live **Verified Research Repository**, **Media Gateway**, and **NCPOR Ingestion Stream** to provide authoritative answers.\n\n" +
        "**How can I assist you today?**\n" +
        "- Ask for **latest polar research updates**\n" +
        "- Request **research papers & government policies**\n" +
        "- Explore **station past, present & future science**\n" +
        "- Switch persona (*Student*, *Teacher*, *Researcher*)",
      action: null,
      suggested_prompts: [
        "What is the latest polar research update?",
        "Give me research papers about Arctic climate",
        "I am a Student interested in Antarctica",
        "I am a Teacher looking for lesson plans",
        "Take me to Himadri Station in the Arctic",
        "Show Bharati past vs future research",
      ],
      persona,
    };
  }

  if (message.includes("student")) persona = "student";
  else if (message.includes("teacher") || message.includes("educator")) persona = "teacher";
  else if (message.includes("research") || message.includes("scientist") || message.includes("phd")) persona = "researcher";

  if (["latest", "recent", "news", "ingestion", "update"].some((w) => message.includes(w))) {
    const updates = db.updates || [];
    if (updates.length) {
      let reply = "🛰️ **Latest Verified Polar Science Updates (NCPOR / MoES Ingestion Stream):**\n\n";
      updates.slice(0, 3).forEach((u, i) => {
        reply +=
          `${i + 1}. **${u.title}**\n` +
          `   - 🏛️ *Source:* ${u.sourceName} (${u.publicationDate})\n` +
          `   - 📍 *Realm:* ${u.region} | *Topic:* ${u.topic}\n` +
          `   - 📝 ${u.description}\n\n`;
      });
      reply += "💡 *All updates have passed domain allowlisting, polar relevance, and deduplication verification.*";
      return {
        reply,
        action: null,
        suggested_prompts: [
          "Show recent Indian polar research",
          "Give me research papers about Arctic climate",
          "Fly to Himadri (Arctic)",
        ],
        persona,
      };
    }
  }

  if (["paper", "research paper", "document", "legislation", "act", "policy", "monsoon", "arctic climate"].some((w) => message.includes(w))) {
    const docs = db.documents || [];
    const words = message.split(/\s+/).filter((w) => w.length > 4);
    const matched = docs.filter((d) =>
      words.some((w) => (d.title || "").toLowerCase().includes(w) || (d.topic || "").toLowerCase().includes(w))
    );
    const selected = matched.length ? matched : docs.slice(0, 3);
    let reply = `🔬 **Verified Polar Research Documents (${selected.length} Selected):**\n\n`;
    for (const d of selected.slice(0, 3)) {
      reply +=
        `📄 **${d.title}**\n` +
        `   - 🏛️ *Source:* ${d.sourceOrganization || d.source} (${d.year || "2023"})\n` +
        `   - 🔖 *Reference:* ${d.doi_or_id || "NCPOR Repository"}\n` +
        `   - 👥 *Audience:* ${(d.audience || []).join(", ")}\n` +
        `   - 📖 *Summary:* ${(d.abstract || d.description || "").slice(0, 160)}...\n\n`;
    }
    reply += "📥 *You can read the full verified PDF dossiers in the Research Repository layer.*";
    return {
      reply,
      action: { type: "SWITCH_LAYER", layer: "documents" },
      suggested_prompts: [
        "Show Arctic Amplification Paper",
        "Indian Antarctic Act 2022",
        "NPDC Data Submission Guide",
        "Show Albedo Experiment",
      ],
      persona,
    };
  }

  if (["video", "watch", "documentary", "photo", "satellite", "media"].some((w) => message.includes(w))) {
    const media = db.media || [];
    const words = message.split(/\s+/).filter((w) => w.length > 4);
    const matched = media.filter((m) => words.some((w) => (m.title || "").toLowerCase().includes(w)));
    const selected = matched.length ? matched : media.filter((m) => m.category === "Videos").slice(0, 3);
    let reply = "🎬 **Verified Polar Media & Documentaries:**\n\n";
    for (const m of selected.slice(0, 3)) {
      reply +=
        `▶ **${m.title}** (${m.duration || "Video"})\n` +
        `   - 🏛️ *Channel / Source:* ${m.sourceOrganization || m.source}\n` +
        `   - 🌍 *Realm:* ${m.region} | *Verified Status:* 🛡️ ${m.verificationStatus}\n` +
        `   - 📝 ${(m.description || "").slice(0, 130)}...\n\n`;
    }
    reply += "▶ *Click any card in the Media Gallery to stream with responsive embedding or watch on YouTube.*";
    return {
      reply,
      action: { type: "SWITCH_LAYER", layer: "media" },
      suggested_prompts: [
        "Watch Maitri & Bharati Odyssey",
        "Watch Himadri Arctic Video",
        "Inspect Satellite Radar",
      ],
      persona,
    };
  }

  const stations = db.stations || [];
  let target = stations.find((s) => message.includes(s.id) || message.includes((s.name || "").toLowerCase()));
  if (!target) {
    if (message.includes("maitri 2") || message.includes("maitri ii") || message.includes("maitri-ii")) {
      target = stations.find((s) => s.id === "maitri_2");
    } else if (message.includes("gangotri")) {
      target = stations.find((s) => s.id === "dakshin_gangotri");
    } else if (message.includes("mooring") || message.includes("underwater")) {
      target = stations.find((s) => s.id === "indarc");
    } else if (message.includes("himalaya") || message.includes("spiti") || message.includes("third pole")) {
      target = stations.find((s) => s.id === "himansh");
    } else if (message.includes("ship") || message.includes("vessel")) {
      target = stations.find((s) => s.id === "orv_sagar_kanya");
    }
  }

  if (target) {
    const coords = target.coordinates || [0, 0];
    return {
      reply:
        `📍 *Navigated interactive polar map to **${target.name}** (${coords[0].toFixed(2)}°, ${coords[1].toFixed(2)}°) and opened verified research dossier!*\n\n` +
        `### 🧊 ${target.name}\n\n${target.overview || ""}\n\n` +
        `- **Location:** ${target.location || ""}\n` +
        `- **Status:** ${target.status || ""}`,
      action: {
        type: "FLY_TO_STATION",
        stationId: target.id,
        coordinates: coords,
        name: target.name,
        zoom: target.region !== "arctic" ? 10 : 11,
        openDossier: true,
      },
      suggested_prompts: ["What is the latest polar research update?", "Show Arctic Amplification Paper"],
      persona,
    };
  }

  return {
    reply:
      "❄️ I searched the **CryoVerse Polar Repository** for your query. Try asking about **latest polar research updates**, **Himadri / Bharati / Maitri stations**, **research papers**, or **polar videos**.",
    action: null,
    suggested_prompts: [
      "What is the latest polar research update?",
      "Take me to Himadri Station in the Arctic",
      "Give me research papers about Arctic climate",
    ],
    persona,
  };
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  }

  // Serve KV-stored curator file uploads
  if (method === "GET" && path.startsWith("/api/uploads/")) {
    const fileKey = decodeURIComponent(path.slice("/api/uploads/".length));
    if (!env.CRYOVERSE_KV || !fileKey) return jsonError(404, "File not found.");
    const { value, metadata } = await env.CRYOVERSE_KV.getWithMetadata(`upload:${fileKey}`, "arrayBuffer");
    if (!value) return jsonError(404, "Uploaded file not found.");
    return new Response(value, {
      status: 200,
      headers: {
        "Content-Type": metadata?.contentType || "application/octet-stream",
        "Content-Disposition": `inline; filename="${fileKey}"`,
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  if (method === "GET") {
    if (path === "/api/stations") {
      return jsonResponse(await loadStaticJson(context, "/data/stations.json"));
    }
    if (path.startsWith("/api/stations/")) {
      const id = path.split("/").pop();
      const stations = await loadStaticJson(context, "/data/stations.json");
      const st = stations.find((s) => s.id === id);
      return st ? jsonResponse(st) : jsonError(404, `Station '${id}' not found.`);
    }
    if (path === "/api/expeditions") {
      const exps = await loadStaticJson(context, "/data/expeditions.json");
      const cat = url.searchParams.get("category");
      return jsonResponse(cat ? exps.filter((e) => e.category === cat) : exps);
    }
    if (path === "/api/datasets") {
      const ds = await loadStaticJson(context, "/data/datasets.json");
      const st = url.searchParams.get("station");
      return jsonResponse(st ? ds.filter((d) => d.station_id === st) : ds);
    }
    if (path === "/api/datasets/export") {
      const id = url.searchParams.get("id");
      const datasets = await loadStaticJson(context, "/data/datasets.json");
      const ds = datasets.find((d) => d.id === id);
      if (!ds) return jsonError(404, "Dataset not found");
      const samples = ds.sample_data || [];
      let csv = "";
      if (samples.length) {
        const headers = Object.keys(samples[0]);
        csv = [headers.join(","), ...samples.map((r) => headers.map((h) => String(r[h] ?? "")).join(","))].join("\n");
      }
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${id}.csv"`,
          "Access-Control-Allow-Origin": "*",
        },
      });
    }
    if (path === "/api/media") {
      let res = await loadStaticJson(context, "/data/media.json");
      const cat = url.searchParams.get("category");
      const aud = url.searchParams.get("audience");
      if (cat && cat !== "all") res = res.filter((m) => (m.category || "").toLowerCase() === cat.toLowerCase());
      if (aud && aud !== "all") res = res.filter((m) => (m.audience || []).some((a) => a.toLowerCase() === aud.toLowerCase()));
      return jsonResponse(res);
    }
    if (path === "/api/documents") {
      let res = await loadStaticJson(context, "/data/documents.json");
      const cat = url.searchParams.get("category");
      const reg = url.searchParams.get("region");
      const aud = url.searchParams.get("audience");
      if (cat && cat !== "all") res = res.filter((d) => (d.category || "").toLowerCase() === cat.toLowerCase());
      if (reg && reg !== "all") res = res.filter((d) => (d.region || "").toLowerCase() === reg.toLowerCase());
      if (aud && aud !== "all") res = res.filter((d) => (d.audience || []).some((a) => a.toLowerCase() === aud.toLowerCase()));
      return jsonResponse(res);
    }
    if (path === "/api/updates") {
      const staticUpdates = await loadStaticJson(context, "/data/updates.json");
      const kvUpdates = await loadKvJson(env, "kv_updates", []);
      return jsonResponse(mergeById(kvUpdates, staticUpdates));
    }
    if (path === "/api/submissions") {
      const staticSubs = await loadStaticJson(context, "/data/user_submissions.json");
      const baseList = Array.isArray(staticSubs) ? staticSubs : staticSubs.submissions || [];
      const kvSubs = await loadKvJson(env, "kv_submissions", []);
      return jsonResponse(mergeById(kvSubs, baseList));
    }
    if (path === "/api/reports") {
      const staticSubs = await loadStaticJson(context, "/data/user_submissions.json");
      const baseReports = Array.isArray(staticSubs) ? [] : staticSubs.reports || [];
      const kvReports = await loadKvJson(env, "kv_reports", []);
      return jsonResponse(mergeById(kvReports, baseReports));
    }
    if (path === "/api/telemetry/live") {
      const stId = url.searchParams.get("station") || "himadri";
      const stations = await loadStaticJson(context, "/data/stations.json");
      return jsonResponse(generateLiveTelemetry(stId, stations));
    }
    if (path === "/api/stats") {
      const [stations, expeditions, documents, media, staticUpdates, kvUpdates] = await Promise.all([
        loadStaticJson(context, "/data/stations.json"),
        loadStaticJson(context, "/data/expeditions.json"),
        loadStaticJson(context, "/data/documents.json"),
        loadStaticJson(context, "/data/media.json"),
        loadStaticJson(context, "/data/updates.json"),
        loadKvJson(env, "kv_updates", []),
      ]);
      const updates = mergeById(kvUpdates, staticUpdates);
      const yr = new Date().getUTCFullYear();
      return jsonResponse({
        total_stations: stations.length,
        operational_stations: stations.filter((s) => (s.status || "").includes("Operational")).length,
        total_expeditions: expeditions.length,
        antarctic_expeditions: 44,
        arctic_expeditions: 17,
        years_in_antarctica: yr - 1981,
        years_in_arctic: yr - 2007,
        deepest_subsea_mooring_depth_m: 192,
        highest_cryosphere_altitude_m: 4080,
        scientific_papers_published: 1420,
        verified_documents: documents.length,
        verified_media: media.length,
        active_updates: updates.length,
        coldest_recorded_temp_c: -89.2,
      });
    }
    return jsonError(404, "Endpoint not found");
  }

  if (method === "POST") {
    let data = {};
    try {
      data = await request.json();
    } catch {
      data = {};
    }

    const expectedKey = (env.CRYOVERSE_CURATOR_KEY || "").trim();

    if (path === "/api/chat") {
      const [stations, documents, media, staticUpdates, kvUpdates] = await Promise.all([
        loadStaticJson(context, "/data/stations.json"),
        loadStaticJson(context, "/data/documents.json"),
        loadStaticJson(context, "/data/media.json"),
        loadStaticJson(context, "/data/updates.json"),
        loadKvJson(env, "kv_updates", []),
      ]);
      return jsonResponse(
        processChatbotQuery(data, {
          stations,
          documents,
          media,
          updates: mergeById(kvUpdates, staticUpdates),
        })
      );
    }

    if (path === "/api/submissions") {
      const curatorKey = (data.curatorKey || "").trim();
      const isTrusted = Boolean(curatorKey);
      if (isTrusted && !expectedKey) {
        return jsonError(503, "Trusted curator uploads are disabled until CRYOVERSE_CURATOR_KEY is configured.");
      }
      if (isTrusted && curatorKey !== expectedKey) {
        return jsonError(403, "Invalid Trusted Curator Key.");
      }

      let originalUrl = (data.originalUrl || "").trim();
      const fileName = (data.fileName || "").trim();
      const fileB64 = (data.fileContentBase64 || "").trim();

      if (fileName && fileB64) {
        if (!isTrusted) {
          return jsonError(403, "A valid Trusted Curator Key is required to upload files directly.");
        }
        const dotIdx = fileName.lastIndexOf(".");
        const ext = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : "";
        const contentType = ALLOWED_EXTS[ext];
        if (!contentType) {
          return jsonError(400, `Unsupported file type '${ext}'. Allowed: ${Object.keys(ALLOWED_EXTS).join(", ")}`);
        }
        let bytes;
        try {
          bytes = base64ToUint8Array(fileB64);
        } catch {
          return jsonError(400, "Invalid base64 file payload.");
        }
        if (bytes.byteLength > MAX_UPLOAD_BYTES) {
          return jsonError(400, "File exceeds 10 MB upload limit.");
        }
        const stem = fileName.slice(0, dotIdx).replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "resource";
        const savedName = `${Date.now()}_${stem}${ext}`;
        await env.CRYOVERSE_KV.put(`upload:${savedName}`, bytes.buffer, {
          metadata: { contentType },
        });
        if (!originalUrl) originalUrl = `/api/uploads/${savedName}`;
      }

      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const subId = `sub-${Math.floor(now.getTime() / 1000)}`;
      const newSub = {
        id: subId,
        title: data.title || "Untitled Contribution",
        resourceType: data.resourceType || "paper",
        category: data.category || "Research papers",
        sourceName: data.sourceName || "Community Submission",
        sourceOrganization: data.sourceOrganization || "External Contributor",
        originalUrl,
        description: data.description || "",
        submittedBy: data.submittedBy || "Anonymous Researcher",
        submittedDate: todayStr,
        status: isTrusted ? "APPROVED" : "NEEDS_REVIEW",
        moderationNotes: isTrusted
          ? "Directly published by verified Trusted Curator."
          : "Pending scientific validation by repository curators.",
        region: data.region || "Global Cryosphere",
        audience: data.audience || ["General"],
      };

      const kvSubs = await loadKvJson(env, "kv_submissions", []);
      kvSubs.unshift(newSub);
      await saveKvJson(env, "kv_submissions", kvSubs);

      if (isTrusted && originalUrl) {
        const kvUpdates = await loadKvJson(env, "kv_updates", []);
        kvUpdates.unshift({
          id: `upd-curated-${Math.floor(now.getTime() / 1000)}`,
          title: newSub.title,
          description: newSub.description || `Trusted upload by ${newSub.submittedBy} (${newSub.sourceOrganization}).`,
          resourceType: newSub.resourceType,
          category: newSub.category,
          sourceName: newSub.sourceName,
          sourceOrganization: newSub.sourceOrganization,
          originalUrl,
          publicationDate: todayStr,
          lastChecked: now.toISOString().replace("T", " ").slice(0, 19) + " UTC",
          topic: "Trusted Contributor Upload",
          audience: newSub.audience,
          region: newSub.region,
          mission: "Trusted Curator Contribution",
          station: "Polar Stations",
          verificationStatus: "VERIFIED",
          trustScore: "VERIFIED (Trusted Curator Upload)",
        });
        await saveKvJson(env, "kv_updates", kvUpdates);
      }

      return jsonResponse({ status: isTrusted ? "PUBLISHED" : "SUBMITTED", item: newSub });
    }

    if (path === "/api/submissions/approve") {
      if (!expectedKey) {
        return jsonError(503, "Trusted curator approvals are disabled until CRYOVERSE_CURATOR_KEY is configured.");
      }
      if ((data.curatorKey || "").trim() !== expectedKey) {
        return jsonError(403, "Invalid Trusted Curator Key.");
      }
      const subId = (data.id || "").trim();
      const kvSubs = await loadKvJson(env, "kv_submissions", []);
      let target = kvSubs.find((s) => s.id === subId);

      if (!target) {
        const staticSubs = await loadStaticJson(context, "/data/user_submissions.json");
        const baseList = Array.isArray(staticSubs) ? staticSubs : staticSubs.submissions || [];
        const fromStatic = baseList.find((s) => s.id === subId);
        if (!fromStatic) return jsonError(404, `Submission '${subId}' not found.`);
        target = { ...fromStatic };
        kvSubs.unshift(target);
      }

      target.status = "APPROVED";
      target.moderationNotes = "Approved & published by Trusted Curator.";
      await saveKvJson(env, "kv_submissions", kvSubs);

      const kvUpdates = await loadKvJson(env, "kv_updates", []);
      if (!kvUpdates.some((u) => u.id === `upd-${subId}`)) {
        kvUpdates.unshift({
          id: `upd-${subId}`,
          title: target.title || "Curated Polar Resource",
          description: target.description || `Verified contribution from ${target.sourceOrganization || "Trusted Source"}.`,
          resourceType: target.resourceType || "update",
          category: target.category || "Polar science reports",
          sourceName: target.sourceName || "Trusted Contributor",
          sourceOrganization: target.sourceOrganization || "Trusted Contributor",
          originalUrl: target.originalUrl || "",
          publicationDate: target.submittedDate || new Date().toISOString().slice(0, 10),
          lastChecked: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
          topic: "Curated Polar Science",
          audience: target.audience || ["General"],
          region: target.region || "Global Cryosphere",
          mission: "Curator Approved",
          station: "Polar Stations",
          verificationStatus: "VERIFIED",
          trustScore: "VERIFIED (Trusted Curator Approved)",
        });
        await saveKvJson(env, "kv_updates", kvUpdates);
      }

      return jsonResponse({ status: "APPROVED", item: target });
    }

    if (path === "/api/reports") {
      const newRep = {
        id: `rep-${Math.floor(Date.now() / 1000)}`,
        resourceId: data.resourceId || "unknown",
        resourceType: data.resourceType || "document",
        issueType: data.issueType || "Broken Link",
        description: data.description || "",
        reportedDate: new Date().toISOString().slice(0, 10),
        status: "NEEDS_RECHECK",
      };
      const kvReports = await loadKvJson(env, "kv_reports", []);
      kvReports.unshift(newRep);
      await saveKvJson(env, "kv_reports", kvReports);
      return jsonResponse({ status: "REPORTED", report: newRep });
    }

    return jsonError(404, "Endpoint not found");
  }

  return jsonError(405, "Method not allowed");
}
