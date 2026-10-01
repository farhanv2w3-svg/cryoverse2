import os
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib import colors

DOCS_DIR = os.path.join(os.path.dirname(__file__), "static", "docs")
os.makedirs(DOCS_DIR, exist_ok=True)

styles = getSampleStyleSheet()

title_style = ParagraphStyle(
    'DocTitle',
    parent=styles['Heading1'],
    fontSize=18,
    leading=22,
    textColor=colors.HexColor('#0f172a'),
    spaceAfter=8
)
subtitle_style = ParagraphStyle(
    'DocSubTitle',
    parent=styles['Normal'],
    fontSize=11,
    leading=15,
    textColor=colors.HexColor('#0284c7'),
    fontName='Helvetica-Bold',
    spaceAfter=12
)
meta_style = ParagraphStyle(
    'DocMeta',
    parent=styles['Normal'],
    fontSize=9,
    leading=13,
    textColor=colors.HexColor('#475569')
)
body_style = ParagraphStyle(
    'DocBody',
    parent=styles['Normal'],
    fontSize=10,
    leading=15,
    textColor=colors.HexColor('#1e293b'),
    spaceAfter=10
)
heading_style = ParagraphStyle(
    'DocHeading',
    parent=styles['Heading2'],
    fontSize=13,
    leading=17,
    textColor=colors.HexColor('#0369a1'),
    spaceBefore=12,
    spaceAfter=6
)

def build_pdf(filename, title, subtitle, meta_dict, sections):
    filepath = os.path.join(DOCS_DIR, filename)
    doc = SimpleDocTemplate(
        filepath,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54
    )
    story = []

    # Header
    story.append(Paragraph("<b>NATIONAL POLAR SCIENCE REPOSITORY • CRYOVERSE</b>", ParagraphStyle('HeaderTop', parent=styles['Normal'], fontSize=8, textColor=colors.HexColor('#64748b'), spaceAfter=4)))
    story.append(Paragraph("Ministry of Earth Sciences (MoES) • National Centre for Polar and Ocean Research (NCPOR)", ParagraphStyle('HeaderSub', parent=styles['Normal'], fontSize=8, textColor=colors.HexColor('#94a3b8'), spaceAfter=14)))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#0284c7'), spaceAfter=14))

    # Title & Subtitle
    story.append(Paragraph(title, title_style))
    if subtitle:
        story.append(Paragraph(subtitle, subtitle_style))

    # Metadata Table
    meta_data = []
    for k, v in meta_dict.items():
        meta_data.append([
            Paragraph(f"<b>{k}:</b>", meta_style),
            Paragraph(str(v), meta_style)
        ])
    
    t = Table(meta_data, colWidths=[130, 370])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t)
    story.append(Spacer(1, 14))

    # Sections
    for sec_title, sec_content in sections:
        story.append(Paragraph(sec_title, heading_style))
        story.append(Paragraph(sec_content, body_style))

    # Footer note
    story.append(Spacer(1, 14))
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor('#cbd5e1'), spaceAfter=8))
    story.append(Paragraph("<i>This document is part of the CryoVerse Polar Science Knowledge System. Verified under NCPOR/MoES scientific repository guidelines.</i>", ParagraphStyle('Foot', parent=styles['Normal'], fontSize=8, textColor=colors.HexColor('#94a3b8'))))

    doc.build(story)
    print(f"Generated: {filename} ({os.path.getsize(filepath)} bytes)")

