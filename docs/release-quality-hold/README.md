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
