import json
import urllib.request
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

with open('static/data/documents.json', 'r', encoding='utf-8') as f:
    docs = json.load(f)

for d in docs:
    file_url = d.get('file_url')
    ext = d.get('external_url')
    print(f"\n[{d['id']}] {d['title']}", flush=True)
    if file_url:
        try:
            req = urllib.request.Request(
                file_url,
                headers={'User-Agent': 'Mozilla/5.0'}
            )
            with urllib.request.urlopen(req, timeout=5, context=ctx) as r:
                print(f"  file_url: {file_url} -> HTTP {r.status} ({r.headers.get('Content-Type')})", flush=True)
        except urllib.error.HTTPError as e:
            print(f"  file_url: {file_url} -> HTTP {e.code}", flush=True)
        except Exception as e:
            print(f"  file_url: {file_url} -> ERR: {e}", flush=True)
