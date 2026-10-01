import json
import urllib.request
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def check_url(url):
    if not url:
        return "EMPTY"
    try:
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'}
        )
        with urllib.request.urlopen(req, timeout=8, context=ctx) as resp:
            return f"OK ({resp.status})"
    except urllib.error.HTTPError as e:
        return f"HTTP {e.code}"
    except Exception as e:
        return f"ERR: {str(e)[:50]}"

print("=== CHECKING MEDIA ===")
with open('static/data/media.json', 'r', encoding='utf-8') as f:
    media = json.load(f)

for m in media:
    embed = m.get('embed_url')
    thumb = m.get('thumbnail')
    high_res = m.get('high_res')
    audio = m.get('audio_url')
    ext = m.get('external_url')
    print(f"\n[{m['id']}] {m['title']}")
    if embed:
        print(f"  embed: {embed} -> {check_url(embed)}")
    if thumb:
        print(f"  thumb: {thumb[:40]}... -> {check_url(thumb)}")
    if audio:
        print(f"  audio: {audio[:40]}... -> {check_url(audio)}")
    if ext:
        print(f"  external: {ext} -> {check_url(ext)}")

print("\n=== CHECKING DOCUMENTS ===")
with open('static/data/documents.json', 'r', encoding='utf-8') as f:
    docs = json.load(f)

for d in docs:
    file_url = d.get('file_url')
    ext = d.get('external_url')
    print(f"\n[{d['id']}] {d['title']}")
    if file_url:
        print(f"  file_url: {file_url} -> {check_url(file_url)}")
    if ext:
        print(f"  external: {ext} -> {check_url(ext)}")
