import urllib.request,gzip,csv,json,re,sys,os
from collections import defaultdict
from html import unescape
keys=json.load(open('reviews/photo-keys.json'))
norm=lambda s:re.sub('[^a-z0-9]','',s.lower())
def get(url):
    req=urllib.request.Request(url,headers={'User-Agent':'ObjectDetectiveReferenceAudit/1.0 (https://github.com/davidfalla37-coder/Object-detective)'})
    return urllib.request.urlopen(req,timeout=55)
if sys.argv[1]=='titles':
    with open('patterns','w') as f:
        for key in sorted({norm(c) for b,codes,gtin in keys.values() for c in codes if len(norm(c))>=4}):
            print(key,file=f)
elif sys.argv[1]=='filter':
    m=defaultdict(list)
    for id,(brand,codes,gtin) in keys.items():
        for c in codes:
            k=norm(c)
            if len(k)>=4:m[k].append((id,norm(brand)))
    out=defaultdict(list)
    for line in sys.stdin:
        key,title=line.strip().split('\t',1)
        for id,b in m[key]:
            if len(out[id])<12 and (b in norm(title) or (len(key)>=7 and not key.isdigit())):
                out[id].append(title)
    json.dump(out,open('commons.json','w'))
else:
    ids={g.zfill(14):id for id,(brand,codes,gtin) in keys.items() for g in gtin}
    for host in ['openproductsfacts','openfoodfacts']:
        url='https://static.'+host+'.org/data/en.'+host+'.org.products.csv.gz'
        try:
            with get(url) as r:
                print(host,r.status,r.headers.get('Content-Length'))
                if host=='openfoodfacts':break
                import io
                csv.field_size_limit(20000000)
                rows=csv.DictReader(io.TextIOWrapper(gzip.GzipFile(fileobj=r),encoding='utf-8',errors='replace'),delimiter='\t')
                out={}
                for i,row in enumerate(rows):
                    g=row.get('code','').zfill(14)
                    if g in ids:out[ids[g]]={k:row.get(k) for k in ['code','product_name','brands','image_url','image_front_url']}
                print('GTIN audit',i,len(out))
                json.dump(out,open('gtin.json','w'))
                break
        except Exception as err:print(str(err)[:160])
