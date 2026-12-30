# Remaining reference-photo quality checks — 30 December 2026

**Release hold:** no APK/AAB/iPhone build, backend deployment or store change. Zero additional live AI calls. All changes are on `quality/deep-identification-20261230`.

## Results

- [Final regression and three-edition browser workflow](https://github.com/davidfalla37-coder/Object-detective/actions/runs/52798134335): **624/624 controlled checks** (including the earlier 383) plus **21/21 browser UI replay checks**, no failures.
- [Actual licensed source verification](https://github.com/davidfalla37-coder/Object-detective/actions/runs/52797806961): **4/4 images downloaded and decoded**, matching licensed Commons source records, each CORS-readable.
- Browser replays deliberately used captured previous identification responses and synthetic gallery images. The AI service was not called. This is functional UI proof, not a new recognition accuracy benchmark or a native-device test.

| Check | Android Free | Android Pro | iPhone web |
|---|---|---|---|
| Brake caliper illustration, fitment warning | Pass | Pass | Pass |
| Industrial PLC illustration, different model warning | Pass | Pass | Pass |
| British halfpenny illustration, different date warning | Pass | Pass | Pass |
| Maple leaf example, species uncertainty | Pass | Pass | Pass |
| Skip resized copy of final submitted photo; display different candidate | Pass (5 photos) | Pass (15 photos, 5 evidence sheets) | Pass (5 photos) |
| Skip sole duplicate and explain lack of separate reference | Pass | Pass | Pass |
| Fall back to ordinary image display when CORS fetch fails | Pass | Pass | Pass |

Every displayed reference was opened in zoom, enlarged and closed, and each scenario used Start new investigation to verify the result is hidden and the Identify button disabled until another photo is chosen.

## Verified sources

- [automotive brake caliper](https://commons.wikimedia.org/wiki/File:Brake_caliper_honda_jazz.jpg): CC BY-SA 3.0, 330 × 185 thumbnail, unmodified. Same-type example only.
- [programmable logic controller](https://commons.wikimedia.org/wiki/File:Allen_Bradley_PLC.jpeg): CC BY-SA 4.0, 330 × 198 thumbnail, unmodified. Same-type example only.
- [maple leaf](https://commons.wikimedia.org/wiki/File:Leaf_of_Japanese_maple_tree.jpg): CC0, 250 × 333 thumbnail, unmodified. Same-type example only.
- [British pre-decimal halfpenny](https://commons.wikimedia.org/wiki/File:England_half_penny_1936_(A).jpg): CC BY-SA 3.0, 250 × 333 thumbnail, unmodified. Same-type example only.

## Defects and fixes

1. Narrow category-only fallback for brake caliper, PLC, maple leaf and British pre-decimal halfpenny, plus title-qualified lens and single-board computer searches. The exact/family candidate still takes precedence, and the example never verifies fitment or model.
2. Keep local low-resolution signatures for every prepared original, including the last of fifteen Pro photos. Try to load permitted reference as a readable image blob. Skip a close copy and use the next validated candidate, or clearly state a separate image is unavailable. On provider failure retain existing image display and do not assert independent identity. Image signatures never leave the device.
3. Test failures were reproduced and corrected rather than waived. First two browser runs failed 9/21. The next passed 15/21 with copies still exceeding the initial strict threshold. Measured true resized JPEG copies had mean differences around 3.58–3.91/255 and outlier shares around 7%; different test scenes were over 45/255. The final gate combines mean difference <=5.5/255, <=10% channel outliers, near-identical aspect and similar texture. Added positive and negative boundary checks, then reran all 624 and 21 successfully.
4. All iPhone wrappers remain synchronized. All previous identification/model-evidence and comparison-photo tests pass.

## Remaining release gates

The real Siemens result did not establish the exact manufacturer/model from the two original internal-board views; a clear main-product label or independently corroborating evidence is still needed. The maple species was suggested, not confirmed. No AI prompt or live backend was changed during this follow-up. Duplicate rejection is conservative and cannot guarantee recognition of cropped or heavily edited copies or sources with unreadable pixels. Native physical handset camera, text capture, performance, entitlement and actual installations remain unverified. Do not publish until the separate release gate approves a coordinated build.

Raw evidence in `remaining-reference-20261230-results.json`.
