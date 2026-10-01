import urllib.request

vids = [
    "SV3XgJB1Ck4",
    "9A2w1JTylUs",
    "-KjMHRfUWC4",
    "91-sW1PivR4",
    "IQK_kEoXafg",
    "pGilxbbPNPI",
    "6pGKRFQPfYM",
    "TRnOmlSbIMA"
]

for vid in vids:
    embed_url = f"https://www.youtube.com/embed/{vid}"
    try:
        req = urllib.request.Request(embed_url, headers={'User-Agent': 'Mozilla/5.0'})
        res = urllib.request.urlopen(req, timeout=5)
        print(f"[{vid}] Embed HTTP {res.status}", flush=True)
    except urllib.error.HTTPError as e:
        print(f"[{vid}] Embed HTTP {e.code}", flush=True)
    except Exception as e:
        print(f"[{vid}] Embed ERR: {e}", flush=True)