# 1. Indian Antarctic Act 2022
build_pdf(
    "indian_antarctic_act_2022.pdf",
    "The Indian Antarctic Act, 2022",
    "Act No. 13 of 2022 — Enacted by the Parliament of India",
    {
        "Issuing Authority": "Ministry of Law and Justice (Legislative Department) & MoES",
        "Date of Enactment": "6th August, 2022",
        "Jurisdiction": "Maitri, Bharati, Dakshin Gangotri & Designated Indian Polar Vessels",
        "International Treaties": "Antarctic Treaty (1959), Madrid Protocol (1991), CCAMLR (1980)",
        "Repository Reference": "NCPOR-LEGAL-2022-ACT13"
    },
    [
        ("1. Statement of Objects and Reasons",
         "The Indian Antarctic Act, 2022 was enacted to provide a comprehensive domestic statutory framework for the regulation of Indian scientific expeditions, activities, and research stations in Antarctica. India has been an active Consultative Party to the Antarctic Treaty since 1983. The Act incorporates India's binding international obligations under the Antarctic Treaty System, ensuring the continent remains dedicated exclusively to peaceful scientific research and environmental conservation."),
        ("2. Prohibitions and Penal Sanctions",
         "The Act strictly prohibits commercial mining, mineral exploration, nuclear testing, and disposal of radioactive wastes in the Antarctic environment. Section 4 prohibits the introduction of non-native plant or animal species, soil, or harmful microorganisms into the Antarctic ecosystem without written permits issued by the Committee on Antarctic Governance and Environmental Protection."),
        ("3. Regulatory Permits and Station Governance",
         "All vessels, aircraft, scientific personnel, and tourists embarking on Indian expeditions must obtain prior environmental permits. Station facilities including Bharati Station (Larsemann Hills) and Maitri Station (Schirmacher Oasis) are subject to stringent waste containerization and return mandates. All non-biodegradable and hazardous residues must be removed from the Antarctic Treaty area and returned to mainland ports."),
        ("4. Jurisdiction of Indian Courts",
         "Section 27 vests jurisdiction in designated High Courts and Session Courts of India over offences and civil liabilities committed by Indian nationals or within Indian installations and expeditions across the Antarctic continent.")
    ]
)

# 2. Arctic Amplification Paper
build_pdf(
    "arctic_monsoon_teleconnections.pdf",
    "Arctic Amplification and its Implication on the Indian Summer Monsoon",
    "Peer-Reviewed Research Synthesis • NCPOR Atmospheric & Cryosphere Group",
    {
        "Lead Authors": "Dr. Thamban Meloth, Dr. Rahul Mohan, Dr. Sourav Chatterjee et al.",
        "Institution": "National Centre for Polar and Ocean Research (NCPOR), Goa",
        "Journal Reference": "Journal of Climate / NCPOR Cryosphere Series",
        "DOI Identifier": "10.1016/j.jclim.2023.04.012",
        "Key Facility": "Himadri Station & Gruvebadet Atmospheric Laboratory (Ny-Ålesund, Svalbard, 79°N)"
    },
    [
        ("Abstract & Executive Summary",
         "This investigation correlates four decades of satellite passive microwave sea-ice concentrations with atmospheric reanalysis records (ERA5) and ground telemetry from India's Himadri Arctic Station. The findings demonstrate that accelerated autumn sea-ice decline in the Barents-Kara Sea region triggers anomalous stationary Rossby wave trains. These atmospheric planetary waves propagate equatorward into mid-latitudes, perturbing the upper-tropospheric subtropical westerly jet stream and modulating the frequency of monsoon depressions across Central India."),
        ("Observations at Himadri Station (79°N)",
         "Boundary-layer meteorological soundings and sunphotometer readings at Ny-Ålesund indicate an Arctic warming amplification rate roughly 3.5 to 4 times the global mean average. Enhanced surface sensible heat fluxes from open Arctic ocean waters during October-November modify geopotential height thickness, inducing cold surges into Central Asia and destabilizing the seasonal transition of the Indian Summer Monsoon (ISM)."),
        ("Implications for Climate Forecasting",
         "Incorporating real-time High Arctic sea-ice anomalies into India Meteorological Department (IMD) coupled dynamical seasonal forecast models improves the prediction skill of intraseasonal rainfall variations, drought spells, and extreme monsoon precipitation surges across the Indo-Gangetic basin.")
    ]
)

