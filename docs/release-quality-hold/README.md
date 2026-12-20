# Object Detective consolidated release hold — 20 December 2026

Dave has asked for no more builds or live releases until the outstanding checks are complete. This is one source-only holding area, not a new app/version. Do not merge, build or deploy just because this patch passes its local tests.

## Changes ready to integrate together
- Free baseline: 34478f2ff9d89b099ec4076573850c709f837382
- Pro baseline: bc14a5ddc59d7a5f058a72524e1f0e6efd
- `free.patch` and `pro.patch`: apply to their exact corresponding baselines only (git apply --check first). Do not apply one tier's patch to the other.
- Add missing reviewed stored catalogue-photo path to Pro with original Commons licence, model code, variant and URL verification; keep both tiers' other safeguards.
- Keep trying usable fallback candidates when a malformed or unusable candidate precedes them. Allow only valid embedded raster data or the approved photo host. Preserve the user's original photo, generation checks and comparison labels.
- Treat a failed or rate-limited provider / metadata verification as unavailable rather than declaring an exhaustive no-match. Successful validated results remain usable when another source fails. No extra AI requests, catalogue rights changes or paid services.

## Validation performed on source, without building
- Free: 107 local Node checks passed, including the updated Android UI reference tests, barcode extras and fallback, product catalogue, reference family/design, offline reference, condition, consolidated result, supplier result.
- Pro: 87 local Node checks passed, including the above shared protections, Pro photo preparation, accessory-type conflicts and toolkit tests.
- Both bundled JavaScript scripts parsed successfully with node --check.
- Both patches passed git apply --reverse --check on patched copies.
- These are simulated/source checks, not installed-device tests. Neither branch's APK/AAB built; no backend, catalogue database, Play Store, billing or store listing change made as part of this hold.

## Unresolved acceptance criteria (do not mark complete)
- Repeat real-device tests for relevant models, including AIRTEC filter (type recognised 19 Dec; exact variant and licensed reference not verified), previous Casio watch and Samsung earbuds, TV remote, Sony controller, drills, car and parts. Do not make any item-specific guesses. Exact model needs corroborating evidence. Only use a verified/appropriately licensed comparison; label family or design comparisons explicitly.
- Barcode: test the actual previously failing wine bottle, photo fallback, automatic result, price/source/currency and unrecognised codes. Check no stale photos or results, camera/gallery/HEIC, History/Recents, rotation, Samsung navigation, 5/15 photo limits, clear/start new, correct supplier routing, and measured speed on multiple representative devices. Unknown legitimately possible: request clearer label/angle rather than invent.
- Existing catalogue work: 6,181 distinct IDs previously counted, not all image-verified or independent product models. Expand trusted rights-cleared sources and deduplicate; no bulk copying unlicensed manufacturer photos or treating link-only sources as embedded exact photos.
- Verify in-app Pro purchase/restore/cancel/entitlement lifecycle and approved tester lifetime entitlement separately from Free; billing not live or proven from this source-only check. No additional spend.
- Google Play discoverability: the revised title/description are in an unpublished draft from earlier; check relevant supported tags, screenshots and listing accuracy once release is validated. Low store impressions already established; no claim of guaranteed rank or revenue.
- Final integrated source review, then one controlled candidate built only after Dave authorises it. Real-device acceptance before production rollout. Keep main/live untouched, no publishing.

## Cross-platform parity — iPhone web tester source
Dave explicitly requires all editions/platforms to be kept at the same development stage. The Android Free/Pro differences above are intentional plan benefits only; common identity evidence, catalogue and reference-photo safeguards must not drift.

- Current iPhone test web branch: `ios-web-test` at 5fcca999d359881241aea41c7863e81886b40565. The root web document was substantially behind Free, including missing reviewed catalogue-photo lookup, no-match versus provider failure handling and newer history/result safeguards. A separate older `ios-preview` branch at d7b9d1de4cd3da56d83805c25af70848b1dad6ab contains a proposed native wrapper and an old prototype, not a signed iPhone application.
- Once the Free patch is applied, generate the iPhone root HTML from that exact source: `python3 docs/release-quality-hold/sync-iphone-web.py <patched-Free-index-2.html> <ios-web-test-index.html>`. Keep the existing iPhone manifest/icon and test sharing controls. Copy the same patched Free source to the iPhone comparison APK's Android asset only as part of the next approved update, not now. Do not overwrite the native iOS prototype or publish the web page at this stage.
- The generator refuses mismatched source anchors rather than silently producing a partial sync. It preserves Free's five-photo limit, same preview identification route, automatic barcode result flow, history, catalogue and side-by-side comparisons. It adapts browser-only plan links and timeouts; no payment is available.
- Browser photo barcode detection is feature-gated, uses only local image decoding, requires one unambiguous code and feeds that code to the same lookup flow. If unsupported, the explicit printed-code/manual entry and photo fallback remain. This is not proof of camera barcode or QR scanning on Safari/iOS; the native Android scanner/OCR bridges cannot be treated as native iOS services. Offline embedded photos depend on a separately validated rights-cleared package.
- Source validation: 89 shared Node regressions pass on generated iPhone web source; 4 additional cross-platform parity tests pass (set OD_FREE, OD_PRO and OD_IOS to the patched HTML paths). Bundled JS syntax also passes. The new source has not run on a physical iPhone and no native iOS build or TestFlight release has been created. The live Android app, test APKs and iPhone test link remain unchanged. No spending.
- At each future release, regenerate the iPhone web source from the same reviewed Free revision; run the shared tests and dedicated cross-platform parity test against all three. Keep the distinct Pro extras, shared core checks, and platform-specific device acceptance.
