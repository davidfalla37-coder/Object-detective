#!/usr/bin/env python3
"""Synchronise common comparison/barcode code and derive the iPhone test from Free.
Source-only. Never builds, commits, deploys or uploads. Python standard library only.

Check:
  python sync_shared_editions.py check --free FREE.html --pro PRO.html --ios IOS.html
Generate new candidates from a reviewed baseline:
  python sync_shared_editions.py generate --free UPDATED_FREE.html --baseline-free PREVIOUS_FREE.html \
    --pro PREVIOUS_PRO.html --ios PREVIOUS_IOS.html --output NEW_EMPTY_DIRECTORY
"""
import argparse
import importlib.util
import re
from pathlib import Path

# Each pair has unique anchors and identical content in the reviewed 1.30.22
# editions. Differences outside these regions (including Pro-specific identification,
# extra data and reference orchestration) must be reviewed, never overwritten.
BLOCKS = (
    ("reference validation", "function refWords(s){", "function refRetryDelay(header,now=Date.now()){"),
    ("reference compatibility", "function refVariantCompatible(data,title){", "function refPrimaryObject(data){"),
    ("reference query planning", "function refStarterBattery(data){", "// Commons may add/change campaign parameters"),
    ("curated catalogue comparisons", "// Curated catalogue data is reference-only:", "// A named product family"),
    ("stored verified reference", "// Commons may add/change campaign parameters", "async function searchReferenceCatalogue(data,query,allowEarly=false){"),
    ("reference presentation/history", "function odShowCatalogueCandidate(data){", "function render(data,saveResult=true){"),
    ("barcode scan dispatch", "window.onNativeBarcodeScanned=function", 'scannerEl("open-scanner").addEventListener'),
    ("barcode product lookup", "  function normalizeManualBarcode(", '  scannerEl("scanner-search-product").addEventListener'),
    ("comparison zoom", "// OD_COMPARISON_ZOOM_START", "// OD_COMPARISON_ZOOM_END"),
)
VERSION = re.compile(r'<meta name="od-build" content="(\d+(?:\.\d+)+)">')
FEEDBACK_VERSION = re.compile(r"'App version: (\d+(?:\.\d+)+)'")

def read(path):
    return Path(path).read_bytes().decode("utf-8")

def bounds(source, label, start, end):
    if source.count(start) != 1 or source.count(end) != 1:
        raise ValueError(f"{label}: one occurrence of each shared anchor required")
    a = source.index(start)
    b = source.index(end)
    if b <= a:
        raise ValueError(f"{label}: shared anchors out of order")
    return a, b

def region(source, block):
    a, b = bounds(source, *block)
    return source[a:b]

def canonical_block(source, block):
    # Previous Pro formatting differs by one empty line at the tail of the query
    # planning region only. The trailing whitespace is not executable code.
    return region(source, block).rstrip()

def version(source, pattern=VERSION):
    hits = pattern.findall(source)
    if len(hits) != 1:
        raise ValueError("Expected precisely one version marker")
    return hits[0]

def replace_version(source, old, new):
    if version(source) != old or version(source, FEEDBACK_VERSION) != old:
        raise ValueError("Version markers disagree with the reviewed baseline")
    return FEEDBACK_VERSION.sub(f"'App version: {new}'", VERSION.sub(f'<meta name="od-build" content="{new}">', source))

def derive_ios(free):
    script = Path(__file__).with_name("sync-iphone-web.py")
    spec = importlib.util.spec_from_file_location("sync_iphone_web", script)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.sync(free)

def check(free, pro, ios):
    fv = version(free)
    if fv != version(pro) or fv != version(ios):
        raise ValueError("Edition build versions disagree")
    if fv != version(free, FEEDBACK_VERSION) or fv != version(pro, FEEDBACK_VERSION):
        raise ValueError("Feedback version disagrees")
    if ios != derive_ios(free):
        raise ValueError("iPhone source is not an exact generated Free adaptation")
    for block in BLOCKS:
        # Check actual reference and barcode code, not only the displayed version.
        c = canonical_block(free, block)
        if canonical_block(pro, block) != c or canonical_block(ios, block) != c:
            raise ValueError(f"{block[0]} diverges between editions")
    print(f"PASS: {fv}, exact iPhone derivation and {len(BLOCKS)} shared sections")

def skeleton(source):
    # Replace shared blocks with labels, preserving everything outside them.
    # Recompute positions on each replacement to avoid shifting offsets.
    for block in BLOCKS:
        a, b = bounds(source, *block)
        source = source[:a] + f"\n# SHARED {block[0]}\n" + source[b:]
    return replace_version(source, version(source), "0.0.0")

def generate(old_free, new_free, old_pro, old_ios):
    check(old_free, old_pro, old_ios)
    fv, nv = version(old_free), version(new_free)
    if version(new_free, FEEDBACK_VERSION) != nv:
        raise ValueError("Updated Free feedback version differs")
    if tuple(map(int, nv.split("."))) < tuple(map(int, fv.split("."))):
        raise ValueError("Version rollback is not allowed")
    if skeleton(old_free) != skeleton(new_free):
        raise ValueError("Free edits outside managed common sections require explicit platform review")
    pro = old_pro
    for block in BLOCKS:
        a, b = bounds(pro, *block)
        old_region = region(pro, block)
        if canonical_block(pro, block) != canonical_block(old_free, block):
            raise ValueError(f"{block[0]}: unexpected Pro divergence")
        if canonical_block(new_free, block) != canonical_block(old_free, block):
            updated = canonical_block(new_free, block)
            tail = old_region[len(old_region.rstrip()):]
            pro = pro[:a] + updated + tail + pro[b:]
    pro = replace_version(pro, fv, nv)
    ios = derive_ios(new_free)
    check(new_free, pro, ios)
    # Every unmapped Pro byte (apart from the version) must remain intact.
    if skeleton(pro) != skeleton(old_pro):
        raise ValueError("Unexpected change outside managed Pro sections")
    return pro, ios

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("mode", choices=("check", "generate"))
    for name in ("free", "pro", "ios"):
        p.add_argument("--" + name, required=True, type=Path)
    p.add_argument("--baseline-free", type=Path)
    p.add_argument("--output", type=Path)
    args = p.parse_args()
    free, pro, ios = map(read, (args.free, args.pro, args.ios))
    if args.mode == "check":
        check(free, pro, ios)
        return
    if not args.baseline_free or not args.output:
        p.error("generate requires --baseline-free and --output")
    # No in-place overwrites are supported. Check everything before writing.
    if args.output.exists():
        p.error("output directory must not exist")
    pro, ios = generate(read(args.baseline_free), free, pro, ios)
    args.output.mkdir()
    for name, content in (("Free.html", free), ("Pro.html", pro), ("iPhone.html", ios)):
        (args.output / name).write_bytes(content.encode("utf-8"))
    print("Generated three source candidates only; no build or publication.")

if __name__ == "__main__":
    main()
