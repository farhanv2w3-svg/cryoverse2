import urllib.request
import json
import sys

ids = ['6i1P_zT4gL4', 'Zz_j79eK3L0', 'tG3zO5S4LqA', 'ScMzIvxBSi4', '5N2hR8t89f8']
for vid in ids:
    oembed_url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json"
    try:
        req = urllib.request.Request(oembed_url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=5) as r:
            data = json.load(r)
            print(f"ID {vid}: FOUND -> '{data.get('title')}' by {data.get('author_name')}", flush=True)
    except urllib.error.HTTPError as e:
        print(f"ID {vid}: HTTP {e.code} (Unavailable/Invalid/Private)", flush=True)
    except Exception as e:
        print(f"ID {vid}: ERR {e}", flush=True)
