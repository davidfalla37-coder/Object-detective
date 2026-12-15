# Object Detective checkpoint — 15 December 2026

Stop development for tonight. Resume with verification rather than another untested expansion. Last observed preview database: 1,760 product rows, 78 brands, 44 categories, 2,457 staged review rows, no duplicate model codes within normalized brands. Counts are not accuracy measurements; individual sources and rights must be reviewed. 130 generic automotive component types are in preview code, not 130 extra exact part numbers.

## Saved changes on catalogue-data-import
- b2154ca6cbe944ba8dfcb13c82a234bdc42c9cd0: catalogue categories and matcher changes; CI result not confirmed.
- 6120da8f38d040ebfbba3190f88c6662a587e118: automotive reference wired into preview handlers; ten inline logic checks passed, full CI and deployed behavior unverified.
- a07b24c8a04ad8ded345f083d04cce1cb120318a: CC0 automotive candidate import workflow; retrieval not confirmed, no new part numbers counted from it. Verify Wikidata property and licensing before import.

## Next session
1. Verify CI and importer output; review source accuracy, rights, and model-code conflicts. Confirm catalogue matcher actually accesses database rows and verify fallback behavior.
2. Inspect integration against current Free, Pro and iPhone test versions; run regression and build checks, keeping live endpoints and production unchanged.
3. Provide isolated Android test APK; Dave tests cars/motorcycle parts, sensors, tools, earbuds, watches, barcode/QR, side-by-side images, history, and speed. Verify no incorrect fitment claims. Test iPhone parity and Free/Pro entitlement behavior.
4. Only after satisfactory tests, prepare a signed production AAB for Play Console with correct production package, increased version code, approved features and billing checks. Confirm signing/build success and provide actual artifact link; do not upload or release automatically. No release-ready artifact verified tonight.

Constraints: no new paid services, no unapproved spending, protect current live app, no promises of 100% identification. Keep updates concise.