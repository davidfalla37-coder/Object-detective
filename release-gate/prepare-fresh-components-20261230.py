# Prepare genuine, independently sourced photo inputs. No AI or deployment here.
import json, pathlib, hashlib, urllib.request, urllib.parse, io
from PIL import Image, ImageOps
cases=json.loads(pathlib.Path("release-gate/fresh-components-20261230.json").read_text())
out=pathlib.Path("fresh-component-inputs");out.mkdir(exist_ok=True)
results={}
for c in cases:
    name=c["file"].replace(" ","_")
    md5=hashlib.md5(name.encode()).hexdigest()
    url=f"https://upload.wikimedia.org/wikipedia/commons/{md5[0]}/{md5[:2]}/{urllib.parse.quote(name)}"
    rec={"source":c["source"],"author":c["author"],"license":c["license"]}
    try:
        req=urllib.request.Request(url,headers={"User-Agent":"ObjectDetectiveQA/1.0 (independent photo regression; GitHub Object-detective)"})
        with urllib.request.urlopen(req,timeout=35) as r:
            if not r.headers.get("Content-Type","").startswith("image/"): raise ValueError("Not an image")
            raw=r.read(20_000_001)
        if len(raw)>20_000_000: raise ValueError("Image too large")
        rec["sha256"]=hashlib.sha256(raw).hexdigest()
        with Image.open(io.BytesIO(raw)) as im:
            im=ImageOps.exif_transpose(im).convert("RGB")
            rec["original_dimensions"]=list(im.size)
            im.thumbnail((1450,1450))
            rec["input_dimensions"]=list(im.size)
            clean=Image.new("RGB",im.size);clean.paste(im)
            clean.save(out/(c["id"]+".jpg"),quality=90,optimize=True)
        rec["ready"]=True
    except Exception as e:
        rec["ready"]=False;rec["error"]=str(e)[:250]
    results[c["id"]]=rec
    print("PHOTO_PREP",c["id"],json.dumps(rec),flush=True)
(out/"manifest.json").write_text(json.dumps(results,indent=2))
