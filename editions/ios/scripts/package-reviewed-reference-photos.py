"""Package independently reviewed, freely reusable reference photographs.

Original bytes are pinned to Commons file SHA-1 metadata. No image search at
runtime is required for these particular category comparisons. They must never
be represented as exact model matches.
"""
import argparse
import base64
import hashlib
import json
import pathlib
import urllib.request

FILES = {
    "starterBattery": ("https://upload.wikimedia.org/wikipedia/commons/f/f0/Photo-CarBattery-top.jpg", "39db9596e663d758cac962398d4de7068059a5ff", 264176),
    "renaultBattery": ("https://upload.wikimedia.org/wikipedia/commons/1/14/FIAMM_SIL-Batteries_OEM_and_Aftermarket.jpg", "3b8ff7aed97610ff6449ebfdf24b4179e888ffbb", 2576131),
    'meganeFront': ('https://upload.wikimedia.org/wikipedia/commons/8/82/Renault_M%C3%A9gane_III_RS_facelift_01_China_2016-04-17.jpg', '30a0b469bf961c4e3d1ec971ed8ccf2a63bbb859', 397625),
    'meganeRear': ('https://upload.wikimedia.org/wikipedia/commons/6/6d/2014_Renault_Megane_Renaultsport_2.0_Rear.jpg', '4c4c584f5715602b3691a8a249c497f2e494616e', 4554229),
    'dualSense': ('https://upload.wikimedia.org/wikipedia/commons/3/3c/Playstation_DualSense_Controller.png', '86754d1bb768315b9fb7cefdabfea2e90e38c002', 3411742),
    'bodyScale': ('https://upload.wikimedia.org/wikipedia/commons/8/8d/Koerperfettwaage_1.jpg', 'd633cafe2a02b630419553a7dca2d54a81c9e552', 888362),
    'gShockGA2000': ('https://upload.wikimedia.org/wikipedia/commons/9/9d/G-Shock_GA-2000_Carbon_Core_Guard.jpg', '23f8cfab7b77ffb3a2cb8e26f207b7f18818895d', 1514884),
}

def verify(data, sha1, size):
    if len(data) != size or not (data.startswith(b"\xff\xd8") or data.startswith(b"\x89PNG\r\n\x1a\n")) or hashlib.sha1(data).hexdigest() != sha1:
        raise ValueError("Reference asset does not match the reviewed original")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--also-web", action="store_true")
    args = parser.parse_args()
    cache = pathlib.Path(".od-reference-cache")
    cache.mkdir(exist_ok=True)
    assets = {}
    for key, (url, sha1, size) in FILES.items():
        suffix = ".png" if url.endswith(".png") else ".jpg"
        path = cache / (key + suffix)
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
        mime = "png" if suffix == ".png" else "jpeg"
        assets[key] = "data:image/" + mime + ";base64," + base64.b64encode(data).decode("ascii")
        print(key + ": verified original photo, " + str(size) + " bytes")
    html = pathlib.Path("app/src/main/assets/index-2.html")
    text = html.read_text(encoding="utf-8")
    marker = "/*OD_PACKAGED_REFERENCE_PHOTOS*/{}"
    if text.count(marker) != 1:
        raise ValueError("Expected exactly one reference image package marker")
    packaged = text.replace(marker, json.dumps(assets, separators=(",", ":")))
    html.write_text(packaged, encoding="utf-8")
    wrapper = pathlib.Path("app/src/main/assets/index.html")
    if wrapper.read_text(encoding="utf-8") != text:
        raise ValueError("iPhone wrapper entrypoints must agree before packaging")
    wrapper.write_text(packaged, encoding="utf-8")
    if args.also_web:
        web = pathlib.Path("index.html")
        web_text = web.read_text(encoding="utf-8")
        if web_text != text or web_text.count(marker) != 1:
            raise ValueError("Web and wrapper source must agree before packaging")
        web_assets = pathlib.Path("od-reference-assets")
        web_assets.mkdir(exist_ok=True)
        paths = {}
        for key, (url, sha1, size) in FILES.items():
            suffix = ".png" if url.endswith(".png") else ".jpg"
            blob = (cache / (key + suffix)).read_bytes()
            verify(blob, sha1, size)
            destination = web_assets / (key + suffix)
            destination.write_bytes(blob)
            paths[key] = destination.as_posix()
        web.write_text(web_text.replace(marker, json.dumps(paths, separators=(",", ":"))), encoding="utf-8")
        print("Web: seven verified same-origin photographs are loaded on demand.")

if __name__ == "__main__":
    main()
