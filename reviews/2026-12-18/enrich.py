import json,collections,glob
raw={**json.load(open('raw.json')),**json.load(open('initial.json'))}
def valid(x):
 return len(x) in (8,12,13,14) and x.isdigit() and len(set(x))>1 and sum(int(v)*(1 if i%2==0 else 3) for i,v in enumerate(x[::-1]))%10==0
byid={};freq=collections.Counter()
for d,rows in raw.items():
 for r in rows:
  code=r.get('upc','').strip()
  if valid(code):
   freq[code.zfill(14)]+=1
   byid['epa-'+d+'-'+r['pd_id']]=code
for p in glob.glob('extra[0-9]*'):
 rows=json.load(open(p))
 for a in rows:
  u=byid.get(a[0],'')
  a.append([u] if u and freq[u.zfill(14)]==1 else [])
 json.dump(rows,open('more'+p[5:],'w'))
