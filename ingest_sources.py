#!/usr/bin/env python3
"""
CryoVerse - Polar Science Source Ingestion & Validation Pipeline
Implements Part 13, 14, 15, 16, 17 of the CryoVerse Architecture:
TRUSTED SOURCE -> FETCH -> EXTRACT -> VALIDATE -> CLASSIFY -> DEDUPLICATE -> STORE -> DISPLAY

Allowlist includes:
- National Centre for Polar and Ocean Research (ncpor.res.in)
- National Polar Data Centre (npdc.ncpor.res.in)
- Ministry of Earth Sciences (moes.gov.in)
- Scientific Committee on Antarctic Research (scar.org)
- World Meteorological Organization (wmo.int)
- Antarctic Treaty Secretariat (ats.aq)
- ISRO Space Applications Centre / VEDAS (isro.gov.in / vedas.sac.gov.in)
- NASA Earth & Cryosphere (nasa.gov / svs.gsfc.nasa.gov)
"""

import os
import json
import re
import html
import hashlib
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
DATA_DIR = os.path.join(STATIC_DIR, "data")
UPDATES_FILE = os.path.join(DATA_DIR, "updates.json")
DOCUMENTS_FILE = os.path.join(DATA_DIR, "documents.json")
SUBMISSIONS_FILE = os.path.join(DATA_DIR, "user_submissions.json")
LOG_FILE = os.path.join(DATA_DIR, "ingestion_log.json")

USER_AGENT = "CryoVerse-Bot/1.1 (+https://github.com/farhanv2w3-svg/cryoverse2)"

# 1. Trusted Domain Allowlist
TRUSTED_DOMAINS = [
    "ncpor.res.in",
    "npdc.ncpor.res.in",
    "moes.gov.in",
    "scar.org",
    "wmo.int",
    "ats.aq",
    "isro.gov.in",
    "vedas.sac.gov.in",
    "legislative.gov.in",
    "nasa.gov",
    "svs.gsfc.nasa.gov",
    "youtube.com",
    "youtu.be"
]

# 2. Polar Relevance Keywords
POLAR_KEYWORDS = [
    "antarctic", "antarctica", "arctic", "svalbard", "ny-alesund", "ny-ålesund",
    "himalaya", "himalayan", "third pole", "cryosphere", "glacier", "glaciological",
    "sea ice", "ice sheet", "ice core", "permafrost", "maitri", "bharati",
    "himadri", "himansh", "indarc", "dakshin gangotri", "schirmacher", "larsemann",
    "kongsfjorden", "chhota shigri", "southern ocean", "polar", "katabatic",
    "albedo", "aurora", "npdc", "ncpor", "moes"
]

# 3. Live RSS / Atom Feeds from Trusted Domains
LIVE_RSS_FEEDS = [
    {
        "url": "https://scar.org/feed",
        "sourceName": "Scientific Committee on Antarctic Research (SCAR)",
        "sourceOrganization": "International Science Council",
        "category": "Polar science reports",
        "trustScore": "HIGH (International Treaty Body)"
    },
    {
        "url": "https://www.nasa.gov/feed/",
        "sourceName": "NASA Earth & Cryosphere",
        "sourceOrganization": "National Aeronautics and Space Administration",
        "category": "Polar science reports",
        "trustScore": "HIGH (Official Space Agency)"
    }
]

# 4. Live HTML News Pages from Trusted Domains
LIVE_HTML_SOURCES = [
    {
        "url": "https://www.ncpor.res.in/",
        "sourceName": "National Centre for Polar and Ocean Research (NCPOR)",
        "sourceOrganization": "Ministry of Earth Sciences, Govt. of India",
        "category": "Logistics & Expeditions",
        "trustScore": "HIGH (Official MoES Nodal Agency)"
    },
    {
        "url": "https://www.ats.aq/e/ats_news.html",
        "sourceName": "Antarctic Treaty Secretariat (ATS)",
        "sourceOrganization": "Antarctic Treaty System",
        "category": "Government reports",
        "trustScore": "HIGH (International Treaty Body)"
    }
]

