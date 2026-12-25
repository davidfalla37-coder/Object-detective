# Real-photo accuracy and billing gate — 25 December 2026

**HOLD: source-only quality candidate.** No APK/AAB/iOS build, release, charge, customer-route change, production migration or billing activation.

## Fresh, independently chosen images

Six subjects not used in the earlier regression set. Independent Commons source records were selected as the answer key; images were downloaded, EXIF/filename stripped, resized and compressed before testing. No expected answer was sent to the AI. Each test used the actual 1.30.24 edition identification click handler in a Node harness, together with a real photo, actual staged AI endpoint and one real response. Android OCR was approximated with Tesseract; the native cameras, WebView, on-device OCR, iOS Safari and reference rendering were not physically exercised. Six additional AI calls used existing allowance; no top-up. These are small samples, not an accuracy percentage for the whole app.

| Edition | Independent ground truth | Returned | Time | Verdict |
|---|---|---|---:|---|
| Free | Nokia 3310 | Nokia 3310 (likely original) | 13.931 s | Product family correct; printed code unverified |
| Free | Matchbox Y1 Ford Model T toy | Early touring-car die-cast model | 12.719 s | Broad type only; asks for underside |
| Pro | Makita DHP453 | Makita DHP453 | 10.826 s | Correct candidate code; not verified exact |
| Pro | Canon EOS 600D | Canon EOS 600D | 10.794 s | Correct camera; lens claim not separately validated |
| iPhone | Hohner Marine Band harmonica | Hohner Marine Band, Classic likely | 11.236 s | Correct family; subvariant unverified |
| iPhone | Monstera deliciosa | Likely Monstera deliciosa | 10.368 s | Correct species candidate; full-plant view requested |

6/6 HTTP 200. All 6 broadly correct; 5/6 at source-supported product/model/species-family level; 0 verified exact claims (including non-product species). Average 11.65 s; range 10.37–13.93 s; not a representative speed benchmark. Prices were AI estimates, not verified sales evidence. Side-by-side matching for these new subjects and device-native results remain open gates; do not count a source answer key as an independent comparison result.

Source and author credits (original photos not redistributed here; resized/re-encoded only for isolated testing):
- [Nokia 3310 mobile phone](https://commons.wikimedia.org/wiki/File:Nokia_3310_mobile_phone.jpg) — Santeri Viinamäki, CC BY-SA 4.0.
- [Matchbox Y1 Ford Model T](https://commons.wikimedia.org/wiki/File:Matchbox_No._Y1_1960s_Ford_Model_T_01.jpg) — Frank Behnsen, CC BY-SA 3.0.
- [Makita DHP453](https://commons.wikimedia.org/wiki/File:Makita_dhp453.jpg) — Pixeltest, CC BY-SA 4.0.
- [Canon EOS 600D](https://commons.wikimedia.org/wiki/File:Canon_EOS_600D.jpg) — Przemysław Jahr / Wikimedia Commons, public domain.
- [Marine Band harmonica](https://commons.wikimedia.org/wiki/File:Marine_Band_harmonica_in_box.jpg) — Lambtron, CC BY-SA 4.0.
- [Monstera deliciosa](https://commons.wikimedia.org/wiki/File:New_monstera_leaf_with_one_hole.jpg) — Secretlondon, CC BY-SA 4.0.
- Licences: https://creativecommons.org/licenses/by-sa/4.0/ and https://creativecommons.org/licenses/by-sa/3.0/.

## Prior regression samples (not new subjects)

Six real-photo requests returned HTTP 200 in 11.135–17.313 s: Omron BF-212 (exact label), FIAMM two independent batteries in one frame (unsafe mixed valuation, corrected in deterministic guard), Dell D/Dock PD01X (likely), APC Back-UPS XS 1000/BX1000 (likely), G-Shock GA-2000 series (likely), and Sony DualSense family (likely). The two-battery response is now replayed through all three routes; model/price/fitment withheld and single-item photo requested. Single battery plus charger, earbuds plus case and past verified models remain intact. Actual leading "Likely G-Shock GA-2000 series" wording now picks a licensed family reference in all editions; different series/variant still rejected. Offline reference selector replay found the already-reviewed DualSense image and G-Shock family image. Omron uses an honest different-model type example plus manufacturer link. No verified pinned Dell/APC reference photo was found by that replay; online searches and actual mobile rendering remain open gates.

## Automated checks

- 183/183 full staged identity service tests (all three routes).
- 19/19 model conflict and legacy photo tests.
- 12/12 each across Free, Pro, iPhone series and variant tests (36/36).
- 45/45 staged billing server tests, including disabled-by-default and missing-credentials tests.
- Shared source check: nine regions and identical iPhone derivations.
- Previous billing workflow 51424182198, rerun compile job 160233529989, DB 160233532271, server verify 160233569408 all passed. Native checkout/controller source identical to tested staging branch. No new binary built here.
- Restored isolated QA endpoint original 41 files byte-for-byte and JWT configuration, version 15; customer routes unchanged: shared Free/iOS v73, Pro support v63, production v48. QA auth expired/removed.

## Subscription gate

Play Console showed production 71/1.30.24 still under review and Subscriptions showed missing requirements: a Google Payments merchant profile is required. Owner must create/select the profile in Play Console, then set up the agreed GBP £7.99 monthly and £69.99 annual plans. Billing server modules are selectively carried forward from tested staging (not a merge of the divergent older app). No production configuration or payment is active. Real licensed test purchases, restore, cancellation, refund/expiry/renewal, auth and server-side usage cost protection remain mandatory. iOS paid checkout is not demonstrated; do not enable any paid route before independent platform validation. Lifetime Pro promise for founding testers still needs implementation/verification.

Next testing practice: automatically choose new real photographs in unrelated categories with separately recorded answer keys, test using actual edition handlers, retain failed cases in regression suite, and track exact vs family vs broad vs wrong, comparison photos and latency separately. Do not count old fixtures as new coverage. No publication without Dave's approval.
