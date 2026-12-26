# Production recognition hotfix gate — 26 December 2026

**APPROVED AND DEPLOYED — production recognition v49 only, 26 December 2026.** This isolates the production gap while release 71 (1.30.24) remains in Google review. On a freshly refreshed Play Console, managed publishing remains on, release 71 is in review and nothing is ready for publication. Do not cancel the existing review, release APK/AAB, modify store listing, activate subscriptions or deploy customer routes without approval.

## Actual production source vs candidate

Read-only Supabase snapshots confirmed production `investigate-object` version 48 (13 source files), Free/iOS shared service v73 and Pro support v63. Compared the version-48 production source, not a guess about installed clients, using seven controlled responses replayed through its actual HTTP handler with network/model access mocked; this is a focused regression set, not an app-wide accuracy percentage.

| Focused fixture | Captured production v48 | Staged production |
|---|---|---|
| External image caption accepted as model | Fail | Pass |
| Ambiguous model characters accepted with apparent OCR | Fail | Pass |
| Matching package promoted to exact | Fail | Pass |
| Visual family returned as printed code | Fail | Pass |
| Two independent starter batteries treated as one fitment/valuation | Fail | Pass |
| Valid supported exact Samsung model | Pass | Pass |
| Recognisable unbranded ceramic jug | Pass | Pass |

Captured production passed 2/7; staged production passed 7/7. The candidate has the evidence-origin check and structured model transcription fields absent from v48. Four changed/new server files compared to the captured source: `index.ts` (structured model evidence prompt and validation), `identity-label-evidence.mjs` (same-kind multi-object guard), `legacy-reference-photo.mjs` (strict model code), new `exact-model-evidence.mjs` (evidence boundaries including disputed headline fix). All other source files are byte-identical to captured production. Existing public endpoint smoke returned GET 405 and empty-photo POST 400, confirming it is reachable and rejects missing photos before model invocation. Same endpoint, 1-call model path and response format; no subscription, price setting, DB migration, new key, or new dependency. Existing caller contracts are tested using fixtures; actual installed older native apps remain a gate.

The owner-approved backend-only hotfix proceeded separately from Google review using the following safeguards:
1. Recheck v48/hash and back up exact original files, JWT settings and entrypoint to enable rollback; verify no intervening external change.
2. Require explicit Dave approval for changing `investigate-object` production function only. No preview, other route, payments or Play Console publish.
3. Deploy exact staged 14-file bundle with the existing JWT setting and verify response contract, version and all deployed bytes. Do not use a new service or credentials.
4. Verify with a smaller authorised existing-allowance live test only if approved/available. If unexpected error or regression, restore byte-for-byte old source. Continue Play review separately, no upload of newer binary until full device checks.

## Approved production deployment and live verification
- Dave expressly approved applying the verified backend repair only. Production `investigate-object` v48 re-read immediately before change, hash and all 13 source files matched the captured backup. Genuine rollback archive preserving the exact source, prior JWT setting and manifest saved privately in Dave's saved files; no credentials included.
- Deployed exact 14-file staged production bundle as ACTIVE v49 with same JWT setting and endpoint. After deployment re-read 14/14 files and compared byte-for-byte to staged GitHub candidate; production bundle hash `6a384a722082b16f4bba30bb0b20c98abc3292a50c625e2e6092e1344f9d7fa1`. All other function versions and hashes unchanged.
- Actual live v49 GET -> 405 method_not_allowed; empty-photo POST -> 400 missing_image, both correct and no AI call.
- One real post-deploy photo smoke used the identical previously successful Fluke 87 photo payload (**one request, no retry or top-up**). HTTP 200 in 15.038 seconds, engine identity-v3, Fluke 87 handheld true-RMS digital multimeter, model 87, likely not exact independently verified, clear request for the label. This is a real live service test, not a physical handset test or representative benchmark. No rollback required.
- Google review 71 still pending; no APK/AAB/iPhone build or store publication, no paid activation, no customer database migration, no extra purchase or top-up. The source-only comparison changes are still staged and fresh expanded browser tests remain outstanding due to asset-host rate limiting. Preview Free/iPhone and Pro support backends remain unchanged per approved scope; coordinate them with the full release after further verification.

## Three new real-photo investigations (existing allowance only)

