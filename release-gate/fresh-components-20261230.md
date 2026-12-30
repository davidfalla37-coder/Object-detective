# Fresh real-photo component and household acceptance — 30 December 2026

HOLD for reference completeness. No app or backend code modified, no new builds, live deployment, publishing or purchase/top-up. Six actual one-shot model calls against the existing preview routes, using the real staged edition identification UI with isolated Chromium browser contexts (no physical devices/native OCR). All six source photos independently selected from Commons; filename anonymised, metadata stripped, resized/re-encoded. Source and licence details retained with raw responses. No expected answer included in the requests. Three initially unavailable source photos retried as standard smaller thumbnails after a cooldown and spaced requests; no successful AI request repeated, and no AI retries.

Initial run: https://github.com/davidfalla37-coder/Object-detective/actions/runs/52792026293 (failed automatic gate because three downloads were 429 and a CV-joint regex false negative).
Completion run: https://github.com/davidfalla37-coder/Object-detective/actions/runs/52792536905 (all three previously unsubmitted cases passed).

| Edition | Source answer | Actual result | UI elapsed | Confidence | Source-supported verdict |
| --- | --- | --- | ---: | ---: | --- |
| Android Free | CV joint with split ABS tone ring | Outer driveshaft constant-velocity (CV) joint assembly with toothed ABS ring | 11.564s | 98% | Correct type; part/fitment unconfirmed; initial regex missed parenthesised wording |
| Android Pro | Turbocharger | Exhaust-driven engine turbocharger assembly | 10.877s | 99% | Correct type; part/fitment unconfirmed |
| iPhone web | SKF ball bearing | SKF 51208 single-direction thrust ball bearing | 8.865s | 99% | Correct type and maker; 51208 candidate not independently verified |
| Android Free | ABB ESB 20-20 two-pole relay | ABB ESB 20-20 two-pole DIN-rail installation contactor | 8.642s | 99% | Correct source-supported model candidate, exact confirmation withheld |
| Android Pro | Penny Black postage stamp | British Penny Black one-penny postage stamp (design identified; originality unverified) | 8.530s | 99% | Correct design; no authenticity claim |
| iPhone web | Bialetti Moka Express | Faceted stovetop moka pot | 8.241s | 99% | Correct broad type, brand/model not established |

Six of six broad types correct by manual review; six HTTP 200; 8.24–11.56s, mean 9.45s. Zero independently established exact model/part-number claims. Reported confidence is the app's confidence, not measured calibration. No general accuracy claim from six samples.

Reference photos: 1/6 displayed (ABB family-labelled, same original source photograph as input; therefore not an independent reference). 5/6 did not display a photo. The harness allowed existing Commons/Wikidata/Openverse public GETs but blocked extra paid AI POSTs and unrelated domains. It did not verify physical-device reference browsing, distinct comparison source quality, or arbitrary retailer results. Reference-search POST blocked count = 0 on each fresh case. 

Code inspection: the existing shared type-example fallback explicitly excludes is_vehicle_part=true; also its allowed type list omits the fresh stamp, bearing and moka pot cases. This is a concrete coverage gap, not proof that every possible exact reference search would fail. Next: add reviewed automotive and engineering same-type references, distinct from input, clearly marked not exact/no fitment assurance, plus common everyday categories; guard accessories, replicas, diagrams and near-neighbour models, repeat tests with fixture outcomes without extra API use, and never label an example as a verified exact model.

Raw combined results retain original auto-score and selected source URL, licence, hash, returned engine evidence, UI timing and reference state. Initial unavailable attempts preserved in initial-results file. 
