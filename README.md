# CryoVerse — National Polar Science Portal of India

**CryoVerse** is an encyclopedic polar science portal and interactive digital gateway encompassing India's polar research across the **Arctic**, **Antarctica**, and the **Himalayan Third Pole**. Built under the guidance of the scientific mandate of the **National Centre for Polar and Ocean Research (NCPOR)** and the **Ministry of Earth Sciences (MoES)**, Government of India.

---

## 🌟 Key Architecture & Features

### 1. Interactive Polar Command Center & Geospatial Mapping
- **Multi-Polar Projections & Focus**: Seamlessly toggles between the High Arctic (Svalbard 79°N), Antarctica (Larsemann Hills & Schirmacher Oasis 70°S), and the Himalayan Third Pole (Chandra Basin, 4,080m elevation).
- **Comprehensive Station Network**:
  - ❄️ **Himadri** (India's Permanent Arctic Research Station, Ny-Ålesund, Svalbard — year-round operations).
  - 🐧 **Bharati** (India's cutting-edge East Antarctic station in Larsemann Hills, connected with real-time ISRO satellite ground stations).
  - 🏕️ **Maitri** (India's second permanent Antarctic station in Schirmacher Oasis beside freshwater Lake Priyadarshini).
  - 🏛️ **Dakshin Gangotri** (India's historic first station from 1983, preserved under the Antarctic Treaty as Historic Site & Monument HSM-44).
  - 🌊 **IndARC** (India's multi-sensor underwater moored observatory anchored at 192m depth in Kongsfjorden fjord).
  - 🌫️ **Gruvebadet Atmospheric Laboratory** (Specialized clean-air aerosol & black carbon profiling station).
  - 🏔️ **Himansh** (High-altitude cryosphere observatory at 4,080m elevation in Sutri Dhaka, Spiti Valley, monitoring Western Himalayan benchmark glaciers).
  - 🚀 **Maitri-II** (India's upcoming next-generation zero-emission Antarctic research facility).
  - 🚢 **Polar Fleet & ORV Sagar Kanya** (Oceanographic research vessel leading Southern Ocean expeditions).
- **In-Depth Station Research Dossiers**:
  - **Overview & Live Telemetry**: Dynamic sensory readings (air temp, wind speed, barometric pressure, total column ozone, UV index, solar radiation) with a 24-hour interactive trendline chart.
  - **Past Researches**: Founding expeditions, historic milestones, and breakthroughs.
  - **Present Researches**: Ongoing campaigns, sensor suite specifications, and collaborating institutes.
  - **Future Researches**: Decadal scientific roadmaps (2026-2035) and regional climate simulations.
  - **Methodology & Process**: Extreme cold sampling techniques, satellite uplinks to NRSC/ISRO Hyderabad, and ice core preservation.

---

### 2. The Three Specialized Persona Layers

#### 🎓 Layer 1: CryoLearn (For Students)
- **Interactive Ice Core Paleoclimate Machine**: Slide from 0 to 3,200 meters depth into the polar ice cap to examine ancient trapped atmospheric air bubbles from 800,000 years BP (tracking CO2 ppm, temperature anomalies, and glacial epochs).
- **Polar Science & Survival Challenge**: Gamified multiple-choice quiz with explanations, instant score tracking, and confetti celebrations.
- **Explorer Badge Shelf**: Unlock badges ("Polar Rookie", "Frost Navigator", "Master Glaciologist").
- **Polar Wildlife & Extremophiles**: Interactive biological profiles (Emperor Penguins, Arctic Terns, Antarctic Krill, *Planococcus antarcticus*).
- **Day in the Life of a Polar Scientist**: Extreme 4-layer gear breakdown, 4,500 kcal high-calorie polar nutrition, and blizzard condition-1 lifelines.
- **Student Career Navigator**: 5-step roadmap detailing how Indian students (10th/12th, B.Sc/M.Sc, CSIR-UGC NET, NCPOR internships) can qualify for expeditions, pass AIIMS medicals, and complete ITBP Auli mountaineering survival training.

#### 🍎 Layer 2: CryoTeach (For Teachers & Educators)
- **Interactive Planetary Albedo Sandbox**: Real-time slider adjusting polar ice cover % to compute average planetary albedo, solar radiation absorbed (W/m²), equilibrium temperature shifts, and runaway warming feedback loops.
- **Curriculum-Aligned Lesson Plans**: Tailored modules for Middle School (Classes 6-8), High School (Classes 9-12), and College/University STEM standards.
- **Hands-On Classroom Experiments**:
  - *The Great Albedo Experiment* (White snow vs. dark ocean thermal absorption).
  - *Sea Ice vs. Land Ice: Archimedes & Sea-Level Rise* (Floating ice vs. continental ice sheets).
  - *The Global Thermohaline Conveyor Belt* (Brine rejection and deep ocean circulation).
- Printable slide outlines, discussion prompts, and assessment rubrics.

#### 🔬 Layer 3: CryoResearch (For Scientists & Researchers)
- **Open Polar Datasets Explorer**: High-frequency meteorological, black carbon, ozone column, and glacier mass balance time series with real-time filters and **one-click CSV Export**.
- **NCPOR Expedition Proposal Guide**: Timeline for the annual call for research proposals, scientific vetting, logistics planning, and berth allocation.
- **Madrid Protocol & Indian Antarctic Act 2022**: Comprehensive Environmental Evaluation (CEE) and legal regulations governing Indian polar operations.
- **Goa Ice Core Laboratory & Cryo-Repository**: Technical specs on NCPOR's -20°C and -50°C cleanroom freezers housing kilometers of ice cores.

---

### 3. Intelligent CryoBot AI Polar Guide & Map Pilot
- **Persona-Driven Dialogues**: Automatically queries user needs (*"Are you a Student, Teacher, or Researcher?"*) and tailors depth, recommendations, and prompts accordingly.
- **Dynamic Map Coordination**: When discussing any station or polar region, CryoBot automatically commands the interactive Leaflet map to **fly to that station**, focus on it, and open its research dossier.
- **Interactive Action Tags & Quick Chips**: Clickable prompt chips for rapid navigation and discovery.

---

### 4. Ambient Sensory Audio Synthesizer
- Built using the **HTML5 Web Audio API** with algorithmic pink noise and resonant bandpass filter modulation to generate a soothing, authentic polar wind and blizzard atmosphere with zero external audio assets!

---

## 🚀 Running the Portal Locally

The portal is completely self-contained with a zero-dependency Python backend server:

```powershell
cd C:\Users\DELL\.gemini\antigravity\scratch\cryoverse
python server.py
```

Open your browser to:
👉 **http://localhost:8080**

### Available REST Endpoints:
- `GET /api/stations` — All station metadata and research timelines.
- `GET /api/stations/<id>` — Specific station details.
- `GET /api/expeditions` — Indian Antarctic, Arctic, and Southern Ocean expedition histories.
- `GET /api/datasets` — Open polar research datasets.
- `GET /api/datasets/export?id=<id>&format=csv` — Download scientific dataset as CSV.
- `GET /api/telemetry/live?station=<id>` — Real-time telemetry feed with micro-fluctuations.
- `POST /api/chat` — CryoBot conversational AI engine with map coordination actions.