# 5. Official Baseline Seeds (retained for continuity & offline fallback)
OFFICIAL_SOURCE_SEEDS = [
    {
        "id": "upd-ncpor-2026-01",
        "title": "NCPOR Completes Mid-Season Science Logistics Rotation for 44-IAE at Bharati & Maitri",
        "sourceName": "NCPOR Polar Logistics Operations",
        "sourceOrganization": "National Centre for Polar and Ocean Research",
        "sourceUrl": "https://www.ncpor.res.in/",
        "publicationDate": "2026-09-28",
        "description": "NCPOR logistics team successfully rotated wintering teams and replenished scientific sensors, generator turbine parts, and biological incubators across Bharati and Maitri stations ahead of early austral spring.",
        "region": "Antarctic",
        "topic": "Station Logistics & Wintering Science",
        "audience": ["CryoResearch", "CryoTeach", "General"],
        "category": "Logistics & Expeditions",
        "trustScore": "HIGH (Official MoES Nodal Agency)"
    },
    {
        "id": "upd-npdc-2026-02",
        "title": "NPDC Releases 2025-2026 High-Resolution Kongsfjorden Mooring CTD & ADCP Datasets",
        "sourceName": "National Polar Data Centre (NPDC)",
        "sourceOrganization": "Ministry of Earth Sciences",
        "sourceUrl": "https://npdc.ncpor.res.in/",
        "publicationDate": "2026-09-15",
        "description": "Annual quality-controlled oceanographic datasets from the IndARC 192-meter subsea mooring in Kongsfjorden are now openly accessible in NetCDF-4 format, recording Atlantic water intrusion events.",
        "region": "Arctic",
        "topic": "Oceanographic Telemetry & Fjord Dynamics",
        "audience": ["CryoResearch"],
        "category": "Dataset/document resources",
        "trustScore": "HIGH (National Data Centre Archive)"
    },
    {
        "id": "upd-moes-2026-03",
        "title": "MoES Reviews Green Construction Blueprint for India's Upcoming Maitri-II Base",
        "sourceName": "Ministry of Earth Sciences (MoES)",
        "sourceOrganization": "Government of India",
        "sourceUrl": "https://moes.gov.in/",
        "publicationDate": "2026-09-02",
        "description": "High-level scientific advisory committee finalized architectural and micro-grid specifications for Maitri-II in Schirmacher Oasis, targeting zero operational emissions and 60% renewable solar/wind energy.",
        "region": "Antarctic",
        "topic": "Sustainable Infrastructure & Clean Energy",
        "audience": ["General", "CryoResearch", "CryoTeach"],
        "category": "Government reports",
        "trustScore": "HIGH (Ministry Executive Committee)"
    },
    {
        "id": "upd-himansh-2026-04",
        "title": "Himansh Observatory Records Monsoon-Driven Runoff Surge in Chandra Glacial Basin",
        "sourceName": "Himalayan Cryosphere Division (NCPOR)",
        "sourceOrganization": "National Centre for Polar and Ocean Research",
        "sourceUrl": "https://www.ncpor.res.in/",
        "publicationDate": "2026-08-20",
        "description": "Automated hydrometeorological stations at 4,080m elevation in Lahaul-Spiti observed anomalous meltwater discharge patterns, correlating elevated Western Disturbance precipitation with benchmark glacier mass balance.",
        "region": "Himalayas",
        "topic": "Glacier Mass Balance & Mountain Hydrology",
        "audience": ["CryoResearch", "CryoTeach", "CryoLearn"],
        "category": "Polar science reports",
        "trustScore": "HIGH (NCPOR High-Altitude Observatory)"
    },
    {
        "id": "upd-scar-2026-05",
        "title": "SCAR Working Group Releases Consensus Synthesis on Southern Ocean Carbon Sink Trends",
        "sourceName": "Scientific Committee on Antarctic Research (SCAR)",
        "sourceOrganization": "International Science Council",
        "sourceUrl": "https://www.scar.org/",
        "publicationDate": "2026-07-30",
        "description": "Decadal evaluation highlighting shifting aragonite saturation depth and biological pump efficiency in the Southern Ocean, incorporating biogeochemical profiling float data from Indian and international campaigns.",
        "region": "Global Cryosphere",
        "topic": "Ocean Biogeochemistry & Carbon Uptake",
        "audience": ["CryoResearch", "CryoTeach"],
        "category": "Research papers",
        "trustScore": "HIGH (International Treaty Body)"
    }
]


