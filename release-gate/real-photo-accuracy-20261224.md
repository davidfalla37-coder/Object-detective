# Real-photo gate — 24 December 2026
**HOLD — no user-facing activation, build or publication.** The first candidate (c05af821c2b7f9c9464465646dabfc8a577425b1) had a real product-family/reference regression. Revised common handler bundle marker `family-fix-10a17fa899711dba0271` fixed the observed regression on repeat investigations. This is a limited real-photo smoke test, not full release approval.

## Method and constraints
- Used actual 1.30.24 Free and Pro APK and iPhone web package identify handlers extracted verbatim and executed in a Node VM. Native camera, Android OCR, canvas, and DOM are unavailable; resized real photos with PIL, read genuine photo text using Tesseract as an Android OCR substitute, and used no OCR for iPhone. Pro's actual grouping function received six photos (five views and a detail crop), two composite sheets and original indexed OCR evidence. The handlers made a single request each and accepted the real identity-v3 response; render was instrumented, not visually tested.
- Tested only through the existing dedicated expired smoke function, with a temporary short-lived secret, exact request-body hashes, allowlisted cases and bounded calls. The deployed test-only source was retrieved and matched byte-for-byte each time. All three actual app identity paths go to the shared Free service; the first round also directly tested the candidate Pro support and live production handlers. The published three service endpoints never changed (versions 73, 63, 48). Dedicated smoke route was restored to original 14/14 file contents and JWT configuration after each round (final version 8); temporary token deleted. No keys or user data committed. No subscription or top-up purchased. Actual calls use existing API configuration and may consume its allowance; exact billing not independently checked.
- Real APC UPS photos: Wikimedia Commons, Rjluna2, CC BY-SA 4.0 (26 March 2020), from [label 1](https://commons.wikimedia.org/wiki/File:Apc_backup-ups_xs_1000_label1.jpg), [label 2](https://commons.wikimedia.org/wiki/File:Apc_backup-ups_xs_1000_label2.jpg), [front](https://commons.wikimedia.org/wiki/File:Apc_backup-ups_xs_1000_observe.jpg), [rear](https://commons.wikimedia.org/wiki/File:Apc_backup-ups_xs_1000_reverse.jpg), [bottom](https://commons.wikimedia.org/wiki/File:Apc_backup-ups_xs_1000_bottom.jpg); derived detail crop from label 1 shows BX1000 clearly. Controller photo and two Renault images are the existing approved packaged references; Renault photos are two separate example vehicles of the same generation/family, NOT proof of exact trim or same physical vehicle. Hammond enclosure is the same prior real fixture and image bytes, with caption 1593KGY rather than a printed identifier on the physical item.

## First candidate — eight real investigations
| Case | HTTP | Service seconds | Returned object | Model code | Exact status |
|---|---:|---:|---|---|---|
| free-ups | 200 | 15.76 | APC Back-UPS XS 1000 (BX1000) tower uninterruptible power supply | BX1000 | likely |
| free-controller | 200 | 13.14 | Sony PlayStation 5 wireless controller | Unknown | not_confirmed |
| pro-ups | 200 | 14.36 | APC Back-UPS XS 1000 (BX1000) tower uninterruptible power supply | BX1000 | likely |
| pro-car | 200 | 15.09 | Renault three-door hot hatch | Unknown | not_confirmed |
| ios-enclosure | 200 | 14.25 | Plastic electronics project enclosure with a blank end panel | Unknown | not_confirmed |
| ios-ups | 200 | 14.27 | APC Back-UPS XS 1000 (BX1000) tower uninterruptible power supply | BX1000 | likely |
| pro-service-ups | 200 | 12.53 | APC Back-UPS XS 1000 (BX1000) tower uninterruptible power supply | BX1000 | likely |
| production-enclosure | 200 | 14.94 | Plastic electronics project enclosure with a blank end panel | Unknown | not_confirmed |

All 8 HTTP 200, mean 14.29s. Correct BX1000 code in all four UPS investigations, **likely**, not independently certified by same-photo maker + code evidence. Both enclosure results withheld misleading caption. Actual live baseline on the same enclosure through shared route: 13.76s, wrong 1598KGY caption. New initial iPhone case 14.25s; recheck 14.52s. Timings are observations only, not a statistically significant speed comparison.
**Release-blocking regression:** controller and Renault were recognized as broad items but the safeguard wrongly stripped DualSense and Mégane RS family names. Real replies fed to the packaged comparison selectors: 0/3 editions would select the approved controller photo; 0/3 would select either approved Renault reference.

## Correction and targeted three-investigation repeat
- Clarified that an absent unique code is not an ambiguous character reading. Separate visual product family field; recover only distinctive visually supported family, not a code, when no primary evidence conflict/caption/accessory/serial issue. Block exact claims/catalogue promotion/fitment from family evidence; keep the family as likely for comparison. New six full-handler regression tests (two per route), no extra AI call per investigation.
- 171/171 server tests pass (165 initial); existing unchanged edition source checks 99 Free + 86 Pro + 79 iPhone = 264/264, and 18/18 packaged photo hashes verified previously.

| Case | HTTP | Service seconds | Returned object | Model code | Exact status |
|---|---:|---:|---|---|---|
| free-controller | 200 | 13.52 | Sony PlayStation DualSense wireless game controller (likely standard PS5 model) | Unknown | likely |
| pro-car | 200 | 15.39 | Renault Mégane III Renault Sport (R.S.) three-door hot hatchback | Unknown | likely |
| ios-enclosure | 200 | 14.52 | Two-piece electronics project enclosure with a blank end panel | Unknown | not_confirmed |

Actual reply replay into the **verbatim packaged** reference-selection functions and real embedded/relative image assets: Free, Pro and iPhone all select one licensed DualSense family comparison and two licensed Mégane III RS comparison images (trim not verified), restoring 9/9 selectable assets across editions. This is selector testing, not physical-device rendering and zoom. No catalogue match was returned in any of the eleven actual investigations; the AI independently recognized these objects. Reference availability for UPS/enclosure is not established by this test.

## Remaining activation gate
- All 11 real investigations returned HTTP 200; 8 first candidate + 3 corrected. The final correction is validated by the targeted real family/caption repeat and full mocked handler suite. It was not separately real-tested for the clear-label BX1000 after the correction or through the Pro support/production routes after the correction (these passed round 1). No broad model-accuracy rate is inferred from repeated fixtures.
- Before activating, run a broader locked real-photo set including clear primary labels on all editions, standalone parts/host/accessory cases, barcode/QR, reference availability/zoom and device history; verify phone UI and native Android OCR and iPhone behavior, plus no extra API cost. Independently check the active review and deploy only after permission; preserve exact deployed rollback snapshot 41549fc59f3e629271349e09bea3fe0b40e47d02.

## Reproducibility: fixture hashes
- `Apc_backup-ups_xs_1000_observe.jpg` SHA-256 `e74428acbb671d61dfb2e80e85edafbb59e3cee9d68f416efac1fd3d7c294246`
- `Apc_backup-ups_xs_1000_label1.jpg` SHA-256 `ee7899e0da42812a06409ba051926ef542a19f0e1576ee80d302d0419b871932`
- `Apc_backup-ups_xs_1000_bottom.jpg` SHA-256 `27c336d090a7ea43a00c46648ff428451d82a3a40c0066fcfd5ad4605c679ceb`
- `Apc_backup-ups_xs_1000_reverse.jpg` SHA-256 `c05bcd2b454d202279a234bf4d9ac1fafa66aace68894fe15f2c6b4d0c781e42`
- `Apc_backup-ups_xs_1000_label2.jpg` SHA-256 `8077352269975695c24ccf4f70a0cc056232f7b7182bcb6afa1f9b7bf5bd6e7c`
- `apc-detail.jpg` SHA-256 `b6c1776ac227a3cc1db6af327cc45acb0641d242867c25e8d3d84bf384e34da8`
- `dualSense.png` SHA-256 `06cde07334c28e2154d7b33b80b1a67bcfd667b319aa6e42514101fbf55f962b`
- `meganeFront.jpg` SHA-256 `9de00c18f5a9dfecb0cc6c8df4814ccbd6a4c4e570c0ccb9896968868cdb2cae`
- `meganeRear.jpg` SHA-256 `1cc78cca4429b0d7024de49138d020606f6f673045b793eb96d2c370ef144908`
- `1593K3B.jpg` SHA-256 `c5350ca82f16c6faed6dd61687deb6c3ffbecbf3b7295f702c99fa81282558c6`
