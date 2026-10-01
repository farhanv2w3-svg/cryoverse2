import urllib.request
import json

test_ids = [
    ("Sansad TV Antarctic Treaty", "pGilxbbPNPI"),
    ("Sansad TV Antarctic Bill", "kYJ0hHkK6cE"),
    ("Sansad TV Antarctica Warning for Future", "S0T0j8c6S1E"),
    ("Sansad TV Melting Antarctica", "cM-GqU-wM9o"),
    ("NASA Tour of Cryosphere", "VBiom3xS4a8"),
]

for label, vid in test_ids:
    url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json"
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=4) as r:
            data = json.load(r)
            print(f"VALID [{vid}]: '{data.get('title')}' by {data.get('author_name')}", flush=True)
    except urllib.error.HTTPError as e:
        print(f"INVALID [{vid}] ({label}): HTTP {e.code}", flush=True)
    except Exception as e:
        print(f"INVALID [{vid}] ({label}): {e}", flush=True)
