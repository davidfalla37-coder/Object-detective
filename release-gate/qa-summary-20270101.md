# Object Detective quality checks, 1 January 2027

The working code is on `quality/play-display-r8-20270101`. Production remains 72 (1.30.27) at `e3dd8285be382853db2e55ba72239df6782a9661`. No upload, production merge, backend deployment, tester change or product activation was performed. Source version placeholders remain unchanged. Do not submit a QA bundle. The Play packaging workflow still needs the next version, route preparation, reviewed photos and signing.

## Android

Free and Pro now use R8 release minification, resource shrinking and explicit retention of annotated WebView methods. Both use a single AndroidX edge-to-edge root for the main screen and rear camera. Root padding uses the union of bars, cutout and keyboard and consumes the insets to avoid repeated offsets. No direct status bar colour setter remains in MainActivity.

The first expanded release check detected a missing verifyScan method in Pro. The shared scanner now also enforces the same EAN and UPC check digits. [Corrected builds](https://github.com/davidfalla37-coder/Object-detective/actions/runs/53146921447) renamed 26 of 28 Free and 30 of 32 Pro app classes in the mapping and retained scanner, OCR and plan entry points. These counts do not measure the percentage Google will report. Check Play Console after an authorised upload.

## Identification and side-by-side photos

[Three new investigations](https://github.com/davidfalla37-coder/Object-detective/actions/runs/53146735067) used one licensed image per edition, stripped of metadata. Each used one POST to the shared free preview identification endpoint. All returned HTTP 200. Both images decoded, appeared side by side and zoomed separately. These are Chromium mobile viewport checks. No native camera or paid AI service was involved in this run.

| Client | Source photo | Result | Click to result | Reference |
|---|---|---|---:|---|
| Android Free | [Casio fx-82MS scientific calculator](https://commons.wikimedia.org/wiki/File:Fx_82_MS.jpg) by Hazem92, CC BY 3.0 | Casio fx-82MS handheld scientific calculator | 8982 ms | Casio FX-82MS |
| Android Pro | [Nikon D5100 camera](https://commons.wikimedia.org/wiki/File:Nikon_D5100_%2814020886350%29.jpg) by James Case, CC BY 2.0 | Nikon DSLR camera with mounted Nikkor DX zoom lens and Nikon neck strap | 8873 ms | Nikon D200, a different model |
| iPhone web | [Sony DualShock 4](https://commons.wikimedia.org/wiki/File:Sony_DualShock_4_wireless_controller_for_PlayStation_4_%28black%29_-_side_view.jpg) by ITEagle Europe - Sebastiaan Broekhoven, CC BY-SA 4.0 | Sony DualShock 4 wireless game controller for PlayStation 4 | 7946 ms | DualShock 4 |

The Nikon badge was unreadable. The app requested the opposite front corner instead of naming a body model. The comparison was a D200. A follow-up change marks generic photos as examples when the model is unconfirmed. Test this label offline without repeating paid inference. The other two results were likely matches. The three observations are insufficient to establish overall accuracy or speed.

Five HTML files now reject contradictory model codes with the same product stem and differing numbers or explicit compact suffixes. The original failed all ten targeted assertions. All ten passed after the fix. The browser suite also checks separate zoom, saved history, skipping duplicate originals, stalled searches and reset.

## Subscription readiness

Both UK plans are drafts. The monthly plan is £7.99 and annual £69.99. Only the owner appeared on the Play permissions page. Cloud Console service-account inspection returned HTTP 403. Do not put service credentials in the app or repository.

Android checkout checks existing purchases before presenting offers. Pending purchases and restore bypass offer selection. The iPhone web status screen clears stale results when hidden and rejects malformed or expired leases. Android checkout and the web account integration remain disabled pending secure service setup.

The live private database has the purchase and lifetime grant routines, but lacks reserve_ai_unit_capped and reserve_verified_play_ai_unit_capped. The isolated PostgreSQL job used the existing purchase migration followed by staged usage SQL and blocked direct anonymous and authenticated access. In the concurrency test, 12 of 40 reservations succeeded under a fixture cap of 12. The proposed quotas and fixture values are not live settings.

Before charging, verify service access and server-only credentials, configure approved usage limits and the authenticated backend, and validate a signed Play test purchase, renewal, cancellation, restore and lifetime grant. Check the same entitlement from the iPhone web account. Native iOS purchases and physical-device testing remain outstanding.

## Final checks

[Optimised unsigned bundles and shared regression run](https://github.com/davidfalla37-coder/Object-detective/actions/runs/53147258803) passed at `20c3530e6023fed4d23c66ab031e8d102fe66d34`. Both Android builds succeeded and the suite passed 726/726 with no skipped tests. The offline browser checks included the new unconfirmed Nikon example label in all three clients, nine photo replays and six mocked web account screens.

[Android 15 device run](https://github.com/davidfalla37-coder/Object-detective/actions/runs/53146921432) passed on the same native sources at `88aa6e264907d6081493fee0380c68f652ac7bf8` before the final HTML label change. Free and Pro each passed the viewport instrumentation test and the capture, cancel, reopen test on debug emulators. Android release bundles were checked separately. No physical Galaxy S25 or iPhone was connected.
