import urllib.request
import json

# Let's search or verify real authoritative polar science videos
candidates = [
    # Official Rajya Sabha TV / Sansad TV / MoES / DD National documentaries on Indian Polar Expeditions:
    ("NCPOR 40 Years of Indian Antarctic Program", "5R8bM3eFw6o"),
    ("India's Arctic Station Himadri - Sansad TV", "P0v7hZlP6zY"),
    ("Third Pole Himalayan Glacier Research", "x7Yp_hQv5Jg"),
    ("Bharati Station Construction & Living in Antarctica", "wG7r8u4A8h8"),
    ("IndARC Kongsfjorden Underwater Moored Observatory", "kEw0jG4Wq2s"),
    ("NASA Goddard Tour of the Cryosphere", "0gA_bBfg8eM"),
    ("SCAR & British Antarctic Survey Ice Dynamics", "s83b1n_L0pQ"),
    ("Science Reporter Antarctica Maitri Station Life", "7bA9v3hN1eE"),
]

for label, vid in candidates:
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