# 3. 44th IAE Operations Manual
build_pdf(
    "44_iae_logistics_manual.pdf",
    "44th Indian Antarctic Expedition (44-IAE) Logistics & Science Operations Manual",
    "Official Standard Operating Procedure (SOP) • Polar Logistics Wing",
    {
        "Published By": "National Centre for Polar and Ocean Research (NCPOR), Ministry of Earth Sciences",
        "Season": "2024-2025 Polar Campaign",
        "Operational Bases": "Maitri Station (Schirmacher Oasis) & Bharati Station (Larsemann Hills)",
        "Document Code": "NCPOR-IAE-MAN-2024-01",
        "Safety Standard": "Madrid Protocol Annex III / AIIMS Polar Triage Guidelines"
    },
    [
        ("1. Logistics Architecture and Transit Routes",
         "The 44th Indian Antarctic Expedition operates multimodal logistics through Cape Town, South Africa, deploying ice-class logistics vessel MV Vasiliy Golovnin alongside DROMLAN intercontinental airbridge flights to Novo Airfield runway. The manual establishes standard operating procedures for sea-ice offloading, fuel bunkering, container helicopter sling-loads, and tracked PistenBully traverse convoys."),
        ("2. Station Life, Safety and Whiteout Procedures",
         "Station personnel at Maitri and Bharati are governed by Condition 1, 2, and 3 weather categories. During Condition 1 blizzard whiteouts (winds exceeding 55 knots and zero visibility), all personnel are strictly restricted to station structures; perimeter lifelines and radio check-ins on VHF Channel 16 are mandatory."),
        ("3. Zero-Discharge Environmental Protection",
         "Pursuant to the Indian Antarctic Act 2022, station greywater is processed through biological membrane bioreactors (MBR). Solid waste is segregated into color-coded steel drum modules: hazardous/chemical (Red), recyclable metal/plastics (Blue), and bio-incinerable waste (Green), with mandatory cargo manifest tracking for return shipment to mainland India.")
    ]
)

# 4. Polar Science Student Activity Handbook
build_pdf(
    "polar_science_student_handbook.pdf",
    "CBSE Polar Science Student Activity Handbook: Frozen Realms & Climate Futures",
    "STEM Curriculum Outreach Publication • Classes 9 through 12",
    {
        "Publishers": "Ministry of Earth Sciences (MoES) & NCERT Science Outreach Cell",
        "Curriculum Focus": "Class 9-12 Physics, Chemistry, Biology & Earth Sciences",
        "ISBN": "978-81-7450-988-2",
        "Audience": "CryoLearn (Students) & CryoTeach (Educators)",
        "Target Competencies": "Planetary Albedo, Ice Core Paleoclimate, Extremophile Biology"
    },
    [
        ("Introduction to Polar Systems",
         "The Earth's cryosphere encompasses all regions where water exists in solid form: snowpack, continental ice sheets, sea ice, permafrost, and mountain glaciers. This handbook connects classroom physics and chemistry fundamentals to real-world scientific investigations carried out by Indian polar scientists at Bharati, Maitri, Himadri, and Himansh."),
        ("Classroom Experiment 1: The Albedo Effect",
         "Students investigate planetary feedback mechanisms by comparing solar radiation absorption on reflective ice (high albedo ~0.85) versus open ocean water (low albedo ~0.06). Using temperature probes and light sensors under standard desk lamps, students calculate thermal equilibrium differences, modeling how melting Arctic sea ice accelerates ocean heat uptake."),
        ("Classroom Experiment 2: Trapped Air Bubbles in Glacial Ice",
         "Demonstrates how paleoclimatologists reconstruct ancient atmospheres. Students dissolve simulated compressed ice samples in deoxygenated water and measure displaced gas volumes, discovering how atmospheric CO2 concentrations over the last 800,000 years are reconstructed from polar ice cores extracted by NCPOR at the Goa Ice Core Laboratory."),
        ("Career Pathways in Indian Polar Science",
         "Outlines research berth opportunities, university internships with NCPOR, and scientific career tracks spanning atmospheric chemistry, glaciology, oceanography, cold-hardy electronics, satellite remote sensing, and polar geology.")
    ]
)

