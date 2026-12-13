#!/usr/bin/env bash
set -euo pipefail
# Regression gate for the Free investigation route.
# Run before signing and publishing the isolated test APK.
for file in supabase/functions/investigate-object/index.ts supabase/functions/investigate-object-preview/index.ts; do
  grep -Fq "Exact-model uncertainty alone must not erase a defensible used-value range" "$file"
  ! grep -Fq 'fallback.confidence = Math.min(fallback.confidence, 0.79)' "$file"
  ! grep -Fq 'result.value_estimate = "Unknown (GBP)"' "$file"
done
echo "Free identification reliability safeguards passed."

# Only the new final decision path may return an investigation.
preview_file="supabase/functions/investigate-object-free-preview/index.ts"
grep -Fq 'resolveFinalIdentity(primaryResult, verification, ocrEvidence, manufacturerEvidence)' "$preview_file"
! grep -Fq 'function guardConflictingModelClaims(' "$preview_file"
! grep -Fq 'function applyVerifiedModelCode(' "$preview_file"
node --test scripts/identity-engine.test.mjs

# A saved correction must match the complete selected photo set, not just its first image.
app_file="app/src/main/assets/index-2.html"
grep -Fq 'const savedCorrection=photoKey?corrections[photoKey]:null;' "$app_file"
! grep -Fq 'corrections[firstPhotoKey]' "$app_file"
! grep -Fq 'corrections[thumbKey]' "$app_file"

# A positive user confirmation locks the complete result locally for that exact photo set.
grep -Fq "const CONFIRMED_RESULTS_KEY='object-detective-confirmed-results-v1';" "$app_file"
grep -Fq 'savedResults[photoKey]' "$app_file"
grep -Fq 'user_confirmed_result:true' "$app_file"
grep -Fq 'delete confirmed[photoKey]' "$app_file"
grep -Fq 'Tap Yes to lock this result for the exact photo set' "$app_file"
! grep -Fq 'Thanks. Your answer has not been sent.' "$app_file"
grep -Fq 'id="clear-confirmed-results"' "$app_file"


# Exercise same-photo OCR reconciliation, including separate full-frame/crop segments.
node --test scripts/identity-ocr.test.mjs

# Guard against main-photo clipping and unverified model display regressions.
grep -Fq '.photo img{position:absolute;inset:0;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain;' "$app_file"
grep -Fq 'const mainPhoto=selectedFiles[0];' "$app_file"
grep -Fq 'id="reported-model-row"' "$app_file"

# Fail before packaging if the actual bundled interface contains invalid JavaScript.
node --input-type=module - <<'NODE'
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync('app/src/main/assets/index-2.html', 'utf8');
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].filter(match => match[1].trim());
if (!scripts.length) throw new Error('Bundled interface script missing');
for (const match of scripts) new vm.Script(match[1]);
console.log('Bundled interface JavaScript parses successfully');
NODE

node --test scripts/valuation-range.test.mjs
grep -Fq 'function fitMainPhoto()' "$app_file"
grep -Fq 'const detailCrops=ocrInputs.filter' "$app_file"

# Exercise the fast single-model response guard used by the deployed Free preview.
node --test scripts/direct-output-guard.test.mjs

# Execute bundled UI reference and scanner regression tests.
node --test scripts/android-ui-regression.test.mjs
