import urllib.request
import json

vids = [
    "SV3XgJB1Ck4",
    "3H_TIDDjWEw",
    "TRnOmlSbIMA",
    "pGilxbbPNPI",
    "9A2w1JTylUs",
    "-KjMHRfUWC4",
    "91-sW1PivR4",
    "IQK_kEoXafg",
    "6pGKRFQPfYM"
]

for vid in vids:
    url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json"
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=5) as r:
            data = json.load(r)
            print(f"[{vid}] TITLE: '{data.get('title')}' | AUTHOR: '{data.get('author_name')}'", flush=True)
    except Exception as e:
        print(f"[{vid}] ERROR: {e}", flush=True)