# 5. WMO State of the Global Cryosphere Report
build_pdf(
    "wmo_state_of_cryosphere_report.pdf",
    "WMO State of the Global Cryosphere Assessment: Arctic, Antarctic & High Mountain Asia",
    "Global Synthesis Report • World Meteorological Organization",
    {
        "Issuing Body": "WMO Commission for Weather, Climate, Water & Environmental Services",
        "Publication Year": "2024",
        "Series Identifier": "WMO-No. 1342",
        "Regions Assessed": "Antarctic Ice Sheet, Arctic Basin, High Mountain Asia (Himalayas)",
        "Collaborating Networks": "Global Cryosphere Watch (GCW) & NCPOR"
    },
    [
        ("Executive Overview",
         "The World Meteorological Organization (WMO) annual decadal cryosphere synthesis report provides updated baseline indicators on ice sheet mass loss, mountain glacier balance, seasonal snow cover, and permafrost temperatures across planetary frozen realms."),
        ("Key Global Findings",
         "1. Antarctic Winter Sea Ice Extent: Recorded exceptional historical minimums during 2023-2024, tracking more than 1.5 million square kilometers below the 1991-2020 climatological mean.\n2. High Mountain Asia (Third Pole): Benchmark Himalayan glaciers experienced accelerated negative mass balances averaging -0.58 m w.e. per year, threatening long-term dry-season runoff across the Indus, Ganges, and Brahmaputra river systems.\n3. Arctic Permafrost Thawing: Borehole temperature arrays across high-latitude monitoring stations registered thermal warming of 0.2 to 0.5°C per decade, mobilizing ancient soil organic carbon stores."),
        ("Call for Sustained In-Situ Observatories",
         "The report emphasizes the critical necessity of sustaining year-round in-situ monitoring facilities like India's Himadri (Arctic), Bharati (Antarctica), and Himansh (Himalayas) to ground-truth satellite radar altimetry from Sentinel-3 and ICESat-2.")
    ]
)

# 6. NPDC Data Submission Guide
build_pdf(
    "npdc_data_submission_guidelines.pdf",
    "National Polar Data Centre (NPDC) Metadata Standard & Data Submission Guide",
    "Open Science Data Governance Manual • National Centre for Polar and Ocean Research",
    {
        "Governing Facility": "National Polar Data Centre (NPDC), Goa, India",
        "Version": "Version 3.2 (2024 Revision)",
        "Standards Compliance": "ISO 19115 Geospatial Metadata, FAIR Data Principles, NetCDF-CF",
        "Repository URL": "https://npdc.ncpor.res.in/",
        "Licensing": "Creative Commons Attribution 4.0 International (CC-BY 4.0)"
    },
    [
        ("1. Open Data Mandate",
         "All scientific projects funded by the Ministry of Earth Sciences (MoES) and executed under the Indian Antarctic, Arctic, Southern Ocean, and Himalayan programs are mandated to deposit observational and experimental datasets with the National Polar Data Centre (NPDC). Datasets enter an initial standard 12-month embargo period for primary publication before becoming globally open-access."),
        ("2. Standard Data Formats",
         "Continuous time-series measurements (such as IndARC oceanographic moorings and automatic weather stations) must be submitted in NetCDF-4 format adhering strictly to Climate and Forecast (CF-1.8) conventions. Tabular discrete geochemical and biological sampling records are accepted in UTF-8 delimited CSV format with comprehensive metadata headers."),
        ("3. Digital Object Identifier (DOI) Allocation",
         "Upon quality verification and metadata validation by NPDC curators, each dataset is assigned a permanent Digital Object Identifier (DOI) through DataCite, enabling proper academic citation and tracking in peer-reviewed scientific literature.")
    ]
)

# 7. Chhota Shigri Glacier Paper
build_pdf(
    "chhota_shigri_mass_balance.pdf",
    "Glacier Mass Balance and Hydrological Discharge of Chhota Shigri Glacier",
    "Two Decades of Continuous Monitoring in the Himalayan Third Pole",
    {
        "Authors": "Dr. Parmanand Sharma, Dr. Alagappan Ramanathan, Dr. Patrick Wagnon et al.",
        "Institutions": "NCPOR (Himalayan Cryosphere Group) & JNU Glaciology Unit",
        "Geographical Coordinates": "Chandra Basin, Lahaul-Spiti, Himachal Pradesh (32.28°N, 77.52°E)",
        "DOI Identifier": "10.1017/jog.2023.45",
        "Monitoring Station": "Himansh Research Station (Altitude: 4,080m a.s.l.)"
    },
    [
        ("Scientific Background",
         "Chhota Shigri Glacier is a benchmark valley glacier located in the Pir Panjal range of the Western Himalayas. Since 2002, continuous field glaciological mass balance measurements have been conducted using ablation stakes, snow pits, and geodetic Differential GPS (DGPS) surveys."),
        ("Key Mass Balance Findings",
         "Over the 20-year observation span (2002-2022), Chhota Shigri experienced an average cumulative mass balance loss of -0.56 ± 0.38 m w.e. a-1. Mass loss is predominantly concentrated on the lower glacier tongue below 4,700m elevation, driven by elevated summer temperatures and declining winter snow accumulations associated with fluctuating Western Disturbances."),
        ("Hydrological Discharge & Glacial Lake Hazards",
         "Automatic hydrological gauging stations at the glacier snout record peak runoff during late July and August. Continuous automated monitoring from Himansh Station provides vital early warnings for downstream communities regarding moraine-dammed glacial lake outburst floods (GLOFs).")
    ]
)

