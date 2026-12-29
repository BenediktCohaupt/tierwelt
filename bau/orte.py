"""Ordnet jedem Land die passende iNaturalist-Orts-ID zu (einmalig beim Bauen)."""
import json,time,urllib.request,urllib.parse,sys
d=json.load(open(sys.argv[1]))['features'];out={}
def get(q):
    u='https://api.inaturalist.org/v1/places/autocomplete?per_page=30&q='+urllib.parse.quote(q)
    for a in range(4):
        try: return json.load(urllib.request.urlopen(u,timeout=30))['results']
        except Exception as e: time.sleep(4*(a+1))
    return []
for f in d:
    p=f['properties'];hit=None
    for n in dict.fromkeys([p['NAME_EN'],p['NAME_LONG'],p['ADMIN']]):
        r=[x for x in get(n) if x.get('admin_level')==0]
        time.sleep(1.0)
        e=[x for x in r if x['name'].lower()==n.lower()]
        r=e or r
        if r: hit=r[0];break
    out[p['ADM0_A3']]=[hit['id'],hit['name'],hit.get('location')] if hit else None
    print(p['ADM0_A3'],p['NAME_EN'],out[p['ADM0_A3']],flush=True)
    json.dump(out,open(sys.argv[2],'w'))
print('FERTIG')