Selected unrelated images from public Commons, recorded ground truth before sending actual edition-handler payload; only image and OCR evidence sent, no answer labels. The restricted temporary QA service allowed just three fixed request hashes, one per edition; unauthorized request returned 403. 3/3 HTTP 200; real time 12.16–13.32s, mean 12.88s. Broad object type correct 3/3; model/family candidate correct 3/3 (Fluke and Shimano model candidates; Singer family plus tentative code, explicitly disputed). None independently verified exact. Not a representative accuracy or latency benchmark. Inputs re-encoded/resized; OCR was approximated by Tesseract for Android; iOS native OCR not exercised. No new model calls after these three. Source-only screen/phone testing is not physical handset validation.

| Edition | Subject | Actual return | Time |
|---|---|---|---:|
| Android Free | Fluke 87 digital multimeter | Fluke 87 likely, no independent exact verification | 13.317 s |
| Android Pro | Shimano Altus RD-M310 rear derailleur | Correct likely model; requests stamped RD code | 13.165 s |
| iPhone web | Singer Featherweight 222K sewing machine | Correct family; model disputed / unknown; requests clearer label | 12.156 s |

- Fluke image [source](https://commons.wikimedia.org/wiki/File:Fluke_87_multimeter_front.jpg) Alex P. Kok CC BY-SA 4.0.
- Shimano image [source](https://commons.wikimedia.org/wiki/File:SHIMANO_RD-M310.jpg) shampoorobot CC BY-SA 3.0.
- Singer image [source](https://commons.wikimedia.org/wiki/File:Singer222k.jpg) Panjigally CC BY-SA 4.0.
- Actual responses' relevant fields, timing and independent source keys are frozen in `fresh-real-20261226.json`. AI values remain unverified estimates. No public source photos are redistributed in this repository.
- Original isolated QA route restored version 17, all 41 original files and JWT setting matched byte-for-byte. All other route versions and hashes unchanged. No secret persisted or customer-route deploy.

## New reference and disputed-title correction

Two reviewed independent real images address actual missing reference routes: [Fluke 17B](https://commons.wikimedia.org/wiki/File:Fluke_17B.jpg), jonno85uk CC BY-SA 2.0 (different model, electrical ratings not verified), [Shimano Deore rear derailleur](https://commons.wikimedia.org/wiki/File:Shimano_Deore_Rear_Derailleur.JPG), Armchair CC BY-SA 3.0 (different model, no fitment proof). Distinct input/reference SHA-1. No original photo redistributed in repo; online-only fallback, with licence and clearly category-only labelling. Rear derailleur hanger/pulley/cage/front derailleur and other accessory candidates rejected. Singer actual disputed result must display no photo and request clearer evidence; discovered a tentative 222K model survived only in headline, removed by shared server guard without affecting correct broad object. The earlier live AI response was not re-run after this deterministic correction.

Local source: 186/186 shared service tests, 81/81 Free, 70/70 Pro, 63/63 iPhone, 49/49 expanded/model-reference tests, 57/57 staged billing checks, exact Free/Pro/iPhone shared source parity. All 13 reviewed original assets byte/hash validated. Current [combined quality run 51997040079](https://github.com/davidfalla37-coder/Object-detective/actions/runs/51997040079) passed all source steps, isolated PostgreSQL and 25/25 packaged comparison displays. The expanded browser asset preparation was blocked by explicit Wikimedia HTTP 429 rate limiting; therefore the 18 expanded display and 3 disputed-result checks were not run to completion. The previous baseline 12 independent photos and three mobile browser workflows passed. Do not retry the host aggressively; use already verified licensed fixture bytes for further testing. The production server-only check was separated from the image-download dependency and [independent run 51997405922](https://github.com/davidfalla37-coder/Object-detective/actions/runs/51997405922) concluded success: 186/186 service regression tests, 7/7 staged production cases, 49/49 references, 81/81 Free, 70/70 Pro, 63/63 iPhone, 57/57 billing source checks and shared source parity. No real model requests/builds/deployment in CI.

## Release priority

Current public app experience takes priority over new features and commercial activation. Merchant payment profile, actual subscription lifecycle testing, physical phones, organic visibility and latest Google approval remain outstanding. The approved live production recognition service has been repaired and verified; app binaries remain unchanged. Do not confuse the backend-only change with shipping the entire coordinated app update.