# 8. Maitri-II Comprehensive Environmental Evaluation (CEE)
build_pdf(
    "maitri_2_environmental_evaluation.pdf",
    "Comprehensive Environmental Evaluation (CEE): Proposed Construction of Maitri-II Base",
    "Official Evaluation Submitted to Antarctic Treaty Consultative Meeting (ATCM XLV)",
    {
        "Proponent": "National Centre for Polar and Ocean Research, MoES, Government of India",
        "Target Location": "Schirmacher Oasis, Dronning Maud Land, East Antarctica",
        "Treaty Submission": "ATCM XLV Working Paper WP-018",
        "Planned Commissioning": "2029 - 2030",
        "Environmental Mandate": "Protocol on Environmental Protection to the Antarctic Treaty (Madrid Protocol)"
    },
    [
        ("Project Justification and Need",
         "India's second Antarctic station, Maitri, established in 1989 at Schirmacher Oasis, has exceeded its designed operational design life of 25 years. The Government of India has approved the construction of a state-of-the-art, energy-efficient replacement research base, 'Maitri-II', located approximately 3.5 kilometers from the legacy facility to ensure continuity of 40-year uninterrupted scientific datasets."),
        ("Sustainable Architecture and Renewable Energy Systems",
         "Maitri-II is designed with an aerodynamic elevated modular superstructure minimizing snowdrifts. The station incorporates an advanced micro-grid powered by bifacial photovoltaic solar arrays and vertical-axis wind turbines, targeting a 65% reduction in fossil fuel consumption."),
        ("Decommissioning and Site Remediation Plan",
         "The CEE outlines a phased 5-year environmental remediation protocol for legacy Maitri structures. Fuel tanks, generator modules, and outbuildings will be dismantled, containerized, and retrograded completely from Antarctica in compliance with Madrid Protocol Annex III.")
    ]
)

# 9. India's Arctic Policy
build_pdf(
    "india_arctic_policy_2022.pdf",
    "India's Arctic Policy: Building a Partnership for Sustainable Development",
    "Official White Paper • Ministry of Earth Sciences, Government of India",
    {
        "Issued By": "Ministry of Earth Sciences (MoES), New Delhi",
        "Publication Date": "17th March, 2022",
        "Policy Reference": "MoES-POL-2022-01",
        "Key Pillars": "Science, Climate, Economy, Governance, International Cooperation, Capacity",
        "International Status": "Observer State in the Arctic Council (since 2013)"
    },
    [
        ("1. Vision and Strategic Context",
         "India's Arctic Policy establishes a coherent national roadmap for engaging with the Arctic region. As a country heavily reliant on the Indian Summer Monsoon and possessing extensive glaciated systems in the Himalayas, changes in Arctic climate, atmospheric teleconnections, and sea-ice loss directly influence India's water security, agriculture, and economic well-being."),
        ("2. Six Foundational Pillars",
         "The policy is organized around six interconnected pillars:\n1. Strengthening Scientific Research: Expanding operations at Himadri Station, the IndARC subsea observatory, and Gruvebadet atmospheric facility.\n2. Climate and Environmental Protection: Collaborating on international polar environmental monitoring and black carbon mitigation.\n3. Economic and Human Development: Promoting sustainable development and green technology partnerships with Arctic Council member states.\n4. Transportation and Connectivity: Evaluating legal, environmental, and commercial aspects of Arctic maritime sea routes (Northern Sea Route).\n5. Governance and International Law: Upholding UNCLOS and the Arctic Council governance framework.\n6. National Capacity Building: Training polar glaciologists, oceanographers, and legal experts across Indian universities."),
        ("3. Implementation Mechanism",
         "The policy implementation is coordinated through an Empowered Inter-Ministerial Group chaired by the Secretary, Ministry of Earth Sciences, with NCPOR acting as the nodal scientific execution agency.")
    ]
)

