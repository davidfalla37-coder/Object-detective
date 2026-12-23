# 23 December 2026 — reviewed 1.30.23 candidate; not published

## Real-photo service test
One bounded run, exactly six actual requests through the shared Free preview identification service, no retries: https://github.com/davidfalla37-coder/Object-detective/actions/runs/51422261937
- Free DualSense: correct controller family, likely model 74%, 11.4s, packaged family photo displayed.
- Pro DualSense: correct family, likely model 74%, 9.0s, packaged family photo displayed.
- iPhone web DualSense: correct family, likely model 74%, 8.7s; reference still searching when the original harness sampled.
- Free starter battery: correct category, exact model not confirmed, 11.4s; category-only comparison displayed.
- Pro Renault Mégane III R.S.: correct family, likely specification 74%, 11.2s; family photo displayed.
- iPhone web G-Shock wristwatch: correct type, 10.3s; exact model not established by displayed title; reference still searching at original harness sample.
The original harness incorrectly allowed the initial "Finding" note to prematurely satisfy the reference wait, so the 2 iPhone reference failures were inconclusive rather than proof of absent photos. All six broad types correct, NOT six independently verified exact model matches. No more paid model calls made.

## Reviewed 1.30.23 changes
- Pro Commons search restores same named-product fallback as Free and iPhone.
- Optional explicitly-labelled type-only photograph when object-type confidence is >=85%, specific unambiguous object type, verified original Commons metadata, attributable commercially reusable licence; accessory/diagram/replica guards. Ranked lower than model/family/design leads; not evidence of value, condition, specifications or compatibility.
- Same six SHA-1-pinned original photographs packaged in all comparison APKs. Web candidate serves six original static files on demand from its own origin; no provider wait for them. No hosted iPhone page published.
- Planned UK price display £7.99/month and £69.99/year; voluntary upgrade/Free choice in Free source. Play purchases remain disabled pending configured product and payments. No bank or Play Console changes.
- Stale source-listing test expected “View manufacturer photos” even where no photo verified; corrected to require honest source link and exact href.
- Build 70, version 1.30.23.

## Verified automated acceptance
https://github.com/davidfalla37-coder/Object-detective/actions/runs/51423815428 : success.
- Full source suite: 190 Free + 101 Pro + 48 iPhone = 339 test executions, zero failing.
- 12/12 browser checks decode/render genuine packaged images with proper family/category labels and source/credit, across Free, Pro, comparison wrapper and web. Model outputs replayed, not a second live AI batch.
- 3/3 mobile-sized browser workflows exercised photo selection, result, correction, history and deletion, barcode fallback with simulated service. No physical Samsung S25/iPhone test, no native OCR/camera validation in browser.

## Verified candidate builds (no release)
- Free and production AAB: https://github.com/davidfalla37-coder/Object-detective/actions/runs/51424191965 : both jobs success. Commit 2775a9ad6e51300c89227692a4d1fd2d7623b8a5.
- Pro: https://github.com/davidfalla37-coder/Object-detective/actions/runs/51424182175 : success. Commit 79c49cac50c7ae8203c952e5cf6aa9915eb29cd9.
- iPhone comparator APK and web candidate: https://github.com/davidfalla37-coder/Object-detective/actions/runs/51424186850 : success. Commit 038ab7e59ad54eea59078ffb5653316e5feb324d.
- Separate staged billing workflow https://github.com/davidfalla37-coder/Object-detective/actions/runs/51424182198 : source and entitlement verification passed, Android compile job blocked by Maven Central HTTP 429 resolving dependency POMs, not a demonstrated billing-code failure. Actual Pro signed APK build passed. Billing not enabled or live purchase-tested.
- Exact final ZIP/AAB payloads validated build marker, pricing, six asset hashes, archive integrity. 
- All test ZIP SHA256 be0fa56c2bd6d037d28d422317c93aaed8cfb663a20ed5fdad3d43c5bb947583, 116107582 bytes. AAB SHA256 071a3217df9419e843d10dd0f75b70120144f44565e2193d135ad338bf34e9fa, 34332769 bytes. Web ZIP SHA256 39ec51ff9ca7c81b5784644054a51289195879b18c647abfee9e27fb6eb1d6b5, 13214307 bytes. All three saved to user Library.

## Remaining live release gate
Production identification is version 47; shared Free preview tested above is version 73. Both advertise identity-v3 but differ in evidence/guard/catalogue implementation. Production route served by the signed AAB has NOT been real-photo-tested this turn. Current production barcode service was not updated. Do not publish, activate billing, or modify production service without approval. Additional live tests requested separately within the existing allowance. No exact-result or reference-coverage guarantee can be made for arbitrary real-world objects; keep missing-photo states honest. 
