"""Package independently reviewed, freely reusable reference photographs.

Original bytes are pinned to Commons file SHA-1 metadata. No image search at
runtime is required for these particular category comparisons. They must never
be represented as exact model matches.
"""
import base64
import hashlib
import json
import pathlib
import urllib.request

FILES = {
    "starterBattery": ("https://upload.wikimedia.org/wikipedia/commons/f/f0/Photo-CarBattery-top.jpg", "39db9596e663d758cac962398d4de7068059a5ff", 264176),
    "renaultBattery": ("https://upload.wikimedia.org/wikipedia/commons/1/14/FIAMM_SIL-Batteries_OEM_and_Aftermarket.jpg", "3b8ff7aed97610ff6449ebfdf24b4179e888ffbb", 2576131),
}

def verify(data, sha1, size):
    if len(data) != size or not data.startswith(b"\xff\xd8") or hashlib.sha1(data).hexdigest() != sha1:
        raise ValueError("Reference asset does not match the reviewed original")

def main():
    cache = pathlib.Path(".od-reference-cache")
    cache.mkdir(exist_ok=True)
    assets = {}
    for key, (url, sha1, size) in FILES.items():
        path = cache / (key + ".jpg")
        if path.exists():
            data = path.read_bytes()
        else:
            req = urllib.request.Request(url, headers={"User-Agent": "ObjectDetectiveReference/1.0 (https://github.com/davidfalla37-coder/Object-detective)"})
            with urllib.request.urlopen(req, timeout=30) as response:
                if not response.geturl().startswith("https://upload.wikimedia.org/"):
                    raise ValueError("Unexpected reference redirect")
                data = response.read(size+1)
            verify(data, sha1, size)
            path.write_bytes(data)
        verify(data, sha1, size)
        assets[key] = "data:image/jpeg;base64," + base64.b64encode(data).decode("ascii")
        print(key + ": verified original photo, " + str(size) + " bytes")
    html = pathlib.Path("app/src/main/assets/index-2.html")
    text = html.read_text(encoding="utf-8")
    marker = "/*OD_PACKAGED_REFERENCE_PHOTOS*/{}"
    if text.count(marker) != 1:
        raise ValueError("Expected exactly one reference image package marker")
    html.write_text(text.replace(marker, json.dumps(assets, separators=(",", ":"))), encoding="utf-8")

if __name__ == "__main__":
    main()