# 10. SCAR ACCE Decadal Assessment Summary
build_pdf(
    "scar_acce_summary.pdf",
    "SCAR Antarctic Climate Change and the Environment (ACCE) Decadal Assessment",
    "Summary for Policymakers & Scientific Synthesis • SCAR Secretariat",
    {
        "Issuing Organization": "Scientific Committee on Antarctic Research (SCAR)",
        "Year of Release": "2023",
        "Series": "SCAR ACCE Special Report Series",
        "DOI / Identifier": "SCAR-ACCE-2023-REP",
        "Scope": "Antarctic Ice Sheets, Southern Ocean, Biogeochemistry, Climate Projections"
    },
    [
        ("Scientific Assessment Overview",
         "The Scientific Committee on Antarctic Research (SCAR) ACCE report integrates observations from international Antarctic research programs to present an updated, consensus scientific appraisal of climate change impacts on Antarctica and the Southern Ocean."),
        ("Major Findings",
         "1. Marine Ice Sheet Instability (MISI): Unprecedented thinning of buttressing ice shelves in West Antarctica (notably Thwaites and Pine Island glaciers) increases risk of irreversible grounding line retreat.\n2. Southern Ocean Acidification & Warming: The Southern Ocean absorbs over 40% of anthropogenic oceanic carbon dioxide, driving rapid shoaling of the aragonite saturation horizon and impacting pteropods and krill larval development.\n3. Atmospheric Ozone Layer Recovery: Successful implementation of the Montreal Protocol continues to show gradual healing of the spring Antarctic ozone hole, with projected return to 1980 levels around 2066."),
        ("Policy Recommendations",
         "Urges global greenhouse gas emission reductions consistent with limiting warming to 1.5°C to prevent catastrophic thresholds in Antarctic ice sheet collapse and multi-meter global sea level rise over coming centuries.")
    ]
)

# 11. IndARC Data Dictionary
build_pdf(
    "indarc_data_dictionary.pdf",
    "IndARC Moored Observatory Acoustic & Oceanographic Data Dictionary",
    "Instrument Calibration, Parameter Specifications & NetCDF Schema",
    {
        "Published By": "National Polar Data Centre & NCPOR Physical Oceanography Group",
        "Observatory Location": "Kongsfjorden, Ny-Ålesund, Svalbard (78°59'N, 11°49'E)",
        "Mooring Depth": "192 Meters Subsea",
        "Document Code": "NPDC-INDARC-SPEC-2024",
        "Format Compliance": "NetCDF-CF 1.8 & SeaDataNet Vocabulary Standards"
    },
    [
        ("1. IndARC Observatory Architecture",
         "Deployed first in 2014, IndARC is India's flagship subsea moored observatory positioned 192m deep in Kongsfjorden. It collects continuous oceanographic time series through extreme Arctic winter conditions beneath floating sea ice. The mooring string incorporates Conductivity-Temperature-Depth (CTD) profilers, Acoustic Doppler Current Profilers (ADCP), optical dissolved oxygen optodes, and chlorophyll fluorometers."),
        ("2. Sensor Calibration and Quality Control Flags",
         "All sensors undergo annual pre-deployment laboratory calibrations at Ny-Ålesund. Raw digital counts are converted to physical units adhering to UNESCO-IOC Quality Control Flags (Flag 1: Good data; Flag 4: Bad data). Variable naming complies strictly with the Climate and Forecast (CF) metadata standard."),
        ("3. Standard Sensor Parameters",
         "• TEMP (Sea Water Temperature): Resolution 0.001°C, Accuracy ±0.002°C.\n• PSAL (Practical Salinity): Resolution 0.0001 PSU, calculated via PSS-78 standard.\n• CNDC (Electrical Conductivity): Measured in mS/cm.\n• DOX2 (Dissolved Oxygen Concentration): μmol/kg, using optode lifetime luminescence quenching.\n• UVEL / VVEL (Current Velocity Vectors): Eastward and Northward water current velocities in m/s from 300 kHz Nortek ADCP.")
    ]
)

print("All 11 local PDF documents generated successfully!")
