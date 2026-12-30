import pathlib, re, json, urllib.request, urllib.parse, urllib.error, time, io
from PIL import Image
html=pathlib.Path("app/src/main/assets/index-2.html").read_text()
specs=[]
for name in ["automotive brake caliper","programmable logic controller","maple leaf","British pre-decimal halfpenny"]:
    line=next(l for l in html.splitlines() if l.strip().startswith("if(type==="+json.dumps(name)+")return"))
    fields={k:json.loads(v) for k,v in re.findall(r'(imageUrl|originalUrl|sourceUrl|licenseUrl|credit):("(?:[^"\\]|\\.)*")',line)}
    specs.append({"type":name,**fields})
headers={"User-Agent":"ObjectDetectiveQA/1.0 (reference photo licence and availability verification; GitHub Object-detective)", "Origin":"https://od-replay.local"}
titles=[urllib.parse.unquote(x["sourceUrl"].split("/wiki/")[-1]).replace("_"," ") for x in specs]
p=urllib.parse.urlencode({"action":"query","titles":"|".join(titles),"prop":"imageinfo","iiprop":"url|extmetadata|mime","iiurlwidth":"330","format":"json","origin":"*","maxlag":"5"})
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers=headers),timeout=35) as r:
        return r.read(20_000_001), {k.lower():v for k,v in r.headers.items()}
rows=[]
limited=False
try:
    raw,_=get("https://commons.wikimedia.org/w/api.php?"+p)
    pages=json.loads(raw)["query"]["pages"]
    bytitle={x["title"].replace("_"," "):x["imageinfo"][0] for x in pages.values() if x.get("imageinfo")}
    for source,title in zip(specs,titles):
        row={"type":source["type"],"title":title,"source":source["sourceUrl"]}
        try:
            if limited:raise ValueError("Not attempted after rate limiting")
            info=bytitle[title]; meta=info["extmetadata"]; lic=meta["LicenseShortName"]["value"]; restrictions=meta.get("Restrictions",{}).get("value","")
            row["license"]=lic;row["credit"]=meta["Artist"]["value"];row["restrictions"]=restrictions
            expected="CC0 1.0" if "publicdomain/zero" in source["licenseUrl"] else "CC BY-SA "+source["licenseUrl"].split("/")[-2]
            assert (lic==expected or (expected=="CC0 1.0" and lic=="CC0")) and not restrictions and info["mime"].startswith("image/"),"Source licence, restriction or MIME mismatch"
            row["metadataOriginal"]=info["url"]
            a=urllib.parse.urlsplit(info["url"]);b=urllib.parse.urlsplit(source["originalUrl"])
            campaign={"utm_source","utm_medium","utm_campaign","utm_content","utm_term"}
            assert a.scheme==b.scheme=="https" and a.hostname in {"upload.wikimedia.org","thumb.wikimedia.org"} and not a.username and not a.password and not a.port and not a.fragment and {k for k,v in urllib.parse.parse_qsl(a.query)}<=campaign and urllib.parse.unquote(a.path)==urllib.parse.unquote(b.path), "Source URL mismatch: "+info["url"]
            # A failed cached rendition may fall back to the reviewed original;
            # never work around rate limits.
            time.sleep(8)
            try:
                data,h=get(source["imageUrl"]);row["download"]="thumbnail"
                if not h.get('content-type','').startswith('image/') or not data:raise ValueError('Thumbnail did not return an image')
            except (urllib.error.HTTPError, ValueError) as e:
                if isinstance(e,urllib.error.HTTPError) and e.code==429:raise
                time.sleep(8);data,h=get(source["originalUrl"]);row["download"]="original"
            assert len(data)<=20_000_000 and h.get("content-type","").startswith("image/"),"Image MIME/size invalid"
            with Image.open(io.BytesIO(data)) as im:
                im.load();row["dimensions"]=list(im.size)
            row["cors"]=h.get("access-control-allow-origin","")
            row["pass"]=True
        except Exception as e:
            if isinstance(e,urllib.error.HTTPError) and e.code==429:limited=True
            row["pass"]=False;row["error"]=str(e)
        rows.append(row);print("SOURCE_CHECK "+json.dumps(row),flush=True)
finally:
    pathlib.Path("remaining-source-results.json").write_text(json.dumps(rows,indent=2))
if len(rows)!=4 or not all(x["pass"] for x in rows):raise SystemExit(1)
