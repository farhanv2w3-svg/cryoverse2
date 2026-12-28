#!/usr/bin/env python3
"""
CryoVerse - Polar Science Portal & AI Guide Backend Server
Serves static frontend assets and provides RESTful endpoints for:
- CryoBot AI assistant with unified verified repository retrieval
- Station telemetry feeds (with explicit model-derived climatology baseline labeling)
- Expeditions, datasets, CSV export
- Real-time source updates & scheduled ingestion trigger
- User submission & error reporting moderation pipeline
"""

import http.server
import socketserver
import os
import sys
import json
import base64
import re
import urllib.parse
import math
import random
import time
from datetime import datetime, timezone

# Configure UTF-8 for Windows console
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

PORT = 8080
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
UPLOADS_DIR = os.path.join(STATIC_DIR, "uploads")
CURATOR_ACCESS_KEY = os.environ.get("CRYOVERSE_CURATOR_KEY", "").strip()
ALLOWED_UPLOAD_EXTS = {".pdf", ".csv", ".json", ".png", ".jpg", ".jpeg"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024

# Load local JSON databases
def load_json(filename):
    path = os.path.join(STATIC_DIR, "data", filename)
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        print(f"Error loading {filename}: {e}")
        return []

def save_json(filename, data):
    path = os.path.join(STATIC_DIR, "data", filename)
    try:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        return True
    except Exception as e:
        print(f"Error saving {filename}: {e}")
        return False

def get_db():
    return {
        "stations": load_json("stations.json"),
        "expeditions": load_json("expeditions.json"),
        "datasets": load_json("datasets.json"),
        "curriculum": load_json("curriculum.json"),
        "media": load_json("media.json"),
        "documents": load_json("documents.json"),
        "updates": load_json("updates.json"),
        "submissions": load_json("user_submissions.json")
    }

class CryoVerseHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=STATIC_DIR, **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)
        db = get_db()

        # API routing
        if path == "/api/stations":
            self.send_json_response(db["stations"])
            return

        elif path.startswith("/api/stations/"):
            station_id = path.split("/")[-1]
            station = next((s for s in db["stations"] if s["id"] == station_id), None)
            if station:
                self.send_json_response(station)
            else:
                self.send_json_error(404, f"Station '{station_id}' not found.")
            return

        elif path == "/api/expeditions":
            category = query.get("category", [None])[0]
            if category:
                filtered = [e for e in db["expeditions"] if e.get("category") == category]
                self.send_json_response(filtered)
            else:
                self.send_json_response(db["expeditions"])
            return

        elif path == "/api/datasets":
            station_id = query.get("station", [None])[0]
            if station_id:
                filtered = [d for d in db["datasets"] if d.get("station_id") == station_id]
                self.send_json_response(filtered)
            else:
                self.send_json_response(db["datasets"])
            return

        elif path == "/api/media":
            category = query.get("category", [None])[0]
            audience = query.get("audience", [None])[0]
            res = db["media"]
            if category and category != "all":
                res = [m for m in res if m.get("category", "").lower() == category.lower()]
            if audience and audience != "all":
                res = [m for m in res if audience.lower() in [a.lower() for a in m.get("audience", [])]]
            self.send_json_response(res)
            return

        elif path == "/api/documents":
            category = query.get("category", [None])[0]
            region = query.get("region", [None])[0]
            audience = query.get("audience", [None])[0]
            res = db["documents"]
            if category and category != "all":
                res = [d for d in res if d.get("category", "").lower() == category.lower()]
            if region and region != "all":
                res = [d for d in res if d.get("region", "").lower() == region.lower()]
            if audience and audience != "all":
                res = [d for d in res if audience.lower() in [a.lower() for a in d.get("audience", [])]]
            self.send_json_response(res)
            return

        elif path == "/api/updates":
            self.send_json_response(db["updates"])
            return

        elif path == "/api/submissions":
            sub_data = db["submissions"]
            if isinstance(sub_data, dict):
                self.send_json_response(sub_data.get("submissions", []))
            else:
                self.send_json_response(sub_data)
            return

        elif path == "/api/reports":
            sub_data = db["submissions"]
            if isinstance(sub_data, dict):
                self.send_json_response(sub_data.get("reports", []))
            else:
                self.send_json_response([])
            return

        elif path == "/api/datasets/export":
            dataset_id = query.get("id", [None])[0]
            ds = next((d for d in db["datasets"] if d["id"] == dataset_id), None)
            if not ds:
                self.send_json_error(404, "Dataset not found")
                return

            # Generate CSV
            csv_lines = []
            samples = ds.get("sample_data", [])
            if samples:
                headers = list(samples[0].keys())
                csv_lines.append(",".join(headers))
                for row in samples:
                    csv_lines.append(",".join(str(row.get(h, "")) for h in headers))
            csv_content = "\n".join(csv_lines)

            self.send_response(200)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", f'attachment; filename="{dataset_id}.csv"')
            self.send_header("Content-Length", str(len(csv_content.encode("utf-8"))))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(csv_content.encode("utf-8"))
            return

        elif path == "/api/telemetry/live":
            station_id = query.get("station", ["himadri"])[0]
            telemetry = self.generate_live_telemetry(station_id, db["stations"])
            self.send_json_response(telemetry)
            return

        elif path == "/api/stats":
            stats = {
                "total_stations": len(db["stations"]),
                "operational_stations": len([s for s in db["stations"] if "Operational" in s.get("status", "")]),
                "total_expeditions": len(db["expeditions"]),
                "antarctic_expeditions": 44,
                "arctic_expeditions": 17,
                "years_in_antarctica": datetime.now().year - 1981,
                "years_in_arctic": datetime.now().year - 2007,
                "deepest_subsea_mooring_depth_m": 192,
                "highest_cryosphere_altitude_m": 4080,
                "scientific_papers_published": 1420,
                "verified_documents": len(db["documents"]),
                "verified_media": len(db["media"]),
                "active_updates": len(db["updates"]),
                "coldest_recorded_temp_c": -89.2
            }
            self.send_json_response(stats)
            return

        # Serve static file
        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        content_length = int(self.headers.get("Content-Length", 0))
        post_body = self.rfile.read(content_length)
        
        try:
            data = json.loads(post_body.decode("utf-8")) if content_length > 0 else {}
        except Exception:
            data = {}

        if parsed.path == "/api/chat":
            db = get_db()
            response = self.process_chatbot_query(data, db)
            self.send_json_response(response)
            return

        elif parsed.path == "/api/admin/ingest":
            try:
                import ingest_sources
                log_entry = ingest_sources.run_ingestion()
                self.send_json_response({"status": "SUCCESS", "log": log_entry})
            except Exception as e:
                self.send_json_error(500, f"Ingestion error: {str(e)}")
            return

        elif parsed.path == "/api/submissions":
            db = get_db()
            subs = db["submissions"]
            if not isinstance(subs, dict):
                subs = {"submissions": [], "reports": []}

            curator_key = (data.get("curatorKey") or "").strip()
            is_trusted_curator = bool(curator_key)
            if is_trusted_curator and not CURATOR_ACCESS_KEY:
                self.send_json_error(503, "Trusted curator uploads are disabled until CRYOVERSE_CURATOR_KEY is configured on the server.")
                return
            if is_trusted_curator and curator_key != CURATOR_ACCESS_KEY:
                self.send_json_error(403, "Invalid Trusted Curator Key.")
                return

            original_url = (data.get("originalUrl") or "").strip()
            file_name = (data.get("fileName") or "").strip()
            file_b64 = (data.get("fileContentBase64") or "").strip()

            if file_name and file_b64:
                if not is_trusted_curator:
                    self.send_json_error(403, "A valid Trusted Curator Key is required to upload files directly.")
                    return
                ext = os.path.splitext(file_name)[1].lower()
                if ext not in ALLOWED_UPLOAD_EXTS:
                    self.send_json_error(400, f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_UPLOAD_EXTS))}")
                    return
                try:
                    raw_bytes = base64.b64decode(file_b64, validate=True)
                except Exception:
                    self.send_json_error(400, "Invalid base64 file payload.")
                    return
                if len(raw_bytes) > MAX_UPLOAD_BYTES:
                    self.send_json_error(400, "File exceeds 10 MB upload limit.")
                    return
                os.makedirs(UPLOADS_DIR, exist_ok=True)
                safe_stem = re.sub(r"[^a-zA-Z0-9._-]+", "_", os.path.splitext(os.path.basename(file_name))[0]).strip("_") or "resource"
                saved_name = f"{int(time.time())}_{safe_stem}{ext}"
                with open(os.path.join(UPLOADS_DIR, saved_name), "wb") as uf:
                    uf.write(raw_bytes)
                if not original_url:
                    original_url = f"/uploads/{saved_name}"

            sub_id = f"sub-{int(time.time())}"
            today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            status_val = "APPROVED" if is_trusted_curator else "NEEDS_REVIEW"
            notes_val = (
                "Directly published by verified Trusted Curator."
                if is_trusted_curator
                else "Pending scientific validation by repository curators."
            )

            new_sub = {
                "id": sub_id,
                "title": data.get("title", "Untitled Contribution"),
                "resourceType": data.get("resourceType", "paper"),
                "category": data.get("category", "Research papers"),
                "sourceName": data.get("sourceName", "Community Submission"),
                "sourceOrganization": data.get("sourceOrganization", "External Contributor"),
                "originalUrl": original_url,
                "description": data.get("description", ""),
                "submittedBy": data.get("submittedBy", "Anonymous Researcher"),
                "submittedDate": today_str,
                "status": status_val,
                "moderationNotes": notes_val,
                "region": data.get("region", "Global Cryosphere"),
                "audience": data.get("audience", ["General"])
            }
            subs.setdefault("submissions", []).insert(0, new_sub)
            save_json("user_submissions.json", subs)

            if is_trusted_curator and original_url:
                updates = db["updates"] if isinstance(db["updates"], list) else []
                updates.insert(0, {
                    "id": f"upd-curated-{int(time.time())}",
                    "title": new_sub["title"],
                    "description": new_sub["description"] or f"Trusted upload by {new_sub['submittedBy']} ({new_sub['sourceOrganization']}).",
                    "resourceType": new_sub["resourceType"],
                    "category": new_sub["category"],
                    "sourceName": new_sub["sourceName"],
                    "sourceOrganization": new_sub["sourceOrganization"],
                    "originalUrl": original_url,
                    "publicationDate": today_str,
                    "lastChecked": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
                    "topic": "Trusted Contributor Upload",
                    "audience": new_sub["audience"],
                    "region": new_sub["region"],
                    "mission": "Trusted Curator Contribution",
                    "station": "Polar Stations",
                    "verificationStatus": "VERIFIED",
                    "trustScore": "VERIFIED (Trusted Curator Upload)"
                })
                save_json("updates.json", updates)

            self.send_json_response({"status": "PUBLISHED" if is_trusted_curator else "SUBMITTED", "item": new_sub})
            return

        elif parsed.path == "/api/submissions/approve":
            if not CURATOR_ACCESS_KEY:
                self.send_json_error(503, "Trusted curator approvals are disabled until CRYOVERSE_CURATOR_KEY is configured on the server.")
                return
            curator_key = (data.get("curatorKey") or "").strip()
            if curator_key != CURATOR_ACCESS_KEY:
                self.send_json_error(403, "Invalid Trusted Curator Key.")
                return
            sub_id = (data.get("id") or "").strip()
            db = get_db()
            subs = db["submissions"]
            if not isinstance(subs, dict):
                self.send_json_error(404, "No submissions found.")
                return
            target = next((s for s in subs.get("submissions", []) if s.get("id") == sub_id), None)
            if not target:
                self.send_json_error(404, f"Submission '{sub_id}' not found.")
                return
            target["status"] = "APPROVED"
            target["moderationNotes"] = "Approved & published by Trusted Curator."
            save_json("user_submissions.json", subs)

            updates = db["updates"] if isinstance(db["updates"], list) else []
            if not any(u.get("id") == f"upd-{sub_id}" for u in updates):
                updates.insert(0, {
                    "id": f"upd-{sub_id}",
                    "title": target.get("title", "Curated Polar Resource"),
                    "description": target.get("description") or f"Verified contribution from {target.get('sourceOrganization', 'Trusted Source')}.",
                    "resourceType": target.get("resourceType", "update"),
                    "category": target.get("category", "Polar science reports"),
                    "sourceName": target.get("sourceName", "Trusted Contributor"),
                    "sourceOrganization": target.get("sourceOrganization", "Trusted Contributor"),
                    "originalUrl": target.get("originalUrl", ""),
                    "publicationDate": target.get("submittedDate", datetime.now(timezone.utc).strftime("%Y-%m-%d")),
                    "lastChecked": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
                    "topic": "Curated Polar Science",
                    "audience": target.get("audience", ["General"]),
                    "region": target.get("region", "Global Cryosphere"),
                    "mission": "Curator Approved",
                    "station": "Polar Stations",
                    "verificationStatus": "VERIFIED",
                    "trustScore": "VERIFIED (Trusted Curator Approved)"
                })
                save_json("updates.json", updates)

            self.send_json_response({"status": "APPROVED", "item": target})
            return

        elif parsed.path == "/api/reports":
            db = get_db()
            subs = db["submissions"]
            if not isinstance(subs, dict):
                subs = {"submissions": [], "reports": []}

            new_rep = {
                "id": f"rep-{int(time.time())}",
                "resourceId": data.get("resourceId", "unknown"),
                "resourceType": data.get("resourceType", "document"),
                "issueType": data.get("issueType", "Broken Link"),
                "description": data.get("description", ""),
                "reportedDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                "status": "NEEDS_RECHECK"
            }
            subs.setdefault("reports", []).insert(0, new_rep)
            save_json("user_submissions.json", subs)
            self.send_json_response({"status": "REPORTED", "report": new_rep})
            return

        self.send_json_error(404, "Endpoint not found")

    def generate_live_telemetry(self, station_id, stations_data):
        station = next((s for s in stations_data if s["id"] == station_id), None)
        base = station.get("telemetry_data", {}) if station else {}
        base_temp = base.get("current_temp", -15.0)
        base_wind = base.get("wind_speed", 25.0)
        base_press = base.get("pressure", 990.0)

        # Micro-fluctuations based on timestamp
        t = time.time()
        fluct_t = math.sin(t / 10.0) * 1.5 + (random.random() - 0.5) * 0.4
        fluct_w = math.cos(t / 12.0) * 3.5 + (random.random() - 0.5) * 1.2
        fluct_p = math.sin(t / 20.0) * 2.0

        return {
            "station_id": station_id,
            "station_name": station.get("name", "Unknown") if station else "Unknown",
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
            "telemetry_type": "MODEL_DERIVED_CLIMATOLOGY_SIMULATION",
            "source_attribution": "NCPOR Seasonal Observatory Climatology Baseline",
            "is_demonstration_model": True,
            "temperature_c": round(base_temp + fluct_t, 1),
            "wind_speed_ms": max(0.5, round(base_wind + fluct_w, 1)),
            "wind_direction_deg": int((t * 2) % 360),
            "pressure_hpa": round(base_press + fluct_p, 1),
            "humidity_percent": base.get("humidity", 65),
            "uv_index": base.get("uv_index", 0.5),
            "ozone_column_du": base.get("ozone", 280),
            "solar_radiation_wm2": base.get("solar_radiation", 50.0),
            "geomagnetic_kp": round(2.0 + math.sin(t / 30.0) * 1.5, 1),
            "status_text": base.get("status_text", "Observatory Nominal")
        }

    def process_chatbot_query(self, req, db):
        message = req.get("message", "").strip().lower()
        persona = req.get("persona", "general") # student, teacher, researcher, general

        # Initial Greetings
        if not message or message in ["hi", "hello", "hey", "start", "welcome", "help"]:
            return {
                "reply": "❄️ **Namaste & Welcome to CryoVerse!** I am **CryoBot**, your interactive AI Polar Science Guide for India's Arctic, Antarctic, and Himalayan expeditions.\n\n" +
                         "I query the live **Verified Research Repository**, **Media Gateway**, and **NCPOR Ingestion Stream** to provide authoritative answers.\n\n" +
                         "**How can I assist you today?**\n" +
                         "- Ask for **latest polar research updates**\n" +
                         "- Request **research papers & government policies**\n" +
                         "- Explore **station past, present & future science**\n" +
                         "- Switch persona (*Student*, *Teacher*, *Researcher*)",
                "action": None,
                "suggested_prompts": [
                    "What is the latest polar research update?",
                    "Give me research papers about Arctic climate",
                    "I am a Student interested in Antarctica",
                    "I am a Teacher looking for lesson plans",
                    "Take me to Himadri Station in the Arctic",
                    "Show Bharati past vs future research"
                ],
                "persona": persona
            }

        # Analyze persona updates
        if "student" in message:
            persona = "student"
        elif "teacher" in message or "educator" in message:
            persona = "teacher"
        elif "research" in message or "scientist" in message or "phd" in message:
            persona = "researcher"

        # 1. Check for Latest Updates Query
        if any(w in message for w in ["latest", "recent", "news", "ingestion", "update"]):
            updates = db["updates"]
            if updates:
                reply = "🛰️ **Latest Verified Polar Science Updates (NCPOR / MoES Ingestion Stream):**\n\n"
                for i, u in enumerate(updates[:3]):
                    reply += f"{i+1}. **{u['title']}**\n" + \
                             f"   - 🏛️ *Source:* {u['sourceName']} ({u['publicationDate']})\n" + \
                             f"   - 📍 *Realm:* {u['region']} | *Topic:* {u['topic']}\n" + \
                             f"   - 📝 {u['description']}\n\n"
                reply += "💡 *All updates have passed domain allowlisting, polar relevance, and deduplication verification.*"
                return {
                    "reply": reply,
                    "action": None,
                    "suggested_prompts": [
                        "Show recent Indian polar research",
                        "Give me research papers about Arctic climate",
                        "Fly to Himadri (Arctic)"
                    ],
                    "persona": persona
                }

        # 2. Check for Research Papers / Documents Query
        if any(w in message for w in ["paper", "research paper", "document", "legislation", "act", "policy", "monsoon", "arctic climate"]):
            docs = db["documents"]
            matched_docs = [d for d in docs if any(w in d["title"].lower() or w in (d.get("topic") or "").lower() for w in message.split() if len(w) > 4)]
            selected = matched_docs if matched_docs else docs[:3]

            reply = f"🔬 **Verified Polar Research Documents ({len(selected)} Selected):**\n\n"
            for d in selected[:3]:
                reply += f"📄 **{d['title']}**\n" + \
                         f"   - 🏛️ *Source:* {d.get('sourceOrganization', d.get('source'))} ({d.get('year', '2023')})\n" + \
                         f"   - 🔖 *Reference:* {d.get('doi_or_id', 'NCPOR Repository')}\n" + \
                         f"   - 👥 *Audience:* {', '.join(d.get('audience', []))}\n" + \
                         f"   - 📖 *Summary:* {d.get('abstract', d.get('description', ''))[:160]}...\n\n"
            reply += "📥 *You can read the full verified PDF dossiers in the Research Repository layer.*"
            return {
                "reply": reply,
                "action": {"type": "SWITCH_LAYER", "layer": "documents"},
                "suggested_prompts": [
                    "Show Arctic Amplification Paper",
                    "Indian Antarctic Act 2022",
                    "NPDC Data Submission Guide",
                    "Show Albedo Experiment"
                ],
                "persona": persona
            }

        # 3. Check for Media / Videos Query
        if any(w in message for w in ["video", "watch", "documentary", "photo", "satellite", "media"]):
            media = db["media"]
            matched_media = [m for m in media if any(w in m["title"].lower() for w in message.split() if len(w) > 4)]
            selected = matched_media if matched_media else [m for m in media if m.get("category") == "Videos"][:3]

            reply = "🎬 **Verified Polar Media & Documentaries:**\n\n"
            for m in selected[:3]:
                reply += f"▶ **{m['title']}** ({m.get('duration', 'Video')})\n" + \
                         f"   - 🏛️ *Channel / Source:* {m.get('sourceOrganization', m.get('source'))}\n" + \
                         f"   - 🌍 *Realm:* {m.get('region')} | *Verified Status:* 🛡️ {m.get('verificationStatus')}\n" + \
                         f"   - 📝 {m.get('description', '')[:130]}...\n\n"
            reply += "▶ *Click any card in the Media Gallery to stream with responsive embedding or watch on YouTube.*"
            return {
                "reply": reply,
                "action": {"type": "SWITCH_LAYER", "layer": "media"},
                "suggested_prompts": [
                    "Watch Maitri & Bharati Odyssey",
                    "Watch Himadri Arctic Video",
                    "Inspect Satellite Radar"
                ],
                "persona": persona
            }

        # 4. Station keyword matching
        target_station = None
        for s in db["stations"]:
            if s["id"] in message or s["name"].lower() in message:
                target_station = s
                break

        if not target_station:
            if "maitri 2" in message or "maitri ii" in message or "maitri-ii" in message:
                target_station = next((s for s in db["stations"] if s["id"] == "maitri_2"), None)
            elif "gangotri" in message:
                target_station = next((s for s in db["stations"] if s["id"] == "dakshin_gangotri"), None)
            elif "mooring" in message or "underwater" in message:
                target_station = next((s for s in db["stations"] if s["id"] == "indarc"), None)
            elif "himalaya" in message or "spiti" in message or "third pole" in message:
                target_station = next((s for s in db["stations"] if s["id"] == "himansh"), None)
            elif "ship" in message or "vessel" in message:
                target_station = next((s for s in db["stations"] if s["id"] == "orv_sagar_kanya"), None)

        if target_station:
            s_name = target_station["name"]
            coords = target_station["coordinates"]
            loc = target_station["location"]
            overview = target_station["overview"]
            past = target_station.get("past_research", {})
            present = target_station.get("present_research", {})
            future = target_station.get("future_research", {})

            action = {
                "type": "FLY_TO_STATION",
                "stationId": target_station["id"],
                "coordinates": coords,
                "name": s_name,
                "zoom": 10 if target_station.get("region") != "arctic" else 11,
                "openDossier": True
            }

            map_status = f"📍 *Navigated interactive polar map to **{s_name}** ({coords[0]:.2f}°, {coords[1]:.2f}°) and opened verified research dossier!*\n\n"

            if persona == "student":
                reply = (
                    f"{map_status}"
                    f"### 🧊 Explore {s_name} (CryoLearn Student Guide)\n\n"
                    f"{overview}\n\n"
                    f"**Quick Scientific Facts:**\n"
                    f"- **Location:** {loc}\n"
                    f"- **Active Study:** {present.get('focus_areas', ['Atmospheric monitoring'])[0]}\n"
                    f"- **Cool Discovery:** {past.get('discoveries', 'Critical paleoclimate baseline data')}\n\n"
                    f"💡 *Student Tip: Try the Ice Core Depth Simulator or take the Polar Science Quiz in CryoLearn!*"
                )
                suggested = [
                    f"How do scientists survive at {s_name}?",
                    "Take the CryoLearn Quiz",
                    "How can an Indian student go to Antarctica?",
                    "Show other Arctic stations"
                ]
            elif persona == "teacher":
                reply = (
                    f"{map_status}"
                    f"### 🍎 Educational Summary: {s_name} (CryoTeach Alignment)\n\n"
                    f"{overview}\n\n"
                    f"**Classroom Concepts to Teach with {s_name}:**\n"
                    f"1. **Core Science:** {present.get('focus_areas', ['Atmospheric chemistry'])[0]}\n"
                    f"2. **Sensors:** Uses {', '.join(present.get('active_instruments', ['Meteorological tower'])[:2])}.\n"
                    f"3. **Curriculum Alignment:** Aligns with High School & Middle School units on radiation balance, cryosphere retreat, and monsoon teleconnections.\n\n"
                    f"📋 *Check CryoTeach for complete printable lesson modules and the interactive Albedo Simulator!*"
                )
                suggested = [
                    "Show Albedo Lab Experiment instructions",
                    "What lesson plans are available for Class 9-12?",
                    "Explain Indian Antarctic Act 2022",
                    "Explore IndARC Moored Observatory"
                ]
            elif persona == "researcher":
                reply = (
                    f"{map_status}"
                    f"### 🔬 Scientific Facility Briefing: {s_name}\n\n"
                    f"**Facility Overview:** {overview}\n\n"
                    f"**Active Research Focus Areas:**\n"
                    + "\n".join([f"- {area}" for area in present.get('focus_areas', [])[:3]]) + "\n\n"
                    f"**Sensor Suite:**\n"
                    + "\n".join([f"- `{inst}`" for inst in present.get('active_instruments', [])[:3]]) + "\n\n"
                    f"📊 *Open Data: Check CryoResearch to query sensor records or export datasets in CSV format.*"
                )
                suggested = [
                    f"Download dataset for {s_name}",
                    "How to submit a research proposal to NCPOR?",
                    "NPDC Data Submission Guide",
                    "Show Maitri-II engineering specs"
                ]
            else:
                reply = (
                    f"{map_status}"
                    f"### 🌐 {s_name} Overview\n\n"
                    f"{overview}\n\n"
                    f"Operating under the National Centre for Polar and Ocean Research (NCPOR), Ministry of Earth Sciences, Govt. of India."
                )
                suggested = [
                    f"What research happens at {s_name}?",
                    "Show latest polar research updates",
                    "Fly to Bharati (Antarctica)",
                    "Fly to Himadri (Arctic)"
                ]

            return {
                "reply": reply,
                "action": action,
                "suggested_prompts": suggested,
                "persona": persona
            }

        # Fallback general answer
        return {
            "reply": f"❄️ **CryoVerse Polar Knowledge Engine**\n\n"
                     f"India operates world-class polar science outposts across:\n"
                     f"- **Antarctica:** Bharati, Maitri, upcoming Maitri-II, and historic Dakshin Gangotri.\n"
                     f"- **Arctic:** Himadri Station, IndARC subsea moored observatory, and Gruvebadet atmospheric lab.\n"
                     f"- **Himalayas (Third Pole):** Himansh high-altitude observatory at 4,080m.\n\n"
                     f"Ask me about any station, research paper, or click a suggestion below!",
            "action": None,
            "suggested_prompts": [
                "What is the latest polar research update?",
                "Give me research papers about Arctic climate",
                "Take me to Himadri Station in the Arctic",
                "Take me to Bharati Station in Antarctica",
                "Show Albedo Lab Experiment"
            ],
            "persona": persona
        }

    def send_json_response(self, data):
        content = json.dumps(data, indent=2, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(content)

    def send_json_error(self, code, message):
        content = json.dumps({"error": message, "code": code}).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(content)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

def run_server():
    os.chdir(STATIC_DIR)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("", PORT), CryoVerseHandler) as httpd:
        print(f"[CryoVerse] Polar Science Portal Server running at http://localhost:{PORT}")
        print(f"[CryoVerse] Serving files from: {STATIC_DIR}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server.")
            httpd.server_close()

if __name__ == "__main__":
    run_server()
