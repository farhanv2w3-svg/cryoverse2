import urllib.request, json, time

ids = [
    ('med-v01','9A2w1JTylUs','India Antarctic Maitri Bharati'),
    ('med-v02','6pGKRFQPfYM','India Arctic Himadri Svalbard'),
    ('med-v03','IQK_kEoXafg','NCPOR Three Poles MoES'),
    ('med-v04','91-sW1PivR4','Bharati Station ISRO'),
    ('med-v05','SV3XgJB1Ck4','NASA Cryosphere Satellite'),
    ('med-v06','pGilxbbPNPI','Antarctic Treaty Sansad TV'),
]

for item_id, vid, desc in ids:
    url = 'https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=' + vid + '&format=json'
    try:
        req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
        resp = urllib.request.urlopen(req, timeout=10)
        data = json.loads(resp.read())
        title = data.get('title', 'Unknown')[:60]
        print('OK [{0}] {1} => {2}'.format(item_id, vid, title))
    except urllib.error.HTTPError as e:
        print('HTTP {0} [{1}] {2} -- {3}'.format(e.code, item_id, vid, desc))
    except Exception as e:
        print('ERR [{0}] {1} -- {2}'.format(item_id, vid, str(e)[:80]))
    time.sleep(0.5)