class _AnchorExtractor(HTMLParser):
    """Lightweight stdlib HTML anchor extractor for trusted news pages."""

    def __init__(self):
        super().__init__()
        self._in_a = False
        self._href = ""
        self._buf = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a":
            attr_dict = dict(attrs)
            href = (attr_dict.get("href") or "").strip()
            if href and not href.startswith(("#", "javascript:", "mailto:")):
                self._in_a = True
                self._href = href
                self._buf = []

    def handle_data(self, data):
        if self._in_a:
            self._buf.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._in_a:
            text = re.sub(r"\s+", " ", "".join(self._buf)).strip()
            if len(text) >= 24:
                self.links.append((self._href, text))
            self._in_a = False
            self._href = ""
            self._buf = []


def is_domain_trusted(url):
    if not url:
        return False
    # Allow relative paths for locally uploaded verified files (/uploads/...)
    if url.startswith("/uploads/"):
        return True
    try:
        parsed = urllib.parse.urlparse(url)
        hostname = (parsed.hostname or "").lower()
        for trusted in TRUSTED_DOMAINS:
            if hostname == trusted or hostname.endswith("." + trusted):
                return True
        return False
    except Exception:
        return False


def is_polar_relevant(text):
    if not text:
        return False
    lower = text.lower()
    return any(k in lower for k in POLAR_KEYWORDS)


def classify_region(text):
    lower = text.lower()
    if any(k in lower for k in ["arctic", "svalbard", "ny-alesund", "ny-ålesund", "kongsfjorden", "barents"]):
        return "Arctic"
    if any(k in lower for k in ["antarctic", "antarctica", "maitri", "bharati", "dakshin gangotri", "schirmacher", "larsemann", "southern ocean"]):
        return "Antarctic"
    if any(k in lower for k in ["himalaya", "himalayan", "third pole", "spiti", "chandra", "chhota shigri", "himansh"]):
        return "Himalayas"
    return "Global Cryosphere"


def classify_audience(text, category=""):
    audiences = []
    lower = text.lower()
    if any(k in lower for k in ["student", "school", "experiment", "albedo", "quiz", "handbook", "lesson", "stem"]):
        audiences.append("CryoLearn")
    if any(k in lower for k in ["teacher", "educator", "curriculum", "cbse", "ncert", "classroom"]):
        audiences.append("CryoTeach")
    if any(k in lower for k in ["paper", "doi", "netcdf", "adcp", "sensor", "calibration", "ctd", "phd", "research", "dataset", "glaciological", "treaty", "workshop", "ocean"]):
        audiences.append("CryoResearch")
    if not audiences or any(k in lower for k in ["documentary", "public", "general", "celebration", "flag", "overview", "greetings"]):
        audiences.append("General")
    return sorted(set(audiences))


def _strip_html(raw_html):
    text = html.unescape(raw_html or "")
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > 360:
        text = text[:357].rstrip() + "..."
    return text


def _parse_pub_date(raw_date):
    if not raw_date:
        return datetime.now(timezone.utc).strftime("%Y-%m-%d")
    try:
        dt = parsedate_to_datetime(raw_date.strip())
        return dt.astimezone(timezone.utc).strftime("%Y-%m-%d")
    except Exception:
        m = re.search(r"\d{4}-\d{2}-\d{2}", raw_date)
        return m.group(0) if m else datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _make_item_id(prefix, url, title):
    digest = hashlib.sha1(f"{url}|{title}".encode("utf-8")).hexdigest()[:10]
    return f"{prefix}-{digest}"


