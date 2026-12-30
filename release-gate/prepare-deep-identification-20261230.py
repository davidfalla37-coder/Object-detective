import json, pathlib, hashlib, urllib.request, urllib.parse, urllib.error, io, time, shutil, subprocess
from PIL import Image, ImageOps
cases=json.loads(pathlib.Path("release-gate/deep-identification-cases-20261230.json").read_text())
out=pathlib.Path("deep-inputs");out.mkdir(exist_ok=True)
results={};limited=False
for c in cases:
    records=[]; rows=[]
    for i,p in enumerate(c["photos"]):
        name=p["file"].replace(" ","_")
        md5=hashlib.md5(name.encode()).hexdigest()
        width=p["width"]
        escaped=urllib.parse.quote(name)
        url=f"https://upload.wikimedia.org/wikipedia/commons/thumb/{md5[0]}/{md5[:2]}/{escaped}/{width}px-{escaped}"
        rec={"source":p["source"],"author":p["author"],"license":p["license"],"index":i}
        try:
            if limited: raise ValueError("Not attempted after photo provider rate limiting")
            time.sleep(8)
            req=urllib.request.Request(url,headers={"User-Agent":"ObjectDetectiveQA/1.0 (independent photo regression; GitHub Object-detective)"})
            with urllib.request.urlopen(req,timeout=35) as r:
                if not r.headers.get("Content-Type","").startswith("image/"): raise ValueError("Not an image")
                raw=r.read(20_000_001)
            if len(raw)>20_000_000: raise ValueError("Image too large")
            rec["sha256"]=hashlib.sha256(raw).hexdigest()
            with Image.open(io.BytesIO(raw)) as im:
                im=ImageOps.exif_transpose(im).convert("RGB");im.thumbnail((1450,1450))
                rec["input_dimensions"]=list(im.size)
                clean=Image.new("RGB",im.size);clean.paste(im)
                path=out/(c["id"]+"-"+str(i)+".jpg")
                clean.save(path,quality=90,optimize=True)
                # Read the actual image independently; never pass expected answers.
                if c["edition"]!="iPhone web" and shutil.which("tesseract"):
                    ocr=subprocess.run(["tesseract",str(path),"stdout","--psm","11"],capture_output=True,text=True,timeout=25)
                    if ocr.returncode==0 and ocr.stdout.strip():rows.append({"photoIndex":i,"text":ocr.stdout.strip()[:1800]})
            rec["ready"]=True
        except Exception as e:
            if isinstance(e,urllib.error.HTTPError) and e.code==429:limited=True
            rec["ready"]=False;rec["error"]=str(e)[:250]
        records.append(rec)
        print("DEEP_PHOTO "+c["id"]+" "+json.dumps(rec),flush=True)
    results[c["id"]]={"ready":all(p["ready"] for p in records),"photos":records,"ocr_rows":rows}
(out/"manifest.json").write_text(json.dumps(results,indent=2))
