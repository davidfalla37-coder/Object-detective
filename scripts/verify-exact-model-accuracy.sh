#!/usr/bin/env bash
# No paid model requests, backend writes, builds or releases.
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
services="$(mktemp -d)"
trap 'rm -rf "$services"' EXIT
ln -s "$root/supabase/functions/investigate-object" "$services/service-0"
ln -s "$root/supabase/functions/investigate-object-free-preview" "$services/service-1"
ln -s "$root/supabase/functions/investigate-object-preview" "$services/service-2"
export OD_IDENTITY_SERVICES="$services"
export OD_IDENTITY_INDEX="$root/supabase/functions/investigate-object/index.ts"
export OD_PRO="${OD_PRO:-$root/editions/pro/app/src/main/assets/index-2.html}"
export OD_IDENTITY_ENGINE="$root/supabase/functions/investigate-object-free-preview/identity-engine.mjs"
export OD_IDENTITY_OCR="$root/supabase/functions/investigate-object-free-preview/identity-ocr.mjs"
node --test --test-reporter=tap \
 scripts/direct-output-guard.test.mjs scripts/identity-ocr.test.mjs scripts/identity-engine.test.mjs \
 scripts/automotive-reference.test.mjs scripts/product-catalogue.test.mjs scripts/model-boundaries.test.mjs \
 scripts/identification-parity.test.mjs release-gate/production-route.test.mjs \
 docs/release-quality-hold/identity-route-regression.test.mjs docs/release-quality-hold/legacy-reference-photo.test.mjs \
 docs/release-quality-hold/photo-evidence-boundaries.test.mjs scripts/exact-model-accuracy.test.mjs