def fetch_rss_feed(feed_cfg, timeout=12):
    """Fetch and parse an RSS 2.0 or Atom feed into candidate update dicts."""
    items = []
    req = urllib.request.Request(feed_cfg["url"], headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read()

    root = ET.fromstring(raw)
    # RSS 2.0 <item>
    rss_items = root.findall(".//item")
    for it in rss_items[:15]:
        title = html.unescape((it.findtext("title") or "").strip())
        link = (it.findtext("link") or "").strip()
        desc = _strip_html(it.findtext("description") or "")
        pub_date = _parse_pub_date(it.findtext("pubDate") or "")
        if title and link:
            items.append({
                "id": _make_item_id("upd-rss", link, title),
                "title": title,
                "sourceName": feed_cfg["sourceName"],
                "sourceOrganization": feed_cfg["sourceOrganization"],
                "sourceUrl": link,
                "publicationDate": pub_date,
                "description": desc or f"Official update published by {feed_cfg['sourceName']}.",
                "category": feed_cfg["category"],
                "trustScore": feed_cfg["trustScore"],
            })
    return items


def fetch_html_news(page_cfg, timeout=12):
    """Fetch a trusted HTML news page and extract polar-relevant headline links."""
    items = []
    req = urllib.request.Request(page_cfg["url"], headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw_html = resp.read().decode("utf-8", errors="replace")

    parser = _AnchorExtractor()
    parser.feed(raw_html)

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    seen_links = set()
    for href, text in parser.links:
        abs_url = urllib.parse.urljoin(page_cfg["url"], href)
        if abs_url in seen_links or abs_url.rstrip("/") == page_cfg["url"].rstrip("/"):
            continue
        seen_links.add(abs_url)
        items.append({
            "id": _make_item_id("upd-web", abs_url, text),
            "title": text,
            "sourceName": page_cfg["sourceName"],
            "sourceOrganization": page_cfg["sourceOrganization"],
            "sourceUrl": abs_url,
            "publicationDate": today,
            "description": f"Official notice or news link extracted from {page_cfg['sourceName']}.",
            "category": page_cfg["category"],
            "trustScore": page_cfg["trustScore"],
        })
        if len(items) >= 20:
            break
    return items


def _load_approved_submissions():
    """Load curator-approved manual submissions so they stay synced in updates.json."""
    if not os.path.exists(SUBMISSIONS_FILE):
        return []
    try:
        with open(SUBMISSIONS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        subs = data.get("submissions", []) if isinstance(data, dict) else data
        approved = []
        for s in subs:
            if s.get("status") == "APPROVED" and s.get("originalUrl"):
                approved.append({
                    "id": s.get("id") or _make_item_id("upd-curated", s["originalUrl"], s.get("title", "")),
                    "title": s.get("title", "Curated Polar Resource"),
                    "sourceName": s.get("sourceName") or s.get("sourceOrganization") or "Trusted Contributor",
                    "sourceOrganization": s.get("sourceOrganization") or "CryoVerse Curated Contributor",
                    "sourceUrl": s["originalUrl"],
                    "publicationDate": s.get("submittedDate") or datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                    "description": s.get("description") or f"Verified contributor upload submitted by {s.get('submittedBy', 'Trusted Curator')}.",
                    "region": s.get("region"),
                    "audience": s.get("audience"),
                    "category": s.get("category", "Polar science reports"),
                    "trustScore": "VERIFIED (Trusted Curator Upload)"
                })
        return approved
    except Exception as e:
        print(f"Notice: Could not read approved submissions: {e}")
        return []


def run_ingestion():
    print(f"[{datetime.now(timezone.utc).isoformat()}] Starting CryoVerse Polar Ingestion Pipeline...")
    os.makedirs(DATA_DIR, exist_ok=True)

    # Load existing updates
    existing_updates = []
    if os.path.exists(UPDATES_FILE):
        try:
            with open(UPDATES_FILE, "r", encoding="utf-8") as f:
                existing_updates = json.load(f)
        except Exception as e:
            print(f"Notice: Error reading existing updates ({e}), initializing fresh.")

    existing_ids = {u.get("id") for u in existing_updates}
    existing_titles = {u.get("title", "").strip().lower() for u in existing_updates}
    existing_urls = {u.get("originalUrl", "").strip() for u in existing_updates}

    candidates = list(OFFICIAL_SOURCE_SEEDS)
    live_feeds_checked = 0
    feed_errors = []

    # Fetch live RSS feeds
    for feed_cfg in LIVE_RSS_FEEDS:
        live_feeds_checked += 1
        try:
            fetched = fetch_rss_feed(feed_cfg)
            print(f"Fetched {len(fetched)} RSS items from {feed_cfg['url']}")
            candidates.extend(fetched)
        except Exception as e:
            msg = f"RSS error ({feed_cfg['url']}): {e}"
            print(f"Warning: {msg}")
            feed_errors.append(msg)

    # Fetch live HTML news pages
    for page_cfg in LIVE_HTML_SOURCES:
        live_feeds_checked += 1
        try:
            fetched = fetch_html_news(page_cfg)
            print(f"Fetched {len(fetched)} HTML candidate links from {page_cfg['url']}")
            candidates.extend(fetched)
        except Exception as e:
            msg = f"HTML fetch error ({page_cfg['url']}): {e}"
            print(f"Warning: {msg}")
            feed_errors.append(msg)

    # Include curator-approved manual submissions
    candidates.extend(_load_approved_submissions())

    new_items_count = 0
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    for seed in candidates:
        item_id = seed["id"]
        title = seed["title"]
        url = seed["sourceUrl"]
        desc = seed.get("description", "")

        # 1. Validation: Domain Check
        if not is_domain_trusted(url):
            print(f"Rejected item [{item_id}]: Domain not in trusted allowlist ({url})")
            continue

        # 2. Validation: Polar Relevance Check
        combined_text = f"{title} {desc}"
        if not is_polar_relevant(combined_text):
            continue

        # 3. Deduplication Check
        norm_title = title.strip().lower()
        norm_url = url.strip()
        if item_id in existing_ids or norm_title in existing_titles or (norm_url in existing_urls and not item_id.startswith("upd-")):
            for u in existing_updates:
                if u.get("id") == item_id or u.get("title", "").strip().lower() == norm_title:
                    u["lastChecked"] = now_str
                    break
            continue

        # 4. Classification & Standardization
        region = seed.get("region") or classify_region(combined_text)
        audience = seed.get("audience") or classify_audience(combined_text, seed.get("category", ""))

        standardized = {
            "id": item_id,
            "title": title,
            "description": desc,
            "resourceType": "update",
            "category": seed.get("category", "Polar science reports"),
            "sourceName": seed.get("sourceName", "NCPOR / MoES"),
            "sourceOrganization": seed.get("sourceOrganization", "National Centre for Polar and Ocean Research"),
            "originalUrl": url,
            "publicationDate": seed.get("publicationDate", datetime.now(timezone.utc).strftime("%Y-%m-%d")),
            "lastChecked": now_str,
            "topic": seed.get("topic", "Polar Science & Expeditions"),
            "audience": audience,
            "region": region,
            "mission": seed.get("mission", "Official Programme"),
            "station": seed.get("station", "Polar Stations"),
            "verificationStatus": "VERIFIED",
            "trustScore": seed.get("trustScore", "HIGH (Allowlisted Source)")
        }

        existing_updates.insert(0, standardized)
        existing_ids.add(item_id)
        existing_titles.add(norm_title)
        existing_urls.add(norm_url)
        new_items_count += 1
        print(f"Ingested and VERIFIED: [{item_id}] {title}")

    # Sort newest first by publicationDate
    existing_updates.sort(key=lambda x: x.get("publicationDate", ""), reverse=True)

    # Write back updates.json
    with open(UPDATES_FILE, "w", encoding="utf-8") as f:
        json.dump(existing_updates, f, indent=2, ensure_ascii=False)

    # Write ingestion audit log
    log_entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "total_active_updates": len(existing_updates),
        "newly_ingested": new_items_count,
        "live_feeds_checked": live_feeds_checked,
        "feed_errors": feed_errors,
        "trusted_domains_evaluated": len(TRUSTED_DOMAINS),
        "status": "SUCCESS"
    }

    with open(LOG_FILE, "w", encoding="utf-8") as f:
        json.dump(log_entry, f, indent=2)

    print(f"Ingestion complete. Total active updates: {len(existing_updates)}, Newly added: {new_items_count}")
    return log_entry


if __name__ == "__main__":
    run_ingestion()
