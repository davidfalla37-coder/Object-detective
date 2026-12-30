# Advanced identification quality report — 30 December 2026

Branch: `quality/deep-identification-20261230`.
No release, deployment, APK/AAB build or paid top-up.

## Actual photo investigations

[Actual preview workflow](https://github.com/davidfalla37-coder/Object-detective/actions/runs/52793974999) ran six blind investigations on eight new Wikimedia photographs, with varied photos across the three staged UIs. Ground truth/source metadata was not sent to the app/model. Independent OCR was simulated using Tesseract for the two Android editions; the web iPhone UI used visual input only. The photo run used the existing preview service, six POSTs, no retries.

| Edition | Ground truth | Returned identification | UI elapsed | Reference | Assessment |
|---|---|---|---:|---|---|
| Android Free | Two automotive brake calipers sitting on a brake rotor | Volkswagen/Audi hydraulic sliding disc brake caliper pair with carriers, hoses and brake discs | 12.60 s | Missing | Type correct; fitment explicitly unconfirmed |
| Android Pro | Siemens LOGO! 8 12/24 RCE programmable logic module | Industrial programmable logic relay controller board assembly with LCD and keypad | 10.35 s | Missing | Type only; Siemens model missed |
| iPhone web | Raspberry Pi 4 Model B single-board computer (source says 4GB) | Raspberry Pi 4 Model B single-board computer | 8.61 s | Independent source | Correct detailed identity; likely, not confirmed |
| Android Free | Nikon AF-S Nikkor 50mm f/1.4G lens | Nikon AF-S NIKKOR 50mm f/1.4G autofocus prime camera lens | 9.35 s | Same input source | Correct detailed identity; likely, not confirmed |
| Android Pro | 1967 British pre-decimal halfpenny, obverse and reverse | 1967 British Elizabeth II pre-decimal halfpenny coin | 9.63 s | Same input source | Correct detailed identity; likely, not confirmed |
| iPhone web | Acer palmatum (Japanese maple) leaf | Detached red maple leaf with stalk | 7.96 s | Missing | Maple leaf; species not confirmed |

6/6 type matches; three matched the specific source identity (Pi, lens, coin); 6/6 HTTP success; mean 9.75 s, range 7.96–12.60 s. Three references displayed; only one was independently sourced. No exact model was independently confirmed. Do not generalize six cases into a global accuracy score.

## Controlled tests and corrections

Initial run: 48/48 cross-route identification evidence cases passed; 30/36 reference checks passed; 200/200 existing regression checks passed. Six failures corresponded to two repeatable accessory-vs-host issues across all three editions: a lens cap passed as a lens; an ink cartridge passed as a printer.

Fixed host/accessory title gates across Free, Pro, iPhone source and both wrappers; also applied the gate to Openverse and both legacy server compatibility selectors. Matching actual accessories is retained; photos titled as the host with an accessory remain eligible. No other feature altered intentionally.

[Retest workflow](https://github.com/davidfalla37-coder/Object-detective/actions/runs/52794756952) verified 183/183 new checks (84 original + 99 more including wrappers, legacy routes, positive/negative controls and iPhone wrapper equality) and 200/200 existing checks. Total 383/383; zero failures, skips or cancellations. The live photo run was on the pre-fix source; no further chargeable photo investigations performed.

## Remaining quality work

- Obtain independent comparison photos or transparently mark the reference unavailable; avoid treating the same source image as independent evidence.
- Improve industrial controller model-level recognition from mixed views, especially noisy OCR.
- Nature identification should provide a species-level candidate with uncertainty when evidence permits, and request a suitable follow-up.
- Measure physical-device OCR and native photo workflows including 15 originals in Pro; do not confuse browser-based proof with device coverage.
- No modification to production or subscriptions.

The JSON report contains raw response details and source/credit information. All source images were independent of earlier tests.
