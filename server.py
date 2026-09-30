#!/usr/bin/env python3
"""
CryoVerse - Polar Science Portal & AI Guide Backend Server
Serves static frontend assets and provides RESTful endpoints for
CryoBot AI assistant, station telemetry feeds, expeditions, datasets, and CSV export.
"""

import http.server
import socketserver
import json
import os
import sys
import urllib.parse
import math
import random
import time
from datetime import datetime

# Configure UTF-8 for Windows console
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

PORT = 8080
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")

# Load local JSON databases
def load_json(filename):
    path = os.path.join(STATIC_DIR, "data", filename)
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        print(f"Error loading {filename}: {e}")
        return []

STATIONS_DATA = load_json("stations.json")
EXPEDITIONS_DATA = load_json("expeditions.json")
DATASETS_DATA = load_json("datasets.json")
CURRICULUM_DATA = load_json("curriculum.json")
MEDIA_DATA = load_json("media.json")
DOCUMENTS_DATA = load_json("documents.json")

class CryoVerseHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=STATIC_DIR, **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        # API routing
        if path == "/api/stations":
            self.send_json_response(STATIONS_DATA)
            return

        elif path.startswith("/api/stations/"):
            station_id = path.split("/")[-1]
            station = next((s for s in STATIONS_DATA if s["id"] == station_id), None)
            if station:
                self.send_json_response(station)
            else:
                self.send_json_error(404, f"Station '{station_id}' not found.")
            return

        elif path == "/api/expeditions":
            category = query.get("category", [None])[0]
            if category:
                filtered = [e for e in EXPEDITIONS_DATA if e.get("category") == category]
                self.send_json_response(filtered)
            else:
                self.send_json_response(EXPEDITIONS_DATA)
            return

        elif path == "/api/datasets":
            station_id = query.get("station", [None])[0]
            if station_id:
                filtered = [d for d in DATASETS_DATA if d.get("station_id") == station_id]
                self.send_json_response(filtered)
            else:
                self.send_json_response(DATASETS_DATA)
            return

        elif path == "/api/media":
            category = query.get("category", [None])[0]
            if category and category != "all":
                filtered = [m for m in MEDIA_DATA if m.get("category", "").lower() == category.lower()]
                self.send_json_response(filtered)
            else:
                self.send_json_response(MEDIA_DATA)
            return

        elif path == "/api/documents":
            category = query.get("category", [None])[0]
            region = query.get("region", [None])[0]
            res = DOCUMENTS_DATA
            if category and category != "all":
                res = [d for d in res if d.get("category", "").lower() == category.lower()]
            if region and region != "all":
                res = [d for d in res if d.get("region", "").lower() == region.lower()]
            self.send_json_response(res)
            return

        elif path == "/api/datasets/export":
            dataset_id = query.get("id", [None])[0]
            ds = next((d for d in DATASETS_DATA if d["id"] == dataset_id), None)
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
            telemetry = self.generate_live_telemetry(station_id)
            self.send_json_response(telemetry)
            return

        elif path == "/api/stats":
            stats = {
                "total_stations": len(STATIONS_DATA),
                "operational_stations": len([s for s in STATIONS_DATA if "Operational" in s.get("status", "")]),
                "total_expeditions": len(EXPEDITIONS_DATA),
                "antarctic_expeditions": 44,
                "arctic_expeditions": 17,
                "years_in_antarctica": datetime.now().year - 1981,
                "years_in_arctic": datetime.now().year - 2007,
                "deepest_subsea_mooring_depth_m": 192,
                "highest_cryosphere_altitude_m": 4080,
                "scientific_papers_published": 1420,
                "coldest_recorded_temp_c": -89.2
            }
            self.send_json_response(stats)
            return

        # Serve static file
        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/chat":
            content_length = int(self.headers.get("Content-Length", 0))
            post_body = self.rfile.read(content_length)
            try:
                data = json.loads(post_body.decode("utf-8"))
            except Exception:
                self.send_json_error(400, "Invalid JSON payload")
                return

            response = self.process_chatbot_query(data)
            self.send_json_response(response)
            return

        self.send_json_error(404, "Endpoint not found")

    def generate_live_telemetry(self, station_id):
        station = next((s for s in STATIONS_DATA if s["id"] == station_id), None)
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
            "timestamp": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC"),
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

    def process_chatbot_query(self, req):
        """
        Intelligent polar assistant response engine.
        Parses intent, user persona (Student/Teacher/Researcher),
        regional preferences (Arctic/Antarctic/Himalayas),
        matches stations, and triggers map actions!
        """
        message = req.get("message", "").strip().lower()
        persona = req.get("persona", "general") # student, teacher, researcher, general
        region_pref = req.get("region_pref", "all")
        history = req.get("history", [])

        # Check for interactive preferences questionnaire triggers
        if not message or message in ["hi", "hello", "hey", "start", "welcome", "help"]:
            return {
                "reply": "❄️ **Namaste & Welcome to CryoVerse!** I am **CryoBot**, your interactive AI Polar Science Guide for India's Arctic, Antarctic, and Himalayan expeditions.\n\nTo tailor our scientific expedition together, **tell me about yourself**:\n\n1. **What is your role?** *(Student, Teacher, or Researcher?)*\n2. **Which polar realm interests you most?** *(The frozen Arctic, Antarctic blizzards, or the Himalayan 'Third Pole'?)*\n\nOr click any of the quick suggestions below, or tell me to fly anywhere on the map!",
                "action": None,
                "suggested_prompts": [
                    "I am a Student interested in Antarctica",
                    "I am a Teacher looking for lesson plans",
                    "I am a Researcher studying Arctic climate",
                    "Take me to Himadri Station in the Arctic",
                    "Show Bharati past vs future research",
                    "What is the IndARC moored observatory?"
                ]
            }

        # Analyze persona updates
        if "student" in message:
            persona = "student"
        elif "teacher" in message or "educator" in message:
            persona = "teacher"
        elif "research" in message or "scientist" in message or "phd" in message:
            persona = "researcher"

        # Station keyword matching
        target_station = None
        action = None

        if "himadri" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "himadri"), None)
        elif "bharati" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "bharati"), None)
        elif "maitri 2" in message or "maitri ii" in message or "maitri-ii" in message or "new maitri" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "maitri_2"), None)
        elif "maitri" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "maitri"), None)
        elif "dakshin gangotri" in message or "gangotri" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "dakshin_gangotri"), None)
        elif "indarc" in message or "underwater" in message or "mooring" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "indarc"), None)
        elif "gruvebadet" in message or "aerosol" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "gruvebadet"), None)
        elif "himansh" in message or "himalaya" in message or "third pole" in message or "spiti" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "himansh"), None)
        elif "sagar kanya" in message or "ship" in message or "vessel" in message or "fleet" in message:
            target_station = next((s for s in STATIONS_DATA if s["id"] == "orv_sagar_kanya"), None)

        if target_station:
            action = {
                "type": "FLY_TO_STATION",
                "stationId": target_station["id"],
                "coordinates": target_station["coordinates"],
                "name": target_station["name"],
                "region": target_station["region"],
                "zoom": 10 if target_station["region"] != "arctic" else 11,
                "openDossier": True
            }

        # Compose rich response tailored to persona
        reply = ""
        suggested_prompts = []

        if target_station:
            s_name = target_station["name"]
            s_id = target_station["id"]
            coords = target_station["coordinates"]
            loc = target_station["location"]
            overview = target_station["overview"]
            past = target_station["past_research"]
            present = target_station["present_research"]
            future = target_station["future_research"]
            proc = target_station["research_process"]

            # Fly map message
            map_status = f"📍 *I have navigated the interactive polar map to **{s_name}** ({coords[0]:.2f}°, {coords[1]:.2f}°) and opened its active research dossier!*\n\n"

            if persona == "student":
                reply = (
                    f"{map_status}"
                    f"### 🧊 Explore {s_name} (Student Discovery Guide)\n\n"
                    f"{overview}\n\n"
                    f"**Why this station is awesome:**\n"
                    f"- **Where is it?** Located at {loc}.\n"
                    f"- **Historic Milestone:** In {past['milestones'][0]['year']}, {past['milestones'][0]['title']} — {past['milestones'][0]['desc']}\n"
                    f"- **Cool Discovery:** {past['discoveries']}\n"
                    f"- **What scientists are doing right now:** {present['focus_areas'][0]}\n"
                    f"- **Future Mission:** {future['roadmap'][0]}\n\n"
                    f"💡 *Student Tip: Try testing the interactive Ice Core Simulator or taking the Polar Science Quiz in CryoLearn!*"
                )
                suggested_prompts = [
                    f"How do scientists survive at {s_name}?",
                    "Take me to the CryoLearn Quiz",
                    "How can an Indian student go to Antarctica?",
                    "Show other Arctic stations"
                ]
            elif persona == "teacher":
                reply = (
                    f"{map_status}"
                    f"### 🍎 Educational Deep Dive: {s_name} (CryoTeach Alignment)\n\n"
                    f"{overview}\n\n"
                    f"**Key Classroom Concepts to Teach with {s_name}:**\n"
                    f"1. **Core Science:** {present['focus_areas'][0]}\n"
                    f"2. **Methodology & Instruments:** Uses {present['active_instruments'][0]} and {present['active_instruments'][1]}.\n"
                    f"3. **Curriculum Links:** Aligns with High School & Middle School STEM units on climate feedback loops, Earth radiation balance, and plate tectonics.\n"
                    f"4. **Classroom Demonstration:** Use our **Albedo Experiment Simulator** in the CryoTeach tab to show how ice retreat around {s_name} amplifies regional warming.\n\n"
                    f"📋 *Teacher Tip: Download complete lesson plans and printable student lab worksheets directly from the CryoTeach module!*"
                )
                suggested_prompts = [
                    "Show Albedo Lab Experiment instructions",
                    "What lesson plans are available for Class 9-12?",
                    "Explain Sea Ice vs Land Ice experiment",
                    "Explore IndARC Moored Observatory"
                ]
            elif persona == "researcher":
                reply = (
                    f"{map_status}"
                    f"### 🔬 Scientific Research Briefing: {s_name}\n\n"
                    f"**Facility Overview:** {overview}\n\n"
                    f"**Active Research Pillars:**\n"
                    + "\n".join([f"- **{area.split(':')[0]}**: {area.split(':')[1] if ':' in area else area}" for area in present['focus_areas'][:3]]) + "\n\n"
                    f"**Instrumentation Suite:**\n"
                    + "\n".join([f"- `{inst}`" for inst in present['active_instruments'][:3]]) + "\n\n"
                    f"**Telemetry & Data Conduits:** {proc['telemetry']}\n\n"
                    f"**Decadal Science Roadmap:**\n"
                    + "\n".join([f"- {r}" for r in future['roadmap'][:2]]) + "\n\n"
                    f"📊 *Open Data: Check the CryoResearch tab to query live sensor series or download research datasets in CSV format.*"
                )
                suggested_prompts = [
                    f"Download dataset for {s_name}",
                    "How to submit a research proposal to NCPOR?",
                    "What is the Madrid Protocol compliance process?",
                    "Show Maitri-II engineering specs"
                ]
            else: # General
                reply = (
                    f"{map_status}"
                    f"### 🌐 {s_name}\n\n"
                    f"**Location:** {loc} | **Elevation:** {target_station['elevation']} | **Status:** {target_station['status']}\n\n"
                    f"{overview}\n\n"
                    f"**Past Achievements:**\n"
                    f"- {past['milestones'][-1]['year']}: {past['milestones'][-1]['title']} ({past['milestones'][-1]['desc']})\n\n"
                    f"**Present Activities:**\n"
                    f"- {present['focus_areas'][0]}\n\n"
                    f"**Future Roadmap:**\n"
                    f"- {future['roadmap'][0]}\n\n"
                    f"Select the tabs above (**CryoLearn**, **CryoTeach**, or **CryoResearch**) to dive into specialized tools for students, educators, and scientists!"
                )
                suggested_prompts = [
                    f"Tell me about past research at {s_name}",
                    f"What instruments are active at {s_name}?",
                    "Fly to IndARC Arctic Mooring",
                    "Show India's expedition history"
                ]

        elif "how can a student" in message or "career" in message or "join" in message or "visit" in message or "internship" in message:
            action = {"type": "SWITCH_LAYER", "layer": "cryolearn"}
            reply = (
                "### 🎓 How Indian Students Can Enter Polar Science & Join Expeditions\n\n"
                "India provides structured academic pathways through the **National Centre for Polar and Ocean Research (NCPOR)** and the **Ministry of Earth Sciences (MoES)**:\n\n"
                "1. **Academic Pathways:**\n"
                "   - **Undergraduate & Postgraduate:** Degrees in Earth Sciences, Oceanography, Atmospheric Physics, Geophysics, Environmental Engineering, or Polar Microbiology (from institutions like IITs, IISc, JNU, Goa University, BHU, CUSAT).\n"
                "   - **Research Fellowships:** Qualify for CSIR-UGC NET (JRF) or GATE to join NCPOR Goa as a Junior Research Fellow.\n\n"
                "2. **NCPOR Summer & Winter Student Internships:**\n"
                "   - Open to M.Sc. / M.Tech students for 2 to 6-month dissertations at NCPOR Goa working with polar ice cores and satellite telemetry.\n\n"
                "3. **Joining the Indian Antarctic or Arctic Expedition as a Young Scientist:**\n"
                "   - NCPOR issues an annual **Call for Research Proposals** every April-May.\n"
                "   - Young researchers whose scientific projects are accepted undergo rigorous medical tests at AIIMS New Delhi and mountain/snow survival acclimatization with the Indo-Tibetan Border Police (ITBP) in Auli, Uttarakhand.\n\n"
                "👉 *I have switched to the **CryoLearn** tab for you to explore the Student Career Navigator and Interactive Badges!*"
            )
            suggested_prompts = [
                "Take the Polar Science Quiz",
                "Explore Ice Core Climate Simulator",
                "Take me to Bharati Station",
                "What is Maitri-II?"
            ]

        elif "albedo" in message or "lesson" in message or "teach" in message or "curriculum" in message or "experiment" in message:
            action = {"type": "SWITCH_LAYER", "layer": "cryoteach"}
            reply = (
                "### 🍎 Welcome to CryoTeach (Educator & Teaching Suite)\n\n"
                "I have opened the **CryoTeach Layer** for you! Here you can access:\n\n"
                "1. **Interactive Albedo Simulator:** Real-time visual sandbox demonstrating the runaway warming feedback loop of vanishing ice.\n"
                "2. **Hands-On Classroom Experiments:**\n"
                "   - *The Great Albedo Test* (black vs white surface absorption)\n"
                "   - *Sea Ice vs. Land Ice* (why continental melting causes sea-level rise while sea ice does not)\n"
                "   - *Thermohaline Conveyor Belt* (brine rejection and deep ocean circulation)\n"
                "3. **Curriculum Modules:** Aligned with Middle School (Classes 6-8), High School (Classes 9-12), and College STEM standards with printable lecture slides and rubrics."
            )
            suggested_prompts = [
                "How does the Albedo Simulator work?",
                "Give me the Sea Ice vs Land Ice instructions",
                "Show Himansh station in the Himalayas",
                "What are the Class 9-12 modules?"
            ]

        elif "proposal" in message or "dataset" in message or "csv" in message or "research" in message or "npdc" in message or "madrid" in message:
            action = {"type": "SWITCH_LAYER", "layer": "cryoresearch"}
            reply = (
                "### 🔬 Welcome to CryoResearch (Scientific Data & Expedition Gateway)\n\n"
                "I have opened the **CryoResearch Layer**! In this portal you can:\n\n"
                "1. **Explore & Export Polar Datasets:** High-frequency records from Himadri, Maitri, Bharati, IndARC, and Himansh across meteorology, black carbon, ozone columns, and glaciology (all exportable as CSV/JSON).\n"
                "2. **Expedition Proposal Guidelines:** Detailed logistics protocols for the Indian Antarctic Expeditions (IAE) and Indian Arctic Expeditions, including Comprehensive Environmental Evaluation (CEE) under the **Madrid Protocol** and the **Indian Antarctic Act 2022**.\n"
                "3. **Goa Ice Core Repository:** Specs on NCPOR's state-of-the-art cold storage holding kilometers of pristine polar ice cores at -20°C."
            )
            suggested_prompts = [
                "Download Himadri Black Carbon CSV",
                "Show Bharati Katabatic Wind data",
                "What is the Indian Antarctic Act 2022?",
                "Fly to IndARC Mooring on the Map"
            ]

        elif "arctic" in message:
            action = {
                "type": "FLY_TO_STATION",
                "stationId": "himadri",
                "coordinates": [78.9236, 11.9281],
                "name": "Himadri Research Station",
                "region": "arctic",
                "zoom": 6,
                "openDossier": True
            }
            reply = (
                "### 🧭 India in the Arctic (The Northern Cryosphere)\n\n"
                "India's Arctic research is centered in **Ny-Ålesund, Svalbard, Norway** at 79°N latitude:\n\n"
                "1. **Himadri Station (2008-present):** Permanent research base operating year-round through the polar night.\n"
                "2. **IndARC Moored Observatory (2014-present):** Subsea sensory mooring at 192m depth inside Kongsfjorden.\n"
                "3. **Gruvebadet Atmospheric Lab:** Cutting-edge aerosol, black carbon, and trace gas sampling.\n\n"
                "**Crucial Goal:** Understanding how Arctic warming weakens the polar jet stream and triggers erratic precipitation patterns during the Indian Summer Monsoon!\n\n"
                "📍 *I have panned the interactive map to Svalbard in the Arctic for you.*"
            )
            suggested_prompts = [
                "Fly to IndARC Mooring",
                "Show Gruvebadet Atmospheric Lab",
                "Explain Arctic Amplification",
                "Take me to Antarctica"
            ]

        elif "antarctic" in message:
            action = {
                "type": "FLY_TO_STATION",
                "stationId": "bharati",
                "coordinates": [-69.4078, 76.1872],
                "name": "Bharati Research Station",
                "region": "antarctic",
                "zoom": 4,
                "openDossier": True
            }
            reply = (
                "### 🐧 India in Antarctica (The White Continent)\n\n"
                "India has maintained an unbroken scientific presence in Antarctica since January 1982:\n\n"
                "1. **Dakshin Gangotri (1983-1990):** India's first permanent base on the ice shelf, now a historic monument (HSM-44).\n"
                "2. **Maitri (1989-present):** Located on rocky bedrock in Schirmacher Oasis beside Lake Priyadarshini.\n"
                "3. **Bharati (2012-present):** Ultra-modern aerodynamic station in Larsemann Hills connected to ISRO's satellite network.\n"
                "4. **Maitri-II (Upcoming):** Next-generation zero-emission station scheduled for commissioning by 2029-2030.\n\n"
                "📍 *I have focused the map onto Bharati station in East Antarctica.*"
            )
            suggested_prompts = [
                "Show Bharati live telemetry",
                "Tell me about Dakshin Gangotri history",
                "What is Maitri-II?",
                "Fly to Himadri in the Arctic"
            ]

        else:
            # Fallback natural language answer
            reply = (
                f"### ❄️ Polar Science Intelligence: CryoBot\n\n"
                f"You asked: *\"{req.get('message', '')}\"*\n\n"
                f"India's polar program is managed by the **National Centre for Polar and Ocean Research (NCPOR)** in Goa under the **Ministry of Earth Sciences (MoES)**. India operates world-class research facilities across three polar domains:\n\n"
                f"1. **Arctic:** Himadri Station, IndARC Moored Observatory, Gruvebadet Laboratory (Ny-Ålesund, Svalbard).\n"
                f"2. **Antarctica:** Bharati (Larsemann Hills), Maitri (Schirmacher Oasis), Dakshin Gangotri (Historic), and upcoming Maitri-II.\n"
                f"3. **Third Pole (Himalayas):** Himansh Station (Sutri Dhaka, Spiti Valley, 4,080m elevation).\n\n"
                f"Tell me which station you'd like to inspect, and I will instantly fly the map and load its past, present, and future scientific data!"
            )
            suggested_prompts = [
                "Fly to Himadri (Arctic)",
                "Fly to Bharati (Antarctica)",
                "Fly to Himansh (Himalayas)",
                "Open CryoLearn Quiz",
                "Open CryoTeach Lessons"
            ]

        return {
            "reply": reply,
            "action": action,
            "suggested_prompts": suggested_prompts,
            "persona": persona
        }

    def send_json_response(self, data):
        content = json.dumps(data, indent=2).encode("utf-8")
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
