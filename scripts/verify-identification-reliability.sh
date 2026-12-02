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

# The isolated Free preview endpoint must preserve a defensible broad-item value
# when only the exact model is disputed, and must clear unsupported compatibility.
preview_file="supabase/functions/investigate-object-free-preview/index.ts"
grep -Fq 'Cautious broad-category UK second-hand estimate:' "$preview_file"
grep -Fq 'Specific compatibility cannot be confirmed because the exact model is unconfirmed.' "$preview_file"
grep -Fq 'Exact-model and compatibility claims are withheld' "$preview_file"
grep -Fq 'applyAgreedVisualModelCode' "$preview_file"
test "$(grep -Fc 'return jsonResponse(finalizeIdentityPresentation(refineSpecificPowerToolType(applyAgreedVisualModelCode(' "$preview_file")" -eq 2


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
